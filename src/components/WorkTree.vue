<template>
  <div class="q-ma-md">
    <q-breadcrumbs gutter="xs" v-if="path.length">
      <q-breadcrumbs-el   >
        <q-btn no-caps flat dense size="md" icon="folder" @click="path = []">ROOT</q-btn>
      </q-breadcrumbs-el>

    <q-breadcrumbs-el v-for="(folderName, index) in path" :key="index" class="cursor-pointer">
        <q-btn no-caps flat dense size="md" icon="folder" @click="onClickBreadcrumb(index)">{{
          getDisplayName(folderName) }}</q-btn>
      </q-breadcrumbs-el>
    </q-breadcrumbs>

    <q-card flat bordered>
      <q-list separator>
        <q-item
          clickable
          v-ripple
          v-for="(item, index) in fatherFolder"
          :key="index"
          :active="item.type === 'audio' && currentTrack.hash === item.hash"
          active-class="work-tree-item--active"
          @click="onClickItem(item)"
          class="work-tree-item non-selectable"
        >
          <q-item-section avatar>
            <q-icon size="md" v-if="item.type === 'folder'" class="work-tree-icon work-tree-icon--folder" name="folder" />
            <q-icon size="md" v-else-if="item.type === 'text'" class="work-tree-icon work-tree-icon--text" name="description" />
            <q-icon size="md" v-else-if="item.type === 'image'" class="work-tree-icon work-tree-icon--image" name="photo" />
            <q-icon size="md" v-else-if="item.type === 'other'" class="work-tree-icon work-tree-icon--other" name="description" />
            <q-icon v-else size="md" class="work-tree-icon work-tree-icon--audio" :name="playIcon(item.hash)" />
          </q-item-section>

          <q-item-section>
            <q-item-label lines="2">{{ item.title }}</q-item-label>
            <q-item-label v-if="item.children" caption lines="1" class="work-tree-count">
              {{ `${item.children.length} 项目` }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <q-dialog v-model="lyricDialogOpen" @hide="cancelLyricRequest">
      <q-card class="tree-lyrics-dialog app-surface app-text column no-wrap">
        <q-card-section class="row items-start no-wrap q-py-sm">
          <div class="col">
            <div class="text-h6">歌词文件</div>
            <div class="ellipsis text-body2 app-text-secondary q-mt-xs">
              {{ lyricDialogTitle }}
            </div>
          </div>
          <q-btn flat round dense icon="close" aria-label="关闭歌词" v-close-popup />
        </q-card-section>

        <q-separator />

        <q-card-section class="tree-lyrics-dialog__scroll col scroll q-px-none q-pt-none">
          <div v-if="lyricDialogLines.length > 0" class="app-lyric-text q-px-sm q-py-sm">
            <p v-for="(line, index) in lyricDialogLines" :key="index"
              class="tree-lyrics-dialog__line text-body1 text-weight-medium text-center q-mt-none q-mb-md">
              {{ line }}
            </p>
          </div>
          <div v-else class="full-height row items-center justify-center text-body2 app-text-secondary">
            {{ lyricDialogLoading ? '歌词文本加载中…' : '没有可显示的歌词文本' }}
          </div>
        </q-card-section>
      </q-card>
    </q-dialog>

    <q-dialog v-model="imageDialogOpen" @hide="closeImageDialog">
      <q-card class="tree-image-dialog app-surface app-text column no-wrap">
        <q-card-section class="row items-start no-wrap q-py-sm">
          <div class="col">
            <div class="text-h6">图片预览</div>
            <div class="ellipsis text-body2 app-text-secondary q-mt-xs">
              {{ imageDialogTitle }}
            </div>
          </div>
          <q-btn flat round dense icon="close" aria-label="关闭图片" v-close-popup />
        </q-card-section>

        <q-separator />

        <q-card-section class="relative-position overflow-hidden row items-center justify-center q-pa-none">
          <img
            v-if="imageDialogUrl"
            :src="imageDialogUrl"
            :alt="imageDialogTitle"
            class="tree-image-dialog__image block"
            @load="onImageLoaded"
            @error="onImageError"
          >
          <div v-if="imageDialogLoading"
            class="absolute-full row items-center justify-center app-surface q-pa-xl" role="status">
            <q-spinner color="app-accent" size="2.5rem" />
          </div>
          <div v-else-if="imageDialogFailed"
            class="absolute-full row items-center justify-center app-surface q-pa-xl text-body2 app-text-secondary"
            role="alert">
            图片加载失败
          </div>
        </q-card-section>
      </q-card>
    </q-dialog>
  </div>
</template>

<script>
import Lyric from 'lrc-file-parser'
import { mapState, mapGetters } from 'vuex'
import { buildMediaUrl } from '../utils/mediaUrl'
import NotifyMixin from '../mixins/Notification.js'

export default {
  name: 'WorkTree',

  mixins: [NotifyMixin],

  data() {
    return {
      path: [],
      truncateLength: 5,
      lyricDialogOpen: false,
      lyricDialogTitle: '',
      lyricDialogLines: [],
      lyricDialogLoading: false,
      lyricDialogRequest: 0,
      imageDialogOpen: false,
      imageDialogTitle: '',
      imageDialogUrl: '',
      imageDialogLoading: false,
      imageDialogFailed: false
    }
  },

  props: {
    tree: {
      type: Array,
      required: true,
    },
    metadata: {
      type: Object,
      required: true
    }
  },

  watch: {
    tree () {
      this.initPath()
    }
  },

  computed: {
    fatherFolder () {
      let fatherFolder = this.tree.concat()
      this.path.forEach(folderName => {
        fatherFolder = fatherFolder.find(item => item.type === 'folder' && item.title === folderName).children
      })

      return fatherFolder
    },

    // 当前文件夹里的音轨：点其中一条就是"播放这一章"，队列里只放曲目自己的字段，
    // 作品级信息（作品名、社团、R18）由 store 从 metadata 里记一份
    tracks () {
      return this.fatherFolder.filter(item => item.type === 'audio')
    },

    ...mapState('AudioPlayer', [
      'playing'
    ]),

    ...mapGetters('AudioPlayer', [
      'currentTrack'
    ])
  },

  methods: {
    getDisplayName(name) {
      if (name.length <= this.truncateLength) return name
      return name.slice(0, this.truncateLength) + '...'
    },

    playIcon (hash) {
      return this.playing && this.currentTrack.hash === hash ? "pause" : "play_arrow"
    },

    initPath () {
      const initialPath = []
      let fatherFolder = this.tree.concat()
      while (fatherFolder.length === 1) {
        if (fatherFolder[0].type === 'audio') {
          break
        }
        initialPath.push(fatherFolder[0].title)
        fatherFolder = fatherFolder[0].children
      }
      this.path = initialPath
    },

    onClickBreadcrumb (index) {
      this.path = this.path.slice(0, index+1)
    },

    onClickItem (item) {
      if (item.type === 'folder') {
        this.path.push(item.title);
      } else if (item.type === 'text') {
        if (this.isLrcFile(item)) {
          this.openLyricDialog(item);
        } else {
          this.openFile(item);
        }
      } else if (item.type === 'image') {
        this.openImageDialog(item);
      } else if (item.type === 'other') {
        this.download(item);
      } else if (item.type === 'audio') {
        this.onClickPlayButton(item.hash)
      }
    },

    onClickPlayButton (hash) {
      if (this.currentTrack.hash === hash) {
        this.$store.commit('AudioPlayer/TOGGLE_PLAYING')
      } else {
        this.playTracks(hash)
      }
    },

    playTracks (hash) {
      this.$store.commit('AudioPlayer/SET_QUEUE', {
        work: this.metadata,
        tracks: this.tracks.concat(),
        index: this.tracks.findIndex(file => file.hash === hash),
      })
      this.$store.commit('AudioPlayer/PLAY')
    },

    download (file) {
      const token = this.$q.localStorage.getItem('jwt-token') || '';
      // Fallback to old API for an old backend
      const url = buildMediaUrl(
        file.mediaDownloadUrl || `/api/media/download/${file.hash}`,
        token
      );
      const link = document.createElement('a');
      link.href = url;
      link.target="_blank";
      link.click();
    },

    openFile (file) {
      const token = this.$q.localStorage.getItem('jwt-token') || '';
      // Fallback to old API for an old backend
      const url = buildMediaUrl(
        file.mediaStreamUrl || `/api/media/stream/${file.hash}`,
        token
      );
      const link = document.createElement('a');
      link.href = url;
      link.target="_blank";
      link.click();
    },

    openImageDialog (file) {
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      this.imageDialogTitle = file.title
      this.imageDialogUrl = buildMediaUrl(
        file.mediaStreamUrl || `/api/media/stream/${file.hash}`,
        token
      )
      this.imageDialogLoading = true
      this.imageDialogFailed = false
      this.imageDialogOpen = true
    },

    onImageLoaded () {
      this.imageDialogLoading = false
      this.imageDialogFailed = false
    },

    onImageError () {
      this.imageDialogLoading = false
      this.imageDialogFailed = true
    },

    closeImageDialog () {
      this.imageDialogLoading = false
      this.imageDialogFailed = false
      this.imageDialogUrl = ''
    },

    isLrcFile (file) {
      return /\.lrc$/i.test(file.title || '')
    },

    async openLyricDialog (file) {
      const request = ++this.lyricDialogRequest
      const token = this.$q.localStorage.getItem('jwt-token') || ''
      const url = buildMediaUrl(
        file.mediaStreamUrl || `/api/media/stream/${file.hash}`,
        token
      )

      this.lyricDialogTitle = file.title
      this.lyricDialogLines = []
      this.lyricDialogLoading = true
      this.lyricDialogOpen = true

      try {
        const response = await this.$axios.get(url, {
          responseType: 'text',
          transformResponse: [data => data]
        })
        if (request !== this.lyricDialogRequest) return

        this.lyricDialogLines = this.parseLyricLines(response.data)
      } catch (error) {
        if (request !== this.lyricDialogRequest) return

        if (error.response) {
          this.showErrNotif(
            error.response.data.error ||
            `${error.response.status} ${error.response.statusText}`
          )
        } else {
          this.showErrNotif(error.message || error)
        }
      } finally {
        if (request === this.lyricDialogRequest) {
          this.lyricDialogLoading = false
        }
      }
    },

    parseLyricLines (content) {
      let lines = []
      const lyric = new Lyric({
        onSetLyric (parsedLines) {
          lines = parsedLines.map(line => line.text)
        }
      })

      lyric.setLyric(typeof content === 'string' ? content : String(content || ''))
      return lines
    },

    cancelLyricRequest () {
      this.lyricDialogRequest += 1
      this.lyricDialogLoading = false
    },
  }
}
</script>

<style lang="scss" scoped>
.work-tree-item--active {
  background-color: var(--app-selection-bg);
  color: var(--app-selection-text);
  box-shadow: inset 3px 0 0 var(--app-selection-accent);
}

.work-tree-icon--folder {
  color: var(--app-file-folder);
}

.work-tree-icon--text,
.work-tree-icon--other {
  color: var(--app-file-text);
}

.work-tree-icon--image {
  color: var(--app-file-image);
}

.work-tree-icon--audio {
  color: var(--app-accent);
}

.work-tree-item--active .work-tree-icon {
  color: var(--app-selection-text);
}

.work-tree-count {
  color: var(--app-text-secondary);
  font-variant-numeric: tabular-nums;
}

.work-tree-item--active .work-tree-count {
  color: inherit;
  opacity: 0.72;
}

.tree-lyrics-dialog {
  width: min(560px, calc(100vw - 32px));
  height: min(82vh, 880px);
}

.tree-lyrics-dialog__scroll {
  min-height: 0;
  overscroll-behavior: contain;
}

.tree-lyrics-dialog__line {
  overflow-wrap: anywhere;
}

.tree-image-dialog {
  width: fit-content;
  max-width: calc(100vw - 32px);
}

.tree-image-dialog__image {
  max-width: 100%;
  max-height: calc(var(--q-dialog-viewport-height, 100dvh) - 128px);
}
</style>
