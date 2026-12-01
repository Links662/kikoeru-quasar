<template>
  <div class="column">
    <div class="row items-center q-px-md q-py-sm">
      <q-select
        v-model="selectedFilename"
        :options="logs"
        :loading="loadingList"
        emit-value
        map-options
        :option-label="formatRunLabel"
        option-value="filename"
        dense
        outlined
        options-dense
        class="col"
        label="选择扫描记录"
        @update:model-value="selectLog"
      >
        <template v-slot:append>
          <q-btn
            flat
            dense
            round
            icon="refresh"
            aria-label="刷新历史日志"
            :loading="loadingLog"
            @click.stop="fetchLogs"
          />
        </template>
      </q-select>
    </div>

    <q-separator />

    <LogLevelToggle v-model="levelFilter" />

    <q-separator />

    <div class="app-log-viewport">
      <q-scroll-area
        v-if="visibleLines.length > 0"
        class="full-height bg-grey-10 text-grey-2"
      >
        <div class="q-pa-md">
          <div
            v-for="(line, index) in visibleLines"
            :key="index"
            class="scan-log-line text-mono text-body2"
            :class="lineClass(line)"
          >
            {{ line }}
          </div>
        </div>
      </q-scroll-area>
      <LogEmptyState
        v-else
        class="bg-grey-10"
        :message="emptyMessage"
      />
    </div>
  </div>
</template>

<script>
import NotifyMixin from '../mixins/Notification.js'
import LogLevelToggle from './LogLevelToggle.vue'
import LogEmptyState from './LogEmptyState.vue'
import { getCollectionTaskTitle } from '../utils/collectionTasks'

export default {
  name: 'ScannerLogHistoryPanel',

  mixins: [NotifyMixin],

  components: {
    LogLevelToggle,
    LogEmptyState
  },

  data () {
    return {
      logs: [],
      selectedFilename: null,
      logText: '',
      levelFilter: 'all',
      loadingList: false,
      loadingLog: false,
      listRequestId: 0,
      logRequestId: 0
    }
  },

  computed: {
    visibleLines () {
      return this.logText
        .split(/\r?\n/)
        .filter(line => line.length > 0)
        .filter(line => {
          if (this.levelFilter === 'all') return true
          return line.includes(`[${this.levelFilter.toUpperCase()}]`)
        })
    },

    emptyMessage () {
      if (this.loadingList || this.loadingLog) return '正在加载日志'
      if (!this.selectedFilename) return '暂无扫描日志'
      if (!this.logText) return '日志文件暂无内容'
      return '没有符合筛选条件的日志'
    }
  },

  mounted () {
    this.fetchLogs()
  },

  methods: {
    kindLabel (kind) {
      return getCollectionTaskTitle(kind)
    },

    formatRunLabel (log) {
      return `${this.formatRunTime(log)} · ${this.kindLabel(log.kind)}`
    },

    formatRunTime (log) {
      const date = new Date(log.startedAt)
      if (Number.isNaN(date.getTime())) return log.filename
      return date.toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      })
    },

    lineClass (line) {
      if (line.includes('[ERROR]')) return 'text-red-4'
      if (line.includes('[WARN]')) return 'text-amber-5'
      if (line.includes('[SUCCESS]')) return 'text-green-4'
      return ''
    },

    async fetchLogs () {
      const requestId = ++this.listRequestId
      this.loadingList = true

      try {
        const response = await this.$axios.get('/api/scanner/logs')
        if (requestId !== this.listRequestId) return

        this.logs = response.data.logs || []
        const selectedStillExists = this.logs.some(
          log => log.filename === this.selectedFilename
        )
        const nextFilename = selectedStillExists
          ? this.selectedFilename
          : (this.logs[0] ? this.logs[0].filename : null)

        if (nextFilename !== this.selectedFilename) {
          this.selectedFilename = nextFilename
          this.logText = ''
        }
        if (nextFilename) {
          this.loadingLog = true
          await this.loadLog(nextFilename, { silent: true })
        }
      } catch (error) {
        if (requestId !== this.listRequestId) return
        if (error.response && error.response.status === 401) return
        const message = error.response && error.response.data
          ? error.response.data.error
          : error.message
        this.showErrNotif(message || '加载扫描日志列表失败')
      } finally {
        if (requestId === this.listRequestId) this.loadingList = false
      }
    },

    async loadLog (filename, { silent = false } = {}) {
      if (!filename) {
        this.selectedFilename = null
        this.logText = ''
        return
      }

      const requestId = ++this.logRequestId
      if (!silent) {
        this.selectedFilename = filename
        this.loadingLog = true
      }

      try {
        const response = await this.$axios.get(
          `/api/scanner/logs/${encodeURIComponent(filename)}`,
          { responseType: 'text' }
        )
        if (
          requestId !== this.logRequestId ||
          filename !== this.selectedFilename
        ) {
          return
        }
        this.logText = response.data
      } catch (error) {
        if (requestId !== this.logRequestId) return
        if (error.response && error.response.status === 401) return
        const message = error.response && error.response.data
          ? error.response.data.error
          : error.message
        if (!silent) this.showErrNotif(message || '加载扫描日志失败')
      } finally {
        if (requestId === this.logRequestId) this.loadingLog = false
      }
    },

    selectLog (filename) {
      if (filename) this.loadLog(filename)
    }
  }
}
</script>

<style lang="scss" scoped>
.scan-log-line {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
