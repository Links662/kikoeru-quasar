<template>
  <!-- 与普通作品卡片一致：仅 R18 作品在 NSFW 模式下打码 -->
  <q-item
    clickable
    v-ripple
    :aria-label="playLabel"
    class="app-cover-card recent-card app-surface non-selectable q-pa-none overflow-hidden"
    @click="onClickPlay()"
  >
    <q-img
      :src="coverUrl"
      :ratio="4/3"
      alt=""
      :img-class="recentwork.nsfw ? 'cover-mask' : ''"
      class="recent-cover full-width"
    >
      <!-- 封面叠层默认被 Quasar 的 `.q-img__content > div` 撑了 16px 内边距，
           叠加内容统一放在 transparent no-padding 包装层里 -->
      <div class="absolute-top-left transparent no-padding">
        <q-chip dense square color="brown" text-color="white" class="q-ma-sm">
          {{ rjLabel }}
        </q-chip>
      </div>

      <div class="absolute-bottom transparent no-padding">
        <div class="recent-caption text-white q-px-sm q-py-xs">
          <span class="text-caption text-weight-medium ellipsis-2-lines"> {{ recentwork.file_name }} </span>
          <span class="text-caption"> 上次播放到: {{ this.formatSeconds(recentwork.play_time) }} </span>
        </div>
      </div>
    </q-img>
  </q-item>
</template>

<script>
import NotifyMixin from '../mixins/Notification.js'
import { endSession } from '../services/session'
import { formatRJLabel } from '../utils/rjCode'
import { buildCoverUrl } from '../utils/mediaUrl'
import { createRecentPlaybackRequests, normalizeRecentPlayback, resolveRecentPlayback } from '../utils/recentPlayback'

const playbackRequests = createRecentPlaybackRequests()

export default {
  name: 'RecentCard',

  mixins: [NotifyMixin],

  props: {
    recentwork: {
      type: Object,
      required: true
    }
  },

  computed: {
    coverUrl () {
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      return buildCoverUrl(this.recentwork.work_id, token)
    },

    rjLabel () {
      return this.recentwork.work_id ? formatRJLabel(this.recentwork.work_id) : ''
    },

    playLabel () {
      const fileName = this.recentwork.file_name || this.rjLabel
      return `播放 ${fileName}`
    },
  },

  data () {
    return { cancelPlaybackRequest: null }
  },

  deactivated () {
    this.cancelPlaybackRequest?.()
  },

  beforeUnmount () {
    this.cancelPlaybackRequest?.()
  },

  methods: {
    async onClickPlay () {
      const request = playbackRequests.begin()
      this.cancelPlaybackRequest = request.cancel
      const getToken = () => this.$q.localStorage.getItem('jwt-token') || ''
      const token = getToken()
      const isCurrent = () => request.isCurrent() && token === getToken()

      try {
        const history = normalizeRecentPlayback(this.recentwork)
        if (!history) {
          this.showWarnNotif('无法识别这条播放记录，请从作品详情选择音轨')
          return
        }

        const options = { signal: request.signal }
        const [metadataResponse, tracksResponse] = await Promise.all([
          this.$axios.get(`/api/work/${history.work_id}`, options),
          this.$axios.get(`/api/tracks/${history.work_id}`, options)
        ])
        if (!isCurrent()) return

        const playback = resolveRecentPlayback(tracksResponse.data, history)
        if (playback.status !== 'ready') {
          this.showWarnNotif(playback.status === 'ambiguous'
            ? '找到多个同名音轨，无法安全续播，请从作品详情选择音轨'
            : '播放记录中的音轨已不存在，请从作品详情选择音轨')
          return
        }

        this.$store.commit('AudioPlayer/SET_QUEUE', {
          work: metadataResponse.data,
          tracks: playback.tracks,
          index: playback.index
        })
        this.$store.commit('AudioPlayer/PLAY')
      } catch (error) {
        if (!isCurrent()) return
        if (error.response?.status === 401) {
          if (endSession(this)) this.showWarnNotif('会话已失效，请重新登录')
          return
        }
        this.showErrNotif(error.response?.data?.error || error.message || error)
      } finally {
        request.cancel()
        if (this.cancelPlaybackRequest === request.cancel) this.cancelPlaybackRequest = null
      }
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
    }
  },
}
</script>

<style lang="scss" scoped>
  .recent-card {
    transition: transform 160ms ease-out, box-shadow 160ms ease-out;
    border: 1px solid var(--app-border);
    box-shadow: none;
  }

  .recent-caption {
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.78));
  }

  @media (hover: hover) and (pointer: fine) {
    .recent-card:hover,
    .recent-card:focus-visible {
      transform: translateY(-2px);
      box-shadow: 0 2px 4px -1px var(--app-shadow);
    }
  }

</style>
