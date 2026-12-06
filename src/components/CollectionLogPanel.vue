<template>
  <q-card class="full-height">
    <div class="row items-center no-wrap q-pr-sm">
      <q-tabs
        v-model="viewMode"
        align="left"
        no-caps
        inline-label
        active-color="app-accent"
        indicator-color="app-accent"
        class="col q-pa-none"
        aria-label="日志视图"
      >
        <q-tab name="current" icon="subject" label="运行日志" />
        <q-tab name="history" icon="history" label="历史日志" />
      </q-tabs>

      <q-btn
        :disable="!isHistoryView || historyLogs.length === 0"
        :aria-label="dateButtonAriaLabel"
        :title="dateButtonAriaLabel"
        dense
        flat
        no-caps
        class="q-px-xs text-body2 text-weight-medium"
      >
        <q-icon name="calendar_month" size="18px" class="q-mr-xs" />
        <span>{{ dateButtonLabel }}</span>

        <q-menu
          v-if="isHistoryView"
          v-model="historyCalendarOpen"
          anchor="bottom right"
          self="top right"
          :offset="[0, 8]"
          class="no-border"
        >
          <q-card
            class="rounded-borders no-border no-shadow app-surface overflow-hidden"
          >
            <q-card-section class="q-px-md q-pt-sm q-pb-xs">
              <div class="text-subtitle2 text-weight-medium">选择日期</div>
            </q-card-section>

            <q-separator />

            <q-date
              :key="historyCalendarDefaultMonth || 'empty'"
              :model-value="historySelectedDate"
              :default-year-month="historyCalendarDefaultMonth"
              :options="isHistoryDateAvailable"
              :events="isHistoryDateAvailable"
              :dark="$q.dark.isActive"
              first-day-of-week="1"
              mask="YYYY-MM-DD"
              color="app-accent"
              text-color="app-accent-contrast"
              event-color="app-accent"
              minimal
              flat
              no-unset
              class="bg-transparent no-shadow"
              @update:model-value="selectHistoryDate"
            />
          </q-card>
        </q-menu>
      </q-btn>
    </div>

    <q-separator />

    <template v-if="!isHistoryView">
      <div class="app-log-viewport bg-dark">
        <q-scroll-area
          v-if="unifiedLogs.length > 0"
          class="full-height text-white"
        >
          <div class="q-pa-md">
            <ScannerLogList :logs="unifiedLogs" dark />
          </div>
        </q-scroll-area>
        <LogEmptyState v-else message="暂无运行日志" />
      </div>
    </template>

    <ScannerLogHistoryPanel
      v-else
      :log-text="historyLogText"
      :loading="historyLoadingList || historyLoadingLog"
    />
  </q-card>
</template>

<script>
import NotifyMixin from '../mixins/Notification.js'
import ScannerLogList from './ScannerLogList.vue'
import ScannerLogHistoryPanel from './ScannerLogHistoryPanel.vue'
import LogEmptyState from './LogEmptyState.vue'

const formatLocalDate = date => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0')
].join('-')

const collectTaskLogs = tasks => (
  (Array.isArray(tasks) ? tasks : [])
    .reduce((logs, task) => {
      if (Array.isArray(task.logs)) logs.push(...task.logs)
      return logs
    }, [])
)

const buildUnifiedLogTimeline = scan => {
  if (!scan) return []

  const logs = [
    ...(Array.isArray(scan.mainLogs) ? scan.mainLogs : []),
    ...collectTaskLogs(scan.tasks),
    ...collectTaskLogs(scan.failedTasks),
    ...collectTaskLogs(scan.completedTasks),
    ...(Array.isArray(scan.results)
      ? scan.results.map(result => result.log)
      : [])
  ].filter(Boolean)

  return Array.from(
    new Map(logs.map(log => [log.id, log])).values()
  ).sort((left, right) => (
    (Number(left.timestamp) || 0) - (Number(right.timestamp) || 0) ||
    (Number(left.id) || 0) - (Number(right.id) || 0)
  ))
}

export default {
  name: 'CollectionLogPanel',

  mixins: [NotifyMixin],

  components: {
    ScannerLogList,
    ScannerLogHistoryPanel,
    LogEmptyState
  },

  props: {
    currentTask: {
      type: Object,
      default: null
    }
  },

  data () {
    return {
      viewMode: 'current',
      todayDate: formatLocalDate(new Date()),
      historyLogs: [],
      historySelectedFilename: null,
      historyLogText: '',
      historyCalendarOpen: false,
      historyLoadingList: false,
      historyLoadingLog: false,
      historyListRequestId: 0,
      historyLogRequestId: 0
    }
  },

  computed: {
    isHistoryView () {
      return this.viewMode === 'history'
    },

    unifiedLogs () {
      return buildUnifiedLogTimeline(this.currentTask)
    },

    historySelectedLog () {
      return this.historyLogs.find(
        log => log.filename === this.historySelectedFilename
      ) || null
    },

    historySelectedDate () {
      return this.historySelectedLog?.date || null
    },

    availableHistoryLogsByDate () {
      return new Map(
        this.historyLogs
          .filter(log => log.date)
          .map(log => [log.date, log])
      )
    },

    historyCalendarDefaultMonth () {
      const date = this.historySelectedDate || this.historyLogs[0]?.date
      return date ? date.slice(0, 7).replace('-', '/') : undefined
    },

    dateButtonLabel () {
      if (!this.isHistoryView) return this.todayDate
      return this.historySelectedDate || '选择日期'
    },

    dateButtonAriaLabel () {
      return this.isHistoryView
        ? '选择日志日期'
        : `运行日志日期固定为今天 ${this.todayDate}`
    }
  },

  watch: {
    isHistoryView (isHistory) {
      if (isHistory) {
        this.fetchHistoryLogs()
      } else {
        this.historyCalendarOpen = false
      }
    }
  },

  methods: {
    isHistoryDateAvailable (date) {
      return this.availableHistoryLogsByDate.has(
        date.replaceAll('/', '-')
      )
    },

    selectHistoryDate (date) {
      if (!date) return

      const log = this.availableHistoryLogsByDate.get(
        date.replaceAll('/', '-')
      )
      if (!log) return

      this.historyCalendarOpen = false
      if (log.filename !== this.historySelectedFilename) {
        this.loadHistoryLog(log.filename)
      }
    },

    async fetchHistoryLogs () {
      const requestId = ++this.historyListRequestId
      this.historyLoadingList = true

      try {
        const response = await this.$axios.get('/api/scanner/logs')
        if (requestId !== this.historyListRequestId) return

        this.historyLogs = response.data.logs || []
        const selectedStillExists = this.historyLogs.some(
          log => log.filename === this.historySelectedFilename
        )
        const nextFilename = selectedStillExists
          ? this.historySelectedFilename
          : (this.historyLogs[0] ? this.historyLogs[0].filename : null)

        if (nextFilename !== this.historySelectedFilename) {
          this.historySelectedFilename = nextFilename
          this.historyLogText = ''
        }
        if (nextFilename) {
          this.historyLoadingLog = true
          await this.loadHistoryLog(nextFilename, { silent: true })
        }
      } catch (error) {
        if (requestId !== this.historyListRequestId) return
        if (error.response && error.response.status === 401) return
        const message = error.response && error.response.data
          ? error.response.data.error
          : error.message
        this.showErrNotif(message || '加载扫描日志列表失败')
      } finally {
        if (requestId === this.historyListRequestId) {
          this.historyLoadingList = false
        }
      }
    },

    async loadHistoryLog (filename, { silent = false } = {}) {
      if (!filename) {
        this.historySelectedFilename = null
        this.historyLogText = ''
        return
      }

      const requestId = ++this.historyLogRequestId
      if (!silent) {
        this.historySelectedFilename = filename
        this.historyLoadingLog = true
      }

      try {
        const response = await this.$axios.get(
          `/api/scanner/logs/${encodeURIComponent(filename)}`,
          { responseType: 'text' }
        )
        if (
          requestId !== this.historyLogRequestId ||
          filename !== this.historySelectedFilename
        ) {
          return
        }
        this.historyLogText = response.data
      } catch (error) {
        if (requestId !== this.historyLogRequestId) return
        if (error.response && error.response.status === 401) return
        const message = error.response && error.response.data
          ? error.response.data.error
          : error.message
        if (!silent) {
          this.showErrNotif(message || '加载扫描日志失败')
        }
      } finally {
        if (requestId === this.historyLogRequestId) {
          this.historyLoadingLog = false
        }
      }
    }
  }
}
</script>
