<template>
  <q-card class="collection-log-panel">
    <q-tabs
      v-model="viewMode"
      align="left"
      dense
      no-caps
      inline-label
      active-color="app-accent"
      indicator-color="app-accent"
      class="q-px-md"
      aria-label="日志视图"
    >
      <q-tab name="current" icon="subject" label="运行日志" />
      <q-tab name="history" icon="history" label="历史日志" />
    </q-tabs>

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
            <q-badge
              v-for="count in summaryCounts(stage)"
              :key="count.key"
              outline
              :color="count.color"
              :label="`${count.label} ${count.value}`"
            />
          </div>
        </div>
      </q-card-section>

      <q-separator v-if="summaryStages.length > 0" />

      <LogLevelToggle v-model="levelFilter" />

      <q-separator />

      <div class="app-log-viewport bg-dark">
        <q-scroll-area
          v-if="filteredLogs.length > 0"
          class="full-height text-white"
        >
          <div class="q-pa-md">
            <ScannerLogList :logs="filteredLogs" dark />
          </div>
        </q-scroll-area>
        <LogEmptyState v-else :message="emptyMessage" />
      </div>
    </template>

    <ScannerLogHistoryPanel v-else />
  </q-card>
</template>

<script>
import ScannerLogList from './ScannerLogList.vue'
import ScannerLogHistoryPanel from './ScannerLogHistoryPanel.vue'
import LogLevelToggle from './LogLevelToggle.vue'
import LogEmptyState from './LogEmptyState.vue'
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
    LogLevelToggle,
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

    summaryCounts (stage) {
      const successLabel = stage.stage === 'scan' ? '新增' : '成功'
      return [
        {
          key: 'succeeded',
          label: successLabel,
          value: stage.succeeded,
          color: 'positive'
        },
        {
          key: 'skipped',
          label: '跳过',
          value: stage.skipped,
          color: 'grey-7'
        },
        {
          key: 'failed',
          label: '失败',
          value: stage.failed,
          color: 'negative'
        },
        {
          key: 'pending',
          label: '暂停',
          value: stage.pending,
          color: 'warning'
        }
      ].filter(count => count.value > 0)
    }
  }
}
</script>

<style lang="scss" scoped>
.collection-log-panel {
  height: 100%;
}

</style>
