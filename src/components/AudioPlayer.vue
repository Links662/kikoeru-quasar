<template>
  <div>
    <transition name="player-slide">
      <q-card square v-show="hasTrack && !hide"
        class="fixed-bottom-right app-surface app-text audio-player column no-wrap"
        :class="{ 'audio-player--lyrics-expanded': lyricsExpanded }"
        @wheel.prevent @touchmove.prevent>
        <!-- 音声封面 -->
        <div class="bg-dark row items-center albumart relative-position overflow-hidden col-shrink">
          <q-img v-show="!lyricsExpanded" fit="contain" :src="coverUrl"
            :img-class="currentWork.nsfw ? 'cover-mask' : ''" :ratio="4 / 3" />

          <!-- 歌词：只有当前这一句，压在封面下沿，从下往上弹出来。
               播放列表展开时它就在列表上方，两块可以同时开着 -->
          <transition name="lyrics-pop">
            <div v-if="lyricsOpen && !lyricsExpanded"
              class="lyrics-view absolute-bottom row items-center justify-center overflow-hidden">
              <div class="lyrics-view__line app-lyric-text text-center text-h6 text-bold ellipsis-2-lines">
                {{ currentLyric }}
              </div>
            </div>
          </transition>

          <!-- 长按歌词按钮后，歌词面板占满封面到播放控制按钮之间的空间 -->
          <div v-if="lyricsExpanded"
            class="full-lyrics-inline absolute-full column no-wrap app-surface">
            <div class="full-lyrics-inline__scroll col scroll"
              @wheel.stop @touchmove.stop>
              <div v-if="fullLyrics.length > 0"
                class="full-lyrics-inline__content app-lyric-text q-px-md q-pb-lg">
                <p v-for="(line, index) in fullLyrics" :key="index"
                  class="full-lyrics-inline__line text-body1 text-weight-medium text-center q-mt-none q-mb-md">
                  {{ line }}
                </p>
              </div>
              <div v-else class="full-height row items-center justify-center q-pa-lg text-body2 app-text-secondary">
                {{ lyricLoading ? '歌词文本加载中…' : '没有可显示的歌词文本' }}
              </div>
            </div>
          </div>

          <q-btn dense round size="md" icon="keyboard_arrow_down"
            aria-label="收起播放器" @click="toggleHide()"
            class="app-theme-control absolute-top-left q-ma-sm" />
          <q-btn dense round size="md" icon="info_outline" aria-label="打开作品详情"
            class="app-theme-control absolute-top-right q-ma-sm"
            @click="openWorkDetail()" />
        </div>

        <!-- 当前播放列表：每页固定 4 行 + 一条分页条，所有操作都是直接点击（播放 / 上下挪位 / 移除） -->
        <div class="current-play-list app-surface relative-position col-auto overflow-hidden"
          v-show="queueOpen && !lyricsExpanded">
          <!-- 只渲染当前页的 4 行，列表本身不滚动，因此没有滚轮和手势要处理 -->
          <q-list class="queue-list overflow-hidden">
            <q-item v-for="row in pageTracks" :key="row.index"
              :active="queueIndex === row.index" active-class="queue-item--active"
              class="queue-item non-selectable q-py-none q-px-sm">
              <!-- 上/下箭头：点一下把这条曲目挪一位（拖动已取消，鼠标和触摸都走这里） -->
              <q-item-section side class="queue-arrows">
                <q-btn flat icon="arrow_upward" aria-label="上移"
                  :disable="row.index === 0" @click.stop="moveTrack(row.index, -1)" />
                <q-btn flat icon="arrow_downward" aria-label="下移"
                  :disable="row.index === queue.length - 1" @click.stop="moveTrack(row.index, 1)" />
              </q-item-section>

              <q-item-section>
                <div class="row no-wrap items-center full-width q-gutter-x-sm">
                  <q-img fit="contain" :src="thumbCoverUrl" :img-class="currentWork.nsfw ? 'cover-mask' : ''" class="rounded-borders queue-item__cover" />

                  <q-item-label lines="2" class="queue-item__title col">
                    <span
                      role="button"
                      tabindex="0"
                      :aria-label="`播放 ${row.track.title}`"
                      class="queue-item__title-link"
                      @click.stop="onClickTrack(row.index)"
                      @keydown.enter.prevent="onClickTrack(row.index)"
                      @keydown.space.prevent="onClickTrack(row.index)"
                    >
                      {{ shortTitle(row.track.title) }}
                    </span>
                  </q-item-label>
                </div>
              </q-item-section>

              <q-item-section side class="queue-remove">
                <q-btn flat round icon="clear" aria-label="从播放列表移除"
                  @click.stop="removeFromQueue(row.index)" />
              </q-item-section>
            </q-item>
          </q-list>

          <div class="queue-pager row items-center justify-center">
            <q-pagination :model-value="page + 1" :max="pageCount"
              :max-pages="1" :boundary-numbers="false" :ellipses="false" direction-links
              icon-prev="chevron_left" icon-next="chevron_right"
              size="md" padding="xs" color="app-text-secondary"
              active-color="app-accent" active-design="flat"
              @update:model-value="goPage($event - 1)" />
          </div>
        </div>

        <!-- 进度条：数据来自 store，播放引擎已不依赖本组件存在 -->
        <div class="row items-center q-mx-sm q-my-sm">
          <div class="col-auto">{{ formatSeconds(seekValue) }}</div>
          <q-slider
            class="col q-mx-sm"
            :model-value="seekValue"
            :min="0"
            :max="sliderMax"
            :step="1"
            :disable="!hasTrack"
            thumb-size="12px"
            color="app-accent"
            aria-label="播放进度"
            :aria-valuetext="formatSeconds(seekValue)"
            @update:model-value="onSeekInput"
            @change="onSeekChange"
          />
          <div class="col-auto">{{ formatSeconds(duration) }}</div>
        </div>

        <!-- Place holder for iOS -->
        <div class="q-pt-xs" v-if="$q.platform.is.ios" />

        <q-item class="text-center non-selectable q-py-sm q-px-md">
          <q-item-section>
            <q-item-label lines="2" class="text-bold">{{ currentTrack.title }}</q-item-label>
            <q-item-label caption lines="1">{{ currentWork.album }}</q-item-label>
          </q-item-section>
        </q-item>

        <!-- Place holder for iOS -->
        <div class="q-pt-sm" v-if="$q.platform.is.ios" />

        <!-- 播放按钮控件 -->
        <div class="row justify-around control-row">
          <!-- 短按：展开/收起播放列表；长按 2 秒：清空播放列表 -->
          <div class="col-auto hold-control">
            <q-btn flat dense size="md" icon="queue_music"
              :color="queueOpen ? 'app-accent' : undefined"
              aria-label="展开播放列表；长按清空"
              @click="onPressClick('queue')" @mousedown="startPress('queue')" @touchstart="startPress('queue')"
              @mouseleave="cancelPress" @contextmenu.prevent
              class="non-selectable control-btn" />
            <q-circular-progress v-if="isPressing('queue')" class="hold-control__progress"
              size="46px" :value="pressProgress" :min="0" :max="100" :thickness="0.08"
              color="app-accent" rounded instant-feedback aria-hidden="true" />
          </div>
          <!-- 短按：上一首；长按：后退 -->
          <div class="col-auto hold-control">
            <q-btn flat dense size="lg" icon="skip_previous"
              aria-label="上一首；长按后退"
              @click="onPressClick('previous')" @mousedown="startPress('previous')"
              @touchstart="startPress('previous')" @mouseleave="cancelPress"
              class="non-selectable control-btn" />
            <q-circular-progress v-if="isPressing('previous')" class="hold-control__progress"
              size="46px" :value="pressProgress" :min="0" :max="100" :thickness="0.08"
              color="app-accent" rounded instant-feedback aria-hidden="true" />
          </div>
          <q-btn flat dense size="28px" :icon="playingIcon" :aria-label="playing ? '暂停' : '播放'"
            @click="togglePlaying()"
            class="col-auto control-btn control-btn--play" />
          <!-- 短按：下一首；长按：前进 -->
          <div class="col-auto hold-control">
            <q-btn flat dense size="lg" icon="skip_next"
              aria-label="下一首；长按前进"
              @click="onPressClick('next')" @mousedown="startPress('next')" @touchstart="startPress('next')"
              @mouseleave="cancelPress"
              class="non-selectable control-btn" />
            <q-circular-progress v-if="isPressing('next')" class="hold-control__progress"
              size="46px" :value="pressProgress" :min="0" :max="100" :thickness="0.08"
              color="app-accent" rounded instant-feedback aria-hidden="true" />
          </div>
          <!-- 歌词开关：没有歌词文件时置灰不可点。和播放列表互不影响，两者可同时开着 -->
          <div class="col-auto hold-control">
            <q-btn flat dense size="md" icon="lyrics" :disable="!hasLyric"
              :color="lyricsExpanded || lyricsOpen ? 'app-accent' : undefined"
              @click="onPressClick('lyrics')" @mousedown="startPress('lyrics')" @touchstart="startPress('lyrics')"
              @mouseleave="cancelPress" @contextmenu.prevent
              class="non-selectable control-btn" aria-label="歌词；长按查看完整歌词" />
            <q-circular-progress v-if="isPressing('lyrics')" class="hold-control__progress"
              size="46px" :value="pressProgress" :min="0" :max="100" :thickness="0.08"
              color="app-accent" rounded instant-feedback aria-hidden="true" />
          </div>
        </div>

        <!-- 音量控件：与进度条统一使用 Quasar q-slider，样式/主题色一致 -->
        <!-- HTML5 volume in iOS is read-only -->
        <div class="row items-center justify-center q-mx-sm volume-row" v-if="!$q.platform.is.ios">
          <q-icon name="volume_down" size="sm" class="col-auto" />
          <q-slider :model-value="volume" class="col q-mx-sm volume-slider" :min="0" :max="1"
            :step="0.01" thumb-size="12px" color="app-accent" aria-label="音量"
            @update:model-value="setVolume" />
          <q-icon name="volume_up" size="sm" class="col-auto" />
        </div>
      </q-card>
    </transition>
  </div>
</template>

<script>
import { mapState, mapGetters, mapMutations } from 'vuex'
import { buildCoverUrl } from '../utils/mediaUrl'
import { ignoreNavigationFailure } from '../utils/navigation'

// 当前播放列表每页固定显示的行数
const QUEUE_PAGE_SIZE = 4

// 按住这么久后才显示进度环，避免普通点击时闪一下反馈
const PRESS_PROGRESS_DELAY = 500

// 长按手势时长表：fire 到点触发动作，进度环用同一时长走完一圈；
// repeat 表示继续按住时按该间隔反复触发并重新走一圈
const LONG_PRESS = {
  queue: { fire: 2000 }, // 长按清空播放列表
  previous: { fire: 1000, repeat: 1000 }, // 长按后退，按住不放持续后退
  next: { fire: 1000, repeat: 1000 }, // 长按前进，按住不放持续前进
  lyrics: { fire: 2000 } // 长按打开完整歌词
}

export default {
  name: 'AudioPlayer',

  data() {
    return {
      page: 0, // 当前页（每页 QUEUE_PAGE_SIZE 行）
      // 进度条：拖动时只更新本地值，松手（change）才真正 seek
      seekValue: 0,
      seeking: false,
      seekingTimer: null,
      pressHeld: false, // 正有一次按住（到松手为止，期间忽略其他按钮）
      pressKey: null, // 当前按住的按钮
      pressProgressVisible: false,
      pressProgressDelayTimer: null,
      pressTimer: null,
      pressRepeatTimer: null,
      pressDone: false, // 本次长按已触发，用于吞掉随后的 click
      pressProgress: 0,
      pressProgressFrame: null,
      pressProgressStart: 0,
      pressProgressDuration: 0,
      lyricsExpanded: false,
    }
  },

  beforeUnmount() {
    this.cancelPress()
    clearTimeout(this.seekingTimer)
  },

  watch: {
    // 删除用 splice，队列引用不变，所以只能靠 deep 感知
    queue: {
      deep: true,
      handler (queue) {
        // 删掉最后一条时收起列表
        if (queue.length === 0) {
          if (this.queueOpen === true) this.setQueueOpen(false)
          this.page = 0
          return
        }

        // 队列变短后当前页可能越界
        if (this.page > this.pageCount - 1) {
          this.page = this.pageCount - 1
        }
      }
    },

    // 正在播放的那一首换了（点播 / 上下曲 / 自动切歌）→ 它不在当前页时翻过去。
    //
    // 这里看的是"换没换歌"（currentTrack 的引用变没变），而不是下标 queueIndex：
    // 删掉前面的一条也会让正在播放的那首整个往前挪一位，但播放的还是同一首，
    // 这时翻页只会把用户从他正在操作的那一页弹走。
    currentTrack () {
      if (this.lyricsExpanded === true) {
        this.lyricsExpanded = false
      }

      const index = this.queueIndex
      // 没有选中曲目（队列空 / 正在播放的这首刚被删掉）：留在当前页。
      // 队列变短导致页码越界由上面的 queue 监听兜底，不用在这里回到第一页
      if (index < 0) return

      const start = this.page * QUEUE_PAGE_SIZE
      if (index < start || index >= start + QUEUE_PAGE_SIZE) {
        this.page = Math.floor(index / QUEUE_PAGE_SIZE)
      }
    },

    // 展开列表时定位到正在播放的那一页
    queueOpen (open) {
      if (open !== true) return
      this.page = this.queueIndex < 0 ? 0 : Math.floor(this.queueIndex / QUEUE_PAGE_SIZE)
    },

    // 新曲目确实没有歌词时（不是"还在查"）把歌词收起来，按钮同时变灰。
    // "想要歌词"这个意愿不动，所以下一首有歌词时会自己弹回来
    lyricUnavailable (missing) {
      if (missing === true && this.lyricsOpen === true) {
        this.setLyricsOpen(false)
      }
    },

    // 又换到有歌词的曲目：如果用户还开着歌词，就自动展开
    hasLyric (hasLyric) {
      if (hasLyric === true && this.lyricsWanted === true && this.lyricsOpen !== true) {
        this.setLyricsOpen(true)
      }
    },

    // 播放进度 -> 进度条；正在拖动时不打断用户
    currentTime(value) {
      if (this.seeking === false) {
        this.seekValue = Math.floor(value)
      }
    },
  },

  computed: {
    coverUrl() {
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      const id = this.currentWork.id
      return buildCoverUrl(id, token)
    },

    // 进度条上限：duration 未就绪时给一个安全值，避免 q-slider 的 min 等于 max
    sliderMax() {
      const duration = this.duration
      return Number.isFinite(duration) && duration > 0 ? Math.floor(duration) : 1
    },

    workDetailUrl() {
      const id = this.currentWork.id
      return id ? `/work/${id}` : ""
    },

    // 队列里每一行的封面：整个队列是同一个作品，所以直接用队列封面的小图。
    // 用 sam（原图的等比缩略图），配合 contain 等比完整显示
    thumbCoverUrl() {
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      const id = this.currentWork.id
      return buildCoverUrl(id, token, 'sam')
    },

    queue() {
      return this.$store.state.AudioPlayer.queue
    },

    // 总页数（队列为空时也保证是 1，翻页按钮的边界就不用再判空）
    pageCount() {
      return Math.max(1, Math.ceil(this.queue.length / QUEUE_PAGE_SIZE))
    },

    // 当前页的行：带上它在整个队列里的下标，播放 / 删除 / 高亮都要用绝对下标
    pageTracks() {
      const start = this.page * QUEUE_PAGE_SIZE
      return this.queue
        .slice(start, start + QUEUE_PAGE_SIZE)
        .map((track, offset) => ({ track, index: start + offset }))
    },

    // 歌词查完了、而这首确实没有：用来把面板收起来
    lyricUnavailable() {
      return this.hasLyric !== true && this.lyricLoading !== true
    },

    playingIcon() {
      return this.playing ? "pause" : "play_arrow"
    },

    ...mapState('AudioPlayer', [
      'playing',
      'hide',
      'volume',
      'currentTime',
      'duration',
      'queueIndex',
      'queueOpen',
      'lyricsOpen',
      'currentLyric',
      'fullLyrics',
      'lyricLoading',
      'lyricsWanted'
    ]),

    ...mapGetters('AudioPlayer', [
      'currentTrack',
      'currentWork',
      'hasTrack',
      'hasLyric'
    ]),
  },

  methods: {
    ...mapMutations('AudioPlayer', {
      toggleHide: 'TOGGLE_HIDE',
      togglePlaying: 'TOGGLE_PLAYING',
      nextTrack: 'NEXT_TRACK',
      previousTrack: 'PREVIOUS_TRACK',
      rewind: 'SET_REWIND',
      forward: 'SET_FORWARD',
      setTrack: 'SET_TRACK',
      setQueueTracks: 'SET_QUEUE_TRACKS',
      removeFromQueue: 'REMOVE_FROM_QUEUE',
      emptyQueue: 'EMPTY_QUEUE',
      setVolume: 'SET_VOLUME',
      setSeekTime: 'SET_SEEKTIME',
      setQueueOpen: 'SET_QUEUE_OPEN',
      setLyricsOpen: 'SET_LYRICS_OPEN',
      showLyrics: 'SHOW_LYRICS',
      toggleQueue: 'TOGGLE_QUEUE',
      toggleLyrics: 'TOGGLE_LYRICS',
    }),

    // 拖动中：只更新本地值，避免和 timeupdate 打架
    onSeekInput(value) {
      this.seeking = true
      this.seekValue = value

      // 兜底：手势被打断时收不到 change，3 秒后恢复跟随播放进度
      clearTimeout(this.seekingTimer)
      this.seekingTimer = setTimeout(() => {
        this.seekingTimer = null
        this.seeking = false
      }, 3000)
    },

    // 松手（change）：把跳转意图交给播放引擎
    onSeekChange(value) {
      clearTimeout(this.seekingTimer)
      this.seekingTimer = null
      this.seeking = false
      this.seekValue = value
      this.setSeekTime(value)
    },

    formatSeconds(seconds) {
      let h = Math.floor(seconds / 3600) < 10
        ? '0' + Math.floor(seconds / 3600)
        : Math.floor(seconds / 3600)

      let m = Math.floor((seconds / 60 % 60)) < 10
        ? '0' + Math.floor((seconds / 60 % 60))
        : Math.floor((seconds / 60 % 60))

      let s = Math.floor((seconds % 60)) < 10
        ? '0' + Math.floor((seconds % 60))
        : Math.floor((seconds % 60))

      return h === "00"
        ? m + ":" + s
        : h + ":" + m + ":" + s
    },

    // 点整行 = 播放这一条
    onClickTrack(index) {
      this.setTrack(index)
    },

    /**
     * 长按手势：按住超过 LONG_PRESS[key].fire 就触发对应动作。
     * 松手可能发生在按钮之外（清空播放列表后没有在播曲目，整个播放器会隐藏），
     * 所以松手监听挂在 window 上，保证能收尾。
     */
    startPress(key) {
      // 计时器触发后会被置空，所以互斥要用 pressHeld 而不是 pressTimer
      if (this.pressHeld === true) return

      const conf = LONG_PRESS[key]

      this.pressHeld = true
      this.pressKey = key
      this.pressDone = false
      this.pressProgressVisible = false
      this.startPressProgress(conf.fire)

      this.pressProgressDelayTimer = setTimeout(() => {
        this.pressProgressDelayTimer = null
        if (this.pressHeld === true && this.pressKey === key) {
          this.pressProgressVisible = true
        }
      }, PRESS_PROGRESS_DELAY)

      this.pressTimer = setTimeout(() => {
        this.pressTimer = null
        this.pressDone = true
        this.fireLongPress(key)

        // 继续按住就按固定间隔反复快进/快退
        if (conf.repeat !== void 0) {
          this.restartPressProgress(conf.repeat)
          this.pressRepeatTimer = setInterval(() => {
            this.fireLongPress(key)
            this.restartPressProgress(conf.repeat)
          }, conf.repeat)
        }
      }, conf.fire)

      window.addEventListener('mouseup', this.cancelPress)
      window.addEventListener('touchend', this.cancelPress)
      window.addEventListener('touchcancel', this.cancelPress)
    },

    startPressProgress(duration) {
      this.stopPressProgress()

      this.pressProgressStart = performance.now()
      this.pressProgressDuration = duration
      this.pressProgress = 0

      const update = () => {
        if (this.pressHeld !== true || this.pressProgressDuration <= 0) return

        const elapsed = performance.now() - this.pressProgressStart
        this.pressProgress = Math.min((elapsed / this.pressProgressDuration) * 100, 100)
        this.pressProgressFrame = requestAnimationFrame(update)
      }

      this.pressProgressFrame = requestAnimationFrame(update)
    },

    restartPressProgress(duration) {
      this.pressProgressStart = performance.now()
      this.pressProgressDuration = duration
      this.pressProgress = 0
    },

    stopPressProgress() {
      if (this.pressProgressFrame !== null) {
        cancelAnimationFrame(this.pressProgressFrame)
        this.pressProgressFrame = null
      }

      this.pressProgress = 0
      this.pressProgressStart = 0
      this.pressProgressDuration = 0
    },

    fireLongPress(key) {
      if (key === 'queue') {
        this.emptyQueue()
      } else if (key === 'previous') {
        this.rewind()
      } else if (key === 'next') {
        this.forward()
      } else if (key === 'lyrics') {
        this.toggleFullLyrics()
      }
    },

    cancelPress() {
      if (this.pressProgressDelayTimer !== null) {
        clearTimeout(this.pressProgressDelayTimer)
        this.pressProgressDelayTimer = null
      }

      if (this.pressTimer !== null) {
        clearTimeout(this.pressTimer)
        this.pressTimer = null
      }

      if (this.pressRepeatTimer !== null) {
        clearInterval(this.pressRepeatTimer)
        this.pressRepeatTimer = null
      }

      window.removeEventListener('mouseup', this.cancelPress)
      window.removeEventListener('touchend', this.cancelPress)
      window.removeEventListener('touchcancel', this.cancelPress)

      this.stopPressProgress()
      this.pressHeld = false
      this.pressProgressVisible = false
      this.pressKey = null
    },

    // 长按已触发时浏览器补发的 click 要吞掉，否则会再走一次短按动作
    onPressClick(key) {
      if (this.pressDone === true) {
        this.pressDone = false
        return
      }

      if (key === 'queue') {
        this.toggleQueueView()
      } else if (key === 'previous') {
        this.previousTrack()
      } else if (key === 'next') {
        this.nextTrack()
      } else if (key === 'lyrics') {
        if (this.lyricsExpanded) {
          this.collapseFullLyrics()
        } else {
          this.toggleLyrics()
        }
      }
    },

    // 完整歌词和播放列表都占用封面区域。从完整歌词切到列表时先退出完整歌词，
    // 否则 queueOpen 虽然变成 true，列表仍会被模板里的 !lyricsExpanded 隐藏。
    toggleQueueView() {
      if (this.lyricsExpanded === true) {
        this.collapseFullLyrics()
        this.setQueueOpen(true)
        return
      }

      this.toggleQueue()
    },

    // 模板里用：按住的按钮显示进度环，任何图标都保持原样
    isPressing(key) {
      return this.pressHeld === true &&
        this.pressProgressVisible === true &&
        this.pressKey === key
    },

    toggleFullLyrics() {
      if (this.hasLyric !== true) return

      if (this.lyricsExpanded === true) {
        this.collapseFullLyrics()
        return
      }

      this.lyricsExpanded = true
      if (this.queueOpen === true) {
        this.setQueueOpen(false)
      }
    },

    collapseFullLyrics() {
      this.lyricsExpanded = false
      this.showLyrics()
    },

    /**
     * 点上/下箭头把某条曲目挪一位。拖动已取消，鼠标和触摸都走这里。
     * 正在播放的那条跟着自己的曲目走（只换下标，不换曲目），所以播放不中断。
     */
    moveTrack(index, offset) {
      const newIndex = index + offset
      if (newIndex < 0 || newIndex >= this.queue.length) return

      const queue = this.queue.concat()
      queue.splice(newIndex, 0, queue.splice(index, 1)[0])

      let playingIndex = this.queueIndex
      if (index === playingIndex) {
        playingIndex = newIndex
      } else if (index < playingIndex && newIndex >= playingIndex) {
        playingIndex -= 1
      } else if (index > playingIndex && newIndex <= playingIndex) {
        playingIndex += 1
      }

      this.setQueueTracks({ tracks: queue, index: playingIndex })

      // 挪过页边界时跟着它走，否则这条会从当前页消失
      const targetPage = Math.floor(newIndex / QUEUE_PAGE_SIZE)
      if (targetPage !== this.page) this.page = targetPage
    },

    // 翻页：只改当前页，不动队列
    goPage(target) {
      this.page = Math.min(Math.max(target, 0), this.pageCount - 1)
    },

    // 列表里显示的标题：去掉音频扩展名。它是文件管理信息，占着宽度，
    // 还容易把断行点挤到很难看的位置。完整文件名仍保留在行的 aria-label 中。
    shortTitle(title) {
      return String(title || '').replace(/\.(mp3|wav|flac|m4a|aac|ogg|opus|wma)$/i, '')
    },

    openWorkDetail() {
      // /work/:id 会被路由守卫改成打开详情面板，所以这里比较的是面板当前打开的作品
      const workid = this.workDetailUrl
        ? Number(this.workDetailUrl.split('/').pop())
        : null

      if (workid !== null && this.$store.state.WorkPanel.workId !== workid) {
        ignoreNavigationFailure(this.$router.push(this.workDetailUrl))
      }
      if (this.$q.screen.lt.sm) {
        this.toggleHide()
      }
    }
  }
}
</script>


<style lang="scss" scoped>
.audio-player {
  // The player is fixed to the viewport; keep its top below the navigation bar.
  --player-top-boundary: max(var(--app-header-height, 0px), 50px);

  // 竖直排布：封面 / 播放列表 / 播放控件；列表展开时由封面收缩让出空间
  // 除封面外都保持自身高度，不参与压缩
  > *:not(.albumart) {
    flex: 0 0 auto;
  }

  // Prevent content from spilling over the card's top edge on very short screens.
  overflow: hidden;

  // 宽度 > $breakpoint-sm-min
  @media (min-width: $breakpoint-sm-min) {
    width: 330px;
    margin: 0px 10px 10px 0px;
    max-height: calc(100vh - var(--player-top-boundary) - 20px);
    max-height: calc(100dvh - var(--player-top-boundary) - 20px);
  }

  // 宽度 < $breakpoint-xs-max (599px)
  @media (max-width: $breakpoint-xs-max) {
    width: 100%;
    height: calc(100vh - var(--player-top-boundary));
    height: calc(100dvh - var(--player-top-boundary));
  }
}

// 封面：空间不足时收缩；移动端吃掉剩余高度
.audio-player > .albumart {
  position: relative; // 歌词面板按封面区定位（absolute-full）
  min-height: 80px;

  // 宽度 < $breakpoint-xs-max (599px)
  @media (max-width: $breakpoint-xs-max) {
    width: 100%;
    flex: 1 1 auto;
  }
}

.audio-player--lyrics-expanded {
  @media (min-width: $breakpoint-sm-min) {
    height: calc(100vh - var(--player-top-boundary) - 20px);
    height: calc(100dvh - var(--player-top-boundary) - 20px);
  }
}

.audio-player--lyrics-expanded > .albumart {
  min-height: 0;
  flex: 1 1 auto;
}

.player-slide-enter-active,
.player-slide-leave-active {
  transition: transform 300ms cubic-bezier(.25, .8, .50, 1);
}

// 卡片是 fixed 且贴底（桌面端还带 10px 下边距），整块往下挪自身高度就完全移出视口
.player-slide-enter-from,
.player-slide-leave-to {
  transform: translateY(100%);
}

// 歌词：压在封面下沿的一条，高度跟着内容走。
// 使用和收起态播放条相同的实色表面，避免封面颜色影响歌词辨识度。
.lyrics-view {
  padding: 3px 12px;
  background-color: var(--app-surface);
  // 和封面、下方进度区各留一条分割线，保持与收起态歌词条一致
  border-top: 1px solid var(--app-border);
  border-bottom: 1px solid var(--app-border);
}

.lyrics-view__line {
  width: 100%;
  // text-h6 自带 2rem（32px）行高，单行歌词上下会显得很空，这里收紧到 1.3
  line-height: 1.3;
}

// 从封面下沿往上弹
.lyrics-pop-enter-active,
.lyrics-pop-leave-active {
  transition: transform 0.25s ease, opacity 0.25s ease;
}

.lyrics-pop-enter-from,
.lyrics-pop-leave-to {
  transform: translateY(100%);
  opacity: 0;
}

.full-lyrics-inline__scroll {
  min-height: 0;
}

.full-lyrics-inline__content {
  padding-top: 56px;
}

.full-lyrics-inline__line {
  overflow-wrap: anywhere;
}

// 播放控件区：一排按钮（含播放键）的高度和宽度固定，
// 音量条随播放器剩余宽度缩放并限制最大宽度；封面收缩时按钮不会跟着跳动
$control-row-height: 65px;
$control-btn-width: 55px;
$play-btn-width: 65px;
$volume-row-height: 50px;

.control-row {
  height: $control-row-height;
}

.control-btn {
  width: $control-btn-width;

  &--play {
    width: $play-btn-width;
  }
}

.hold-control {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: $control-row-height;
}

.hold-control .control-btn {
  height: 100%;
}

.hold-control__progress {
  position: absolute;
  top: 50%;
  left: 50%;
  pointer-events: none;
  transform: translate(-50%, -50%);

  :deep(.q-circular-progress__track) {
    color: var(--app-border);
  }
}

.volume-row {
  height: $volume-row-height;
}

.volume-slider {
  min-width: 0;
  max-width: min(70%, 320px);
}

// 行高沿用 Quasar q-item 的 min-height；一页固定 4 行，另加一条分页条。
$queue-row: 48px;
$queue-cover: 40px; // 行内封面：和收起态播放条同款，卡在 48px 行高里
$queue-page-rows: 4;
$queue-pager: 32px;
$queue-body: $queue-row * $queue-page-rows;
$queue-block: $queue-body + $queue-pager;

// 内嵌在播放器里的当前播放列表：高度固定成「4 行 + 分页条」，永远不出滚动条
.current-play-list {
  z-index: 1;
  height: $queue-block;
  // 和下面的播放控件（进度条起）用一条淡分割线隔开
  border-bottom: 1px solid var(--app-border);
}

// 列表本体：只放一页的行，固定高度，不滚动
.queue-list {
  height: $queue-body;
  // 和下面的分页条之间也隔一条
  border-bottom: 1px solid var(--app-border);
}

// 行首箭头 / 行尾删除：尺寸全部自己定。
// q-btn 的 size 是「放大」用的（内联 font-size，图标 = 1.715em × 字号），
// 原来的 size="sm" 把图标撑到 41px、按钮 41×45，横竖都占地方。
// 套在 .queue-item 里是为了盖过 Quasar 给 __section--side 的 16px 内边距。
.queue-item {
  // 固定行高，保证一页 4 行的高度是确定的（队列不足 4 条时下面留白）
  height: $queue-row;

  // 封面：正方形 + rounded-borders，和收起态播放条一致（原来是 38px 圆角头像）。
  // sam 保留原图比例：正方形封面正好铺满，其它比例用 contain 上下留白
  .queue-item__cover {
    width: $queue-cover;
    height: $queue-cover;
  }

  // 两行标题：字号压到 13px、行高 1.35，两行 ≈ 35px。
  // 默认的 14px/1.5 两行几乎顶满 48px 行高，看着挤
  .queue-item__title {
    font-size: 13px;
    line-height: 1.35;
  }

  .queue-item__title-link {
    cursor: pointer;
  }

  .queue-arrows,
  .queue-remove {
    .q-btn {
      min-width: 0;
      min-height: 0;
      padding: 0;
      line-height: 1;
    }
  }

  // 行首：两枚箭头竖着塞进 48px 的行高，与封面之间留 6px
  .queue-arrows {
    gap: 2px;
    padding-right: 6px;

    .q-btn {
      width: 22px;
      height: 22px;
      font-size: 12px; // 图标 1.715em ≈ 20.6px
    }
  }

  // 行尾：删除按钮与标题之间留 6px
  .queue-remove {
    padding-left: 6px;

    .q-btn {
      width: 24px;
      height: 24px;
      font-size: 13px; // 图标 1.715em ≈ 22.3px
    }
  }
}

// 当前曲目使用主题蓝的浅色选中面，避免深色模式里出现突兀的高饱和色块
.queue-item--active {
  background-color: var(--app-selection-bg);
  color: var(--app-selection-text);
  box-shadow: inset 3px 0 0 var(--app-selection-accent);
}

.queue-item .queue-arrows .q-btn {
  color: var(--app-text-secondary);
}

.queue-item .queue-remove .q-btn {
  color: var(--app-danger);
}

.queue-item--active .queue-arrows .q-btn {
  color: var(--app-selection-text);
}

// 分页条：QPagination 只保留方向键和当前页，居中一行。
.queue-pager {
  height: $queue-pager;
}

// 视口太矮，连「封面 + 4 行」都放不下时，列表改为盖在封面下沿
@media (max-height: 560px) {
  .current-play-list {
    margin-top: -$queue-block;
  }
}
</style>
