const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const path = require('node:path')
const { createStore } = require('vuex')
const { nextTick } = require('vue')
const flush = () => new Promise(resolve => setImmediate(resolve))

// Load the real ES modules with isolated browser and network adapters per test.
async function fixture () {
  let now = 100000
  const timers = new Map()
  const requests = []
  const writes = []
  const errors = []
  const actions = {}
  const storage = new Map()
  const listeners = {}
  const advance = ms => {
    now += ms
    for (const [fn, due] of timers) {
      if (due <= now) {
        timers.delete(fn)
        fn()
      }
    }
  }
  const axios = {
    get (url, options) {
      return new Promise((resolve, reject) => requests.push({ url, options, resolve, reject }))
    },
    put (url, payload, options) {
      writes.push({ ...payload, options })
      return Promise.resolve()
    }
  }
  const take = part => {
    const index = requests.findIndex(r => r.url.includes(part))
    assert.notEqual(index, -1, `Expected request: ${part}`)
    return requests.splice(index, 1)[0]
  }
  class Audio {
    style = {}
    volume = 1
    paused = true
    ended = false
    setAttribute () {}
    removeAttribute () { this.src = '' }
    addEventListener (name, fn) { listeners[name] = fn }
    load () {
      this.currentSrc = this.src
      this.paused = true
      this.ended = false
      this.error = null
      this.currentTime = 0
      this.duration = NaN
      this.readyState = 0
    }
    play () { this.paused = false; return Promise.resolve() }
    pause () { this.paused = true }
  }
  const mediaSession = {
    setActionHandler (key, fn) {
      if (key === 'seekforward') throw new Error('Unsupported')
      actions[key] = fn
    }
  }
  const context = vm.createContext({
    Audio, AbortController, URL, console, navigator: { mediaSession },
    MediaMetadata: class { constructor (fields) { Object.assign(this, fields) } },
    performance: { now: () => now }, Date: class extends Date { static now () { return now } },
    setTimeout: (fn, ms) => { timers.set(fn, now + ms); return fn }, clearTimeout: fn => timers.delete(fn),
    window: { location: { href: 'https://example.org/' }, addEventListener (k, fn) { listeners[k] = fn } },
    document: { body: { appendChild () {} }, addEventListener (k, fn) { listeners[k] = fn } }
  })
  const mocks = {
    axios: { default: axios },
    'lrc-file-parser': { default: class {
      setLyric (text) { this.text = text }
      play () {}
      pause () {}
    } },
    quasar: { LocalStorage: { getItem: key => storage.get(key) }, SessionStorage: { remove: key => storage.delete(key) } }
  }
  const modules = new Map()
  const link = (spec, parent) => {
    const mock = mocks[spec]
    const identifier = mock ? spec : path.resolve(path.dirname(parent.identifier), spec + '.js')
    if (!modules.has(identifier)) {
      const module = mock ? new vm.SyntheticModule(Object.keys(mock), function () {
        for (const [key, value] of Object.entries(mock)) this.setExport(key, value)
      }, { context, identifier }) : new vm.SourceTextModule(fs.readFileSync(identifier, 'utf8'), { context, identifier })
      modules.set(identifier, module)
    }
    return modules.get(identifier)
  }
  async function load (spec) {
    const mod = link('../src/' + spec, { identifier: __filename })
    if (mod.status === 'unlinked') await mod.link(link)
    await mod.evaluate()
    return mod.namespace.default
  }
  const player = { namespaced: true }
  for (const part of ['state', 'getters', 'mutations']) player[part] = await load('store/module-AudioPlayer/' + part)
  const store = createStore({ modules: { AudioPlayer: player } })
  const Engine = await load('services/AudioEngine')
  const engine = new Engine({ store, notify: { error: message => errors.push(message) } }).init()
  const media = engine.media
  async function queue (id, count = 1) {
    const tracks = Array.from({ length: count }, (_, i) => ({ hash: `${id}/${i}`, title: `file${i}`, mediaStreamUrl: `/stream/${id}/${i}` }))
    engine.commit('SET_QUEUE', { work: { id, nsfw: true }, tracks, index: 0 })
    engine.commit('PLAY')
    await nextTick()
  }
  const ready = () => {
    media.duration = 900
    media.readyState = 4
    listeners.loadedmetadata()
    listeners.canplay()
    if (!media.paused) listeners.playing()
  }
  async function playing (count = 1) {
    await queue(1, count)
    ready()
    take('history').resolve({ data: null })
    await flush()
  }
  return { engine, state: engine.state, media, mediaSession, actions, errors, storage, take, writes, requests, advance, queue, ready, playing, emit: listeners }
}

test('manual seeks override resume, debounce writes and keep saving after rewind', async () => {
  const f = await fixture()
  await f.queue(1)
  f.ready()
  for (const time of [150, 120]) {
    f.engine.commit('SET_SEEKTIME', time)
    await nextTick()
    f.emit.seeked()
  }
  f.take('history').resolve({ data: { play_time: 400, total_time: 900 } })
  await flush()
  assert.equal(f.media.currentTime, 120)
  f.advance(500)
  f.media.currentTime = 10
  f.advance(30000)
  f.emit.timeupdate()
  await flush()
  assert.deepEqual(f.writes.map(w => w.play_time), [120, 10])
})

test('A → B → A ignores stale history and lyrics without saving unloaded tracks', async () => {
  const f = await fixture()
  await f.queue(1)
  f.ready()
  const history = f.take('history')
  f.take('check-lrc').resolve({ data: { result: true, hash: '1/9' } })
  await flush()
  const lyrics = f.take('stream')
  f.media.currentTime = 2
  await f.queue(2)
  await f.queue(1)
  f.ready()
  assert.equal(f.writes.length, 0)
  assert.ok(history.options.signal.aborted && lyrics.options.signal.aborted)
  history.resolve({ data: { play_time: 550, total_time: 900 } })
  lyrics.resolve({ data: 'stale lyrics' })
  await flush()
  assert.equal(f.media.currentTime, 0)
  assert.equal(f.engine.lrc.text, '')
  assert.equal(f.state.lyricLoading, true)
  f.take('history').resolve({ data: { play_time: 65, total_time: 900 } })
  await flush()
  assert.equal(f.media.currentTime, 65)
})

test('only the automatic successor skips resume, never the next work', async () => {
  const f = await fixture()
  await f.playing(2)
  const end = async () => {
    Object.assign(f.media, { currentTime: 900, paused: true, ended: true })
    f.emit.ended()
    await nextTick()
  }
  await end()
  f.ready()
  assert.equal(f.state.queueIndex, 1)
  assert.ok(!f.requests.some(r => r.url.includes('history')))
  await end()
  assert.equal(f.state.playing, false)
  await f.queue(2)
  f.ready()
  assert.equal(f.take('history').options.params.work_id, 2)
})

test('logout queues the final snapshot under the original account', async () => {
  const f = await fixture()
  f.storage.set('jwt-token', 'first')
  await f.playing()
  f.media.currentTime = 15
  f.emit.pagehide()
  f.media.currentTime = 20
  f.engine.stop({ saveHistory: true })
  f.storage.set('jwt-token', 'other')
  assert.equal(f.writes.length, 1)
  await flush()
  assert.deepEqual(f.writes.map(w => w.play_time), [15, 20])
  assert.equal(f.writes[1].options.headers.Authorization, 'Bearer first')
})

test('lyrics stay loading through download and reset on check failure', async () => {
  const f = await fixture()
  await f.queue(1)
  f.take('check-lrc').resolve({ data: { result: true, hash: '1/9' } })
  await flush()
  assert.equal(f.state.lyricLoading, true)
  f.take('stream').resolve({ data: 'lyrics' })
  await flush()
  assert.equal(f.state.lyricAvailable, true)
  assert.equal(f.state.lyricLoading, false)
  await f.queue(2)
  f.take('check-lrc').reject(new Error('offline'))
  await flush()
  assert.equal(f.state.lyricAvailable, false)
  assert.equal(f.state.lyricLoading, false)
})

test('external pause belongs to the current track, not the previous one', async () => {
  const f = await fixture()
  await f.playing()
  f.media.pause()
  f.emit.pause()
  await f.queue(2)
  f.advance(300)
  assert.equal(f.state.playing, true)
  f.ready()
  f.media.pause()
  f.emit.pause()
  f.emit.canplay()
  assert.equal(f.media.paused, true)
  f.advance(300)
  assert.equal(f.state.playing, false)
})

test('decode failure keeps the queue and retry waits for readiness before seeking', async () => {
  const f = await fixture()
  await f.queue(1)
  f.media.error = { code: 3 }
  f.emit.error()
  await nextTick()
  assert.equal(f.state.playing, false)
  assert.equal(f.state.queue.length, 1)
  assert.match(f.errors[0], /解码/)
  f.engine.commit('PLAY')
  f.engine.commit('SET_SEEKTIME', 50)
  await nextTick()
  assert.equal(f.media.paused, true)
  f.ready()
  assert.equal(f.media.currentTime, 50)
  assert.equal(f.state.elementPlaying, true)
})

test('sleep deadline survives visibility changes and clears storage', async () => {
  const f = await fixture()
  await f.playing()
  f.storage.set('sleepDeadline', 100999)
  f.engine.commit('SET_SLEEP_TIMER', { time: '00:01', deadline: 100999 })
  await nextTick()
  f.advance(998)
  f.emit.visibilitychange()
  assert.equal(f.state.playing, true)
  f.advance(1)
  assert.equal(f.state.playing, false)
  assert.equal(f.state.sleepDeadline, null)
  assert.equal(f.storage.has('sleepDeadline'), false)
})

test('revoked session clears private media and controls without saving', async () => {
  const f = await fixture()
  f.storage.set('nsfwMode', 'true')
  await f.playing()
  assert.equal(f.mediaSession.metadata.artwork.length, 0)
  assert.equal(typeof f.actions.play, 'function')
  f.media.currentTime = 30
  f.engine.stop()
  await nextTick()
  assert.equal(f.mediaSession.metadata, null)
  assert.equal(f.actions.play, null)
  assert.equal(f.state.queue.length, 0)
  assert.equal(f.writes.length, 0)
})
