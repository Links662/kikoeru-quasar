<template>
  <q-card class="collection-log-panel">
    <q-card-section class="q-px-md q-py-sm">
      <div class="row items-center">
        <div class="col text-h6 text-weight-regular">
          {{ isHistoryView ? '历史日志' : '运行日志' }}
        </div>
        <q-btn
          flat
          dense
          no-caps
          :icon="isHistoryView ? 'subject' : 'history'"
          :label="isHistoryView ? '当前日志' : '历史日志'"
          color="primary"
          @click="toggleView"
        />
      </div>
    </q-card-section>

    <q-separator />

    <template v-if="!isHistoryView">
      <q-card-section
        v-if="summaryStages.length > 0"
        class="q-px-md q-py-sm"
      >
        <div
          v-for="stage in summaryStages"
          :key="stage.stage"
          class="row items-center justify-between q-py-xs"
        >
          <span class="text-caption text-weight-medium">
            {{ stageLabel(stage.stage) }}
          </span>
          <div class="row items-center justify-end q-gutter-xs">
            <q-badge outline color="positive" :label="`成功 ${stage.succeeded}`" />
            <q-badge outline color="grey-7" :label="`跳过 ${stage.skipped}`" />
            <q-badge
              outline
              :color="stage.failed ? 'negative' : 'grey-7'"
              :label="`失败 ${stage.failed}`"
            />
            <q-badge
              outline
              :color="stage.pending ? 'warning' : 'grey-7'"
              :label="`暂停 ${stage.pending}`"
            />
          </div>
        </div>
      </q-card-section>

      <q-separator v-if="summaryStages.length > 0" />

      <LogLevelToggle v-model="levelFilter" />

      <q-separator />

      <q-scroll-area class="log-scroll bg-dark text-white q-pa-md">
        <ScannerLogList
          v-if="filteredLogs.length > 0"
          :logs="filteredLogs"
          dark
        />
        <div v-else class="log-empty">
          <q-icon name="subject" size="2em" class="q-mb-sm" />
          <div>{{ emptyMessage }}</div>
        </div>
      </q-scroll-area>
    </template>

    <ScannerLogHistoryPanel v-else />
  </q-card>
</template>

<script>
import ScannerLogList from './ScannerLogList.vue'
import ScannerLogHistoryPanel from './ScannerLogHistoryPanel.vue'
import LogLevelToggle from './LogLevelToggle.vue'
import { COLLECTION_STAGE_LABELS } from '../utils/collectionTasks'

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

  components: {
    ScannerLogList,
    ScannerLogHistoryPanel,
    LogLevelToggle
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
      levelFilter: 'all'
    }
  },

  computed: {
    isHistoryView () {
      return this.viewMode === 'history'
    },

    unifiedLogs () {
      return buildUnifiedLogTimeline(this.currentTask)
    },

    filteredLogs () {
      return this.unifiedLogs.filter(log => (
        this.levelFilter === 'all' ||
        log.level === this.levelFilter
      ))
    },

    summaryStages () {
      return this.currentTask?.summary?.stages || []
    },

    emptyMessage () {
      return this.unifiedLogs.length > 0
        ? '没有符合筛选条件的日志'
        : '暂无运行日志'
    }
  },

  methods: {
    stageLabel (stage) {
      return COLLECTION_STAGE_LABELS[stage] || stage
    },

    toggleView () {
      this.viewMode = this.isHistoryView ? 'current' : 'history'
    }
  }
}
</script>

<style lang="scss" scoped>
.collection-log-panel {
  height: 100%;
}

.log-scroll {
  height: 288px;
}

.log-empty {
  display: flex;
  min-height: 240px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.65);
  text-align: center;
}
</style>
