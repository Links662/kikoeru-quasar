import axios from 'axios'
import Lyric from 'lrc-file-parser'
import { LocalStorage, SessionStorage } from 'quasar'
import { buildCoverUrl, buildMediaUrl } from '../utils/mediaUrl'
import { getRequestErrorMessage } from '../utils/localizedMessage'
import { normalizeLrc } from '../utils/lrc'

const HISTORY_INTERVAL_MS = 30000
const RESUME_WAIT_MS = 1200
const PAUSE_INTENT_DELAY = 250
const SEEK_SAVE_DELAY = 500
const MEDIA_ACTIONS = ['play', 'pause', 'nexttrack', 'previoustrack', 'seekto', 'seekforward', 'seekbackward', 'stop']

function formatSeconds (seconds) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds / 60) % 60)
  const s = Math.floor(seconds % 60)
  const pad = value => String(value).padStart(2, '0')
  return `${h ? h + ':' : ''}${pad(m)}:${pad(s)}`
}

function historyTarget (hash) {
  const match = /^(\d+)\/(t-[A-Za-z0-9_-]+|\d+)$/.exec(hash)
  if (!match) return null
  const [, workId, trackId] = match
  return {
    work_id: Number(workId),
    ...(trackId.startsWith('t-') ? { track_id: trackId } : { file_index: Number(trackId) })
  }
}

let engineInstance = null

export function setAudioEngine (engine) {
  engineInstance = engine
}

export function audioEngine () {
  return engineInstance
}

// UI 通过 store 表达播放意图；路由切换不销毁媒体元素。
export default class AudioEngine {
  constructor ({ store, notify }) {
    this.store = store
    this.notify = notify || {}
    this.media = null
    this.lrc = null
    this.source = null
    this.autoNext = null
    this.playAttempt = 0
    this.historyWrites = new Map()
    this.pauseIntentTimer = null
    this.seekTimer = null
    this.sleepTimer = null
    this.stopping = false
  }

  get state () {
    return this.store.state.AudioPlayer
  }

  get currentTrack () {
    return this.store.getters['AudioPlayer/currentTrack']
  }

  get currentWork () {
    return this.store.getters['AudioPlayer/currentWork']
  }

  get token () {
    return LocalStorage.getItem('jwt-token') || ''
  }

  commit (type, payload) {
    this.store.commit(`AudioPlayer/${type}`, payload)
  }

  init () {
    if (this.media) return this
    const media = this.media = new Audio()
    media.setAttribute('crossorigin', 'anonymous')
    media.style.display = 'none'
    const host = document.body || document.documentElement
    host.appendChild(media)
    this.lrc = new Lyric({
      onPlay: (line, text) => this.commit('SET_CURRENT_LYRIC', text),
      onSetLyric: lines => this.commit('SET_FULL_LYRICS', lines.map(line => line.text))
    })
    this.bindMediaEvents()
    this.bindStore()
    this.commit('SET_VOLUME', media.volume)
    this.refreshElementPlaying()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.savePlayHistory()
      else this.scheduleSleepTimer()
    })
    window.addEventListener('pagehide', () => this.savePlayHistory())
    return this
  }

  bindMediaEvents () {
    const handlers = {
      loadedmetadata: this.onMetadata, canplay: this.onCanplay,
      timeupdate: this.onTimeupdate, ended: this.onEnded,
      playing: this.onPlaying, waiting: () => this.playLrc(false),
      seeked: this.onSeeked, pause: this.onPause, error: this.onMediaError
    }
    for (const [event, handler] of Object.entries(handlers)) {
      this.media.addEventListener(event, () => {
        if (this.isCurrent(this.source)) handler.call(this)
      })
    }
  }

  bindStore () {
    const watch = (getter, handler) => this.store.watch(getter, handler)
    watch((state, getters) => getters['AudioPlayer/currentTrack'].mediaStreamUrl, () => this.onSourceChanged())
    watch(state => state.AudioPlayer.playing, flag => this.onPlayingIntent(flag))
    watch(state => state.AudioPlayer.volume, value => {
      if (Number.isFinite(value) && value >= 0 && value <= 1) this.media.volume = value
    })
    watch(state => state.AudioPlayer.seekTime, time => this.onSeekRequest(time))
    watch(state => state.AudioPlayer.sleepDeadline, () => this.scheduleSleepTimer())
  }

  isCurrent (source) {
    return Boolean(source && source === this.source && !source.failed &&
      source.hash === this.currentTrack.hash && (!this.media.currentSrc || this.media.currentSrc === source.url))
  }

  releaseSource () {
    this.playAttempt++
    this.clearPauseIntentTimer()
    clearTimeout(this.seekTimer)
    if (this.source) {
      this.clearResume(this.source)
      this.source.controller.abort()
    }
    this.source = null
    this.clearMediaSession()
    this.lrc.setLyric('')
    this.commit('SET_CURRENT_LYRIC', '')
    this.commit('SET_ELEMENT_PLAYING', false)
  }

  onSourceChanged () {
    const { mediaStreamUrl, hash, title } = this.currentTrack
    this.savePlayHistory()
    this.releaseSource()
    this.commit('SET_CURRENT_TIME', 0)
    this.commit('SET_DURATION', 0)
    const skipResume = this.autoNext === hash
    this.autoNext = null

    if (!mediaStreamUrl) {
      this.media.pause()
      this.media.removeAttribute('src')
      this.media.load()
      this.commit('SET_LYRIC_AVAILABLE', false)
      this.commit('SET_LYRIC_LOADING', false)
      return
    }

    // 每次加载都使用独立对象，A → B → A 时也能识别第一次 A 的异步结果。
    const url = new URL(buildMediaUrl(mediaStreamUrl, this.token), window.location.href).href
    const history = historyTarget(hash)
    this.source = {
      url, hash, title, history, controller: new AbortController(),
      ready: false, started: false, failed: false,
      resumePending: Boolean(history && !skipResume), resumeController: null, resumeTimer: null,
      pendingSeek: null, seeking: false, seeked: false,
      lastSavedAt: performance.now(), lastPosition: null
    }
    this.media.src = url
    this.media.load()
    this.loadLrcFile(this.source)
  }

  onPlayingIntent (flag) {
    this.clearPauseIntentTimer()
    if (flag) {
      if (this.source?.failed) this.onSourceChanged()
      else this.playIfReady()
      return
    }
    this.playAttempt++
    this.media.pause()
    this.refreshElementPlaying()
  }

  onSeekRequest (time) {
    if (time === -1) return
    this.commit('SET_SEEKTIME', -1)
    const source = this.source
    if (!source || source.failed || !Number.isFinite(time) || time < 0) return
    this.clearPauseIntentTimer()
    clearTimeout(this.seekTimer)
    this.clearResume(source)
    source.pendingSeek = { time, manual: true }
    this.applyPendingSeek()
    this.playIfReady()
  }

  applyPendingSeek () {
    const source = this.source
    const duration = this.media.duration
    if (!source?.ready || source.pendingSeek === null || !Number.isFinite(duration) || duration <= 0) return
    const { time, manual } = source.pendingSeek
    source.pendingSeek = null
    if (!manual && time >= duration) return
    source.seeking = manual
    this.media.currentTime = Math.min(time, duration)
    if (!manual) this.notify.success?.(`继续从${formatSeconds(time)}开始播放`)
  }

  onMetadata () {
    this.startResume(this.source)
  }

  onPause () {
    if (this.stopping || !this.media.paused) return
    this.commit('SET_ELEMENT_PLAYING', false)
    this.playLrc(false)
    if (!this.source.ready || this.media.seeking || this.media.ended) return
    if (this.state.playing) this.schedulePauseIntentCheck()
    else this.savePlayHistory()
  }

  onPlaying () {
    if (this.media.paused || this.media.ended) return
    this.clearPauseIntentTimer()
    this.source.started = true
    this.commit('SET_ELEMENT_PLAYING', true)
    this.playLrc(true)
    // 采纳线控或锁屏触发的播放。
    if (!this.state.playing) this.commit('PLAY')
  }

  onSeeked () {
    const source = this.source
    if (this.media.seeking) return
    if (source.seeking) {
      source.seeking = false
      source.seeked = true
      clearTimeout(this.seekTimer)
      this.seekTimer = setTimeout(() => {
        if (this.isCurrent(source)) this.savePlayHistory()
      }, SEEK_SAVE_DELAY)
    }
    if (this.state.playing && !this.media.ended) {
      this.playIfReady()
      if (!this.media.paused && this.media.readyState >= 3) this.playLrc(true)
    }
  }

  onCanplay () {
    const duration = this.media.duration
    this.commit('SET_DURATION', Number.isFinite(duration) ? duration : 0)
    this.source.ready = true
    this.startResume(this.source)
    this.applyPendingSeek()
    if (this.media.currentTime !== duration) this.playIfReady()
    this.setMediaSession()
  }

  onTimeupdate () {
    this.commit('SET_CURRENT_TIME', this.media.currentTime)
    if (!this.media.paused && !this.media.seeking && performance.now() - this.source.lastSavedAt >= HISTORY_INTERVAL_MS) {
      this.savePlayHistory()
    }
  }

  onEnded () {
    if (!this.media.ended) return
    this.clearPauseIntentTimer()
    this.refreshElementPlaying()
    this.savePlayHistory()
    const next = this.state.queue[this.state.queueIndex + 1]
    this.autoNext = next?.hash || null
    this.commit(next ? 'NEXT_TRACK' : 'PAUSE')
  }

  onMediaError () {
    const error = this.media.error
    if (!error || error.code === 1) return
    const messages = {
      2: '音频加载失败，请检查网络连接',
      3: '音频解码失败，请检查文件是否损坏',
      4: '音频格式不支持或资源不可用'
    }
    this.savePlayHistory()
    this.source.failed = true
    this.source.ready = false
    this.clearResume(this.source)
    this.source.controller.abort()
    this.clearPauseIntentTimer()
    clearTimeout(this.seekTimer)
    this.playAttempt++
    this.playLrc(false)
    this.commit('SET_LYRIC_LOADING', false)
    this.commit('SET_LYRIC_AVAILABLE', false)
    this.commit('SET_ELEMENT_PLAYING', false)
    this.commit('PAUSE')
    this.clearMediaSession()
    this.showError(messages[error.code] || '音频播放失败，请重试')
  }

  playIfReady () {
    if (!this.state.playing || !this.source?.ready || !this.isCurrent(this.source)) return
    if (this.source.resumePending || this.media.seeking) return
    // 外部暂停尚在确认时，缓冲恢复的 canplay 不应抢先重启播放。
    if (this.pauseIntentTimer !== null) return
    if (this.media.paused || this.media.ended) this.playSafely()
  }

  async playSafely () {
    const source = this.source
    const attempt = ++this.playAttempt
    try {
      await this.media.play()
    } catch (error) {
      if (attempt !== this.playAttempt || !this.isCurrent(source) || error.name === 'AbortError') return
      this.refreshElementPlaying()
      if (!this.state.playing || this.state.elementPlaying) return
      this.commit('PAUSE')
      this.showError(error.name === 'NotAllowedError'
        ? '浏览器阻止了自动播放，请点击播放按钮'
        : error.name === 'NotSupportedError' ? '浏览器不支持此音频格式' : '音频播放失败，请重试')
    }
  }

  refreshElementPlaying () {
    this.commit('SET_ELEMENT_PLAYING', !this.media.paused && !this.media.ended)
  }

  // 区分外部暂停和换源、跳转引起的短暂停顿。
  schedulePauseIntentCheck () {
    this.clearPauseIntentTimer()
    const source = this.source
    this.pauseIntentTimer = setTimeout(() => {
      this.pauseIntentTimer = null
      if (!this.isCurrent(source) || !this.state.playing || this.media.seeking || !this.media.paused || this.media.ended) return
      this.commit('PAUSE')
      this.savePlayHistory()
    }, PAUSE_INTENT_DELAY)
  }

  clearPauseIntentTimer () {
    clearTimeout(this.pauseIntentTimer)
    this.pauseIntentTimer = null
  }

  stop ({ saveHistory = false } = {}) {
    this.stopping = true
    if (saveHistory) this.savePlayHistory()
    this.releaseSource()
    clearTimeout(this.sleepTimer)
    this.autoNext = null
    this.media.pause()
    this.media.removeAttribute('src')
    this.media.load()
    this.clearPersistedSleepTimer()
    this.commit('RESET')
    this.stopping = false
  }

  scheduleSleepTimer () {
    clearTimeout(this.sleepTimer)
    this.sleepTimer = null
    const { sleepDeadline } = this.state
    if (!Number.isFinite(sleepDeadline)) return
    const remaining = sleepDeadline - Date.now()
    if (remaining > 0) {
      this.sleepTimer = setTimeout(() => this.scheduleSleepTimer(), Math.min(remaining, 2147483647))
      return
    }
    this.commit('PAUSE')
    this.commit('CLEAR_SLEEP_MODE')
    this.clearPersistedSleepTimer()
    this.notify.success?.('已到设定时间，播放已暂停')
  }

  clearPersistedSleepTimer () {
    try {
      SessionStorage.remove('sleepDeadline')
    } catch {
      // 存储不可用时仍清除内存定时器。
    }
  }

  playLrc (active) {
    if (!active) this.lrc.pause()
    else if (this.state.lyricAvailable) this.lrc.play(this.media.currentTime * 1000)
  }

  async loadLrcFile (source) {
    this.commit('SET_LYRIC_LOADING', true)
    const options = { signal: source.controller.signal, timeout: 15000 }
    try {
      const check = await axios.get(buildMediaUrl(`/api/media/check-lrc/${source.hash}`, this.token), options)
      if (!this.isCurrent(source)) return
      if (!check.data.result) {
        this.commit('SET_LYRIC_AVAILABLE', false)
        return
      }
      const url = buildMediaUrl(`/api/media/stream/${check.data.hash}`, this.token)
      const response = await axios.get(url, options)
      if (!this.isCurrent(source)) return
      this.lrc.setLyric(normalizeLrc(response.data))
      this.commit('SET_LYRIC_AVAILABLE', true)
      this.playLrc(this.state.elementPlaying && !this.media.paused && this.media.readyState >= 3)
    } catch (error) {
      if (!this.isCurrent(source)) return
      this.commit('SET_LYRIC_AVAILABLE', false)
      if (error.response?.status !== 401) this.showError(getRequestErrorMessage(error, '歌词加载失败，请检查网络连接'))
    } finally {
      if (this.isCurrent(source)) this.commit('SET_LYRIC_LOADING', false)
    }
  }

  savePlayHistory () {
    const source = this.source
    if (!source?.history || source.failed || source.resumePending || (!source.started && !source.seeked)) return
    const { currentTime, duration } = this.media
    if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(currentTime) ||
      currentTime < 0 || currentTime > duration || (!source.seeked && currentTime === 0)) return
    if (source.lastPosition === currentTime) return
    source.lastPosition = currentTime
    source.lastSavedAt = performance.now()
    const workId = source.history.work_id
    const payload = {
      ...source.history, file_name: source.title,
      play_time: currentTime, total_time: duration
    }

    // 每个作品只有一条历史。串行提交同一作品的快照，不能让旧写入覆盖新进度。
    const token = this.token
    const previous = this.historyWrites.get(workId)
    const send = () => axios.put('/api/history', payload, {
      timeout: 10000, headers: { Authorization: token ? `Bearer ${token}` : null }
    })
    const write = (previous ? previous.then(send) : send()).catch(error => {
      if (source.lastPosition === currentTime) source.lastPosition = null
      console.warn('保存播放历史失败:', error.response?.status || error.code)
    }).finally(() => {
      if (this.historyWrites.get(workId) === write) this.historyWrites.delete(workId)
    })
    this.historyWrites.set(workId, write)
  }

  startResume (source) {
    if (!source.resumePending || source.resumeController) return
    const controller = source.resumeController = new AbortController()
    // 连同同作品尚未写完的历史一起限时；超时即从头播，不再接受迟到断点。
    source.resumeTimer = setTimeout(() => this.finishResume(source), RESUME_WAIT_MS)
    this.resumePlayHistory(source, controller)
  }

  clearResume (source) {
    source.resumePending = false
    clearTimeout(source.resumeTimer)
    source.resumeTimer = null
    source.resumeController?.abort()
    source.resumeController = null
  }

  finishResume (source, position = null) {
    if (!this.isCurrent(source) || !source.resumePending) return
    this.clearResume(source)
    if (position !== null) {
      source.pendingSeek = { time: position, manual: false }
      this.applyPendingSeek()
    }
    this.playIfReady()
  }

  async resumePlayHistory (source, controller) {
    const isPending = () => this.isCurrent(source) && source.resumeController === controller
    let position = null
    try {
      const pending = this.historyWrites.get(source.history.work_id)
      if (pending) await pending
      if (!isPending()) return
      const { data } = await axios.get('/api/history/getByWorkIdIndex', {
        params: source.history, signal: controller.signal, timeout: RESUME_WAIT_MS
      })
      if (!isPending() || !data || this.media.ended) return
      // 旧服务端兼容数字地址；旧历史也必须与当前文件名一致。
      const matchesTrack = data.track_id != null
        ? data.track_id === source.history.track_id
        : Boolean(source.title && data.file_name === source.title)
      const time = Math.floor(Number(data.play_time))
      const total = Number(data.total_time)
      if (matchesTrack && Number.isFinite(time) && Number.isFinite(total) && time > 0 && time < total) position = time
    } catch (error) {
      if (isPending()) console.warn('恢复播放进度失败:', error.response?.status || error.code)
    } finally {
      if (isPending()) this.finishResume(source, position)
    }
  }

  setMediaSession () {
    if (!navigator.mediaSession || typeof MediaMetadata === 'undefined' || !this.source?.ready) return
    const track = this.currentTrack
    const work = this.currentWork
    if (!track.hash) return
    const hideCover = LocalStorage.getItem('nsfwMode') === 'true' && work.nsfw === true
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || '', album: work.album || '', artist: work.artist || '',
      artwork: hideCover ? [] : [{ src: buildCoverUrl(work.id, this.token), sizes: '128x128', type: 'image/jpeg' }]
    })
    this.setMediaActions({
      play: () => this.commit('PLAY'), pause: () => this.commit('PAUSE'),
      nexttrack: () => this.commit('NEXT_TRACK'), previoustrack: () => this.commit('PREVIOUS_TRACK'),
      seekto: details => this.commit('SET_SEEKTIME', details.seekTime)
    })
  }

  clearMediaSession () {
    if (!navigator.mediaSession) return
    navigator.mediaSession.metadata = null
    this.setMediaActions({})
  }

  setMediaActions (actions) {
    for (const action of MEDIA_ACTIONS) {
      try {
        navigator.mediaSession.setActionHandler(action, actions[action] || null)
      } catch {
        // 浏览器可能只支持部分系统媒体操作。
      }
    }
  }

  showError (message) {
    this.notify.error?.(message)
  }
}
