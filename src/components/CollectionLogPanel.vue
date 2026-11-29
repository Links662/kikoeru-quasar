<template>
  <q-card class="collection-log-panel">
    <q-card-section class="q-px-md q-py-sm">
      <div class="row items-center">
        <div class="col text-h6 text-weight-regular">运行日志</div>
      </div>
    </q-card-section>

    <q-separator />

    <q-card-section
      v-if="summaryStages.length > 0"
      class="summary-stages q-px-md q-py-sm"
    >
      <div
        v-for="stage in summaryStages"
        :key="stage.stage"
        class="summary-stage-row"
      >
        <span class="text-caption text-weight-medium">
          {{ stageLabel(stage.stage) }}
        </span>
        <div class="summary-stage-counts">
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

    <q-card-section class="q-px-md q-py-sm">
      <q-btn-toggle
        v-model="logMode"
        :options="logModeOptions"
        dense
        unelevated
        spread
        no-caps
        no-wrap
        toggle-color="primary"
        class="full-width rounded-borders app-theme-control"
      />
    </q-card-section>

    <q-separator />

    <q-scroll-area class="log-scroll bg-dark text-white q-pa-md">
      <template v-if="logMode === 'global'">
        <ScannerLogList v-if="globalLogs.length > 0" :logs="globalLogs" dark />
        <div v-else class="log-empty">
          <q-icon name="subject" size="2em" class="q-mb-sm" />
          <div>暂无全局日志</div>
        </div>
      </template>

      <template v-else>
        <q-list v-if="workGroups.length > 0" class="work-log-list">
          <q-expansion-item
            v-for="group in workGroups"
            :key="group.workId"
            class="work-log-group"
            header-class="work-log-group__header text-white"
            expand-icon-class="text-grey-4"
          >
            <template v-slot:header>
              <q-item-section avatar class="compact-icon q-pr-md">
                <q-icon
                  :name="statusIcon(group.status)"
                  :color="statusColor(group.status)"
                  size="18px"
                />
              </q-item-section>
              <q-item-section>
                <q-item-label>{{ workLabel(group.workId) }}</q-item-label>
                <q-item-label caption class="text-grey-4">
                  {{ group.logs.length }} 条日志
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-badge
                  :color="statusColor(group.status)"
                  :text-color="statusTextColor(group.status)"
                  :label="statusLabel(group.status)"
                />
              </q-item-section>
            </template>

            <div class="work-log-group__body q-px-md q-pt-md q-pb-md">
              <ScannerLogList
                v-if="group.logs.length > 0"
                :logs="group.logs"
                dark
              />
              <div v-else class="text-caption text-grey-4">
                该作品暂无日志。
              </div>
            </div>
          </q-expansion-item>
        </q-list>
        <div v-else class="log-empty">
          <q-icon name="subject" size="2em" class="q-mb-sm" />
          <div>暂无作品日志</div>
        </div>
      </template>
    </q-scroll-area>
  </q-card>
</template>

<script>
import ScannerLogList from './ScannerLogList.vue'
import {
  buildGlobalLogTimeline,
  buildWorkLogGroups,
  // getLastLogMessage
} from '../utils/collectionTaskLogs'
import { SUMMARY_STAGE_LABELS } from '../utils/collectionTaskSummary'
import { COLLECTION_TASK_STATUS } from '../utils/collectionTaskModel'
import { formatRJLabel } from '../utils/rjCode'

const WORK_STATUS_LABELS = Object.freeze({
  processing: '正在处理',
  failed: '失败',
  blocked: '已阻塞',
  delisted: '已下架',
  completed: '已完成',
  added: '新增成功',
  repaired: '修复成功',
  upgraded: '升级成功',
  updated: '更新成功',
  skipped: '已跳过',
  pending: '待处理'
})

export default {
  name: 'CollectionLogPanel',

  components: {
    ScannerLogList
  },

  props: {
    currentTask: {
      type: Object,
      default: null
    },
    state: {
      type: String,
      default: null
    }
  },

  data () {
    return {
      logMode: 'global',
      logModeOptions: [
        { label: '全局日志', value: 'global' },
        { label: '作品日志', value: 'works' }
      ]
    }
  },

  computed: {
    taskStatus () {
      return COLLECTION_TASK_STATUS
    },

    isActive () {
      return (
        this.state === COLLECTION_TASK_STATUS.running ||
        this.state === COLLECTION_TASK_STATUS.stopping
      )
    },

    globalLogs () {
      return buildGlobalLogTimeline(this.currentTask)
    },

    workGroups () {
      return buildWorkLogGroups(this.currentTask)
    },

    summaryStages () {
      return this.currentTask?.summary?.stages || []
    },

    // latestMessage () {
    //   if (this.logMode === 'works') {
    //     return this.workGroups.length > 0
    //       ? `共 ${this.workGroups.length} 个作品，点击展开查看日志。`
    //       : '暂无作品日志'
    //   }

    //   return getLastLogMessage(
    //     this.globalLogs,
    //     '暂无全局日志，任务启动后会在这里显示整体执行过程。'
    //   )
    // }
  },

  methods: {
    stageLabel (stage) {
      return SUMMARY_STAGE_LABELS[stage] || stage
    },

    workLabel (workId) {
      return formatRJLabel(workId)
    },

    statusLabel (status) {
      return WORK_STATUS_LABELS[status] || status
    },

    statusColor (status) {
      if (status === 'processing') return 'app-accent'
      if (status === 'failed') return 'negative'
      if (status === 'blocked' || status === 'delisted') return 'warning'
      if (
        status === 'added' ||
        status === 'completed' ||
        status === 'repaired' ||
        status === 'upgraded' ||
        status === 'updated'
      ) {
        return 'positive'
      }
      return 'grey-7'
    },

    statusTextColor (status) {
      if (status === 'processing') return 'app-accent-contrast'
      if (status === 'blocked' || status === 'delisted') return 'black'
      return 'white'
    },

    statusIcon (status) {
      if (status === 'processing') return 'hourglass_empty'
      if (status === 'failed') return 'error'
      if (status === 'blocked' || status === 'delisted') return 'warning_amber'
      if (
        status === 'added' ||
        status === 'completed' ||
        status === 'repaired' ||
        status === 'upgraded' ||
        status === 'updated'
      ) {
        return 'check_circle_outline'
      }
      return 'remove_circle_outline'
    }
  }
}
</script>

<style lang="scss" scoped>
.collection-log-panel {
  height: 100%;
}

.log-header {
  padding-top: 0.75rem;
  padding-bottom: 0.75rem;
}

.summary-stages {
  background: rgba(127, 127, 127, 0.05);
}

.summary-stage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 0;
}

.summary-stage-counts {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}

.log-scroll {
  height: 288px;
}

.work-log-group {
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}

.compact-icon {
  min-width: 24px !important;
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
