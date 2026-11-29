<template>
  <q-card class="collection-status-card">
    <q-item>
      <q-item-section avatar>
        <q-spinner-gears
          v-if="isActive"
          color="app-accent"
          size="2.25em"
        />
        <q-icon
          v-else-if="taskStatus === scannerStatus.finished"
          name="done"
          color="positive"
          size="2.25em"
        />
        <q-icon
          v-else-if="taskStatus === scannerStatus.error"
          name="error"
          color="app-danger"
          size="2.25em"
        />
        <q-icon
          v-else-if="taskStatus === scannerStatus.terminated"
          name="stop_circle"
          color="app-danger"
          size="2.25em"
        />
        <q-icon
          v-else
          name="schedule"
          color="app-accent"
          size="2.25em"
        />
      </q-item-section>

      <q-item-section>
        <div class="row no-wrap items-center collection-status-heading">
          <div class="col text-subtitle1 text-weight-medium">
            {{ stateTitle }}
          </div>
        </div>

        <div v-if="task" class="text-caption app-text-secondary q-mt-xs">
          {{ sourceLabel }}
          <span v-if="task.startedAt">
            · 开始于 {{ formatDateTime(task.startedAt) }}
          </span>
          <span v-if="isActive">
            · 已运行 {{ elapsedLabel }}
          </span>
          <span v-else-if="task.finishedAt">
            · 结束于 {{ formatDateTime(task.finishedAt) }}
          </span>
        </div>
        <div
          v-if="queuedTaskLabel"
          class="text-caption app-text-secondary q-mt-xs"
        >
          <q-icon name="low_priority" size="16px" class="q-mr-xs" />
          排队 {{ scan.queue.length }} 项：{{ queuedTaskLabel }}
        </div>
        <div
          v-if="!task"
          class="text-caption app-text-secondary q-mt-xs"
        >
          尚未执行采集任务，可从上方手动任务开始。
        </div>
      </q-item-section>

      <q-item-section side class="self-center">
        <q-btn
          outline
          dense
          no-caps
          color="app-danger"
          icon="stop_circle"
          label="终止"
          aria-label="终止当前任务"
          :disable="!canStop || !scan.socketConnected"
          @click="$emit('request-stop')"
        />
      </q-item-section>
    </q-item>

    <q-linear-progress
      v-if="isActive"
      indeterminate
      color="app-accent"
    />
  </q-card>
</template>

<script>
import { COLLECTION_TASKS_BY_KIND } from '../utils/collectionTasks'
import {
  COLLECTION_TASK_SOURCE,
  COLLECTION_TASK_STATUS
} from '../utils/collectionTaskModel'

export default {
  name: 'CollectionTaskSummary',

  props: {
    scan: {
      type: Object,
      required: true
    }
  },

  emits: ['request-stop'],

  computed: {
    scannerStatus () {
      return COLLECTION_TASK_STATUS
    },

    task () {
      return this.scan.currentTask
    },

    taskStatus () {
      return this.task ? this.task.status : null
    },

    isActive () {
      return Boolean(
        this.task &&
        (
          this.task.status === COLLECTION_TASK_STATUS.running ||
          this.task.status === COLLECTION_TASK_STATUS.stopping
        )
      )
    },

    canStop () {
      return this.taskStatus === COLLECTION_TASK_STATUS.running
    },

    currentTaskDefinition () {
      return COLLECTION_TASKS_BY_KIND[this.task?.kind] || null
    },

    stateTitle () {
      const taskName = this.currentTaskDefinition
        ? this.currentTaskDefinition.title
        : '采集任务'
      if (!this.task) return '等待任务运行'
      if (this.task.status === COLLECTION_TASK_STATUS.running) return `${taskName}正在运行`
      if (this.task.status === COLLECTION_TASK_STATUS.stopping) return `${taskName}正在终止`
      if (this.task.status === COLLECTION_TASK_STATUS.finished) return `${taskName}已完成`
      if (this.task.status === COLLECTION_TASK_STATUS.error) return `${taskName}异常结束`
      if (this.task.status === COLLECTION_TASK_STATUS.terminated) return `${taskName}已终止`
      return '等待任务运行'
    },

    sourceLabel () {
      if (!this.task?.source) return '来源未知'
      if (this.task.source.type === COLLECTION_TASK_SOURCE.automation) {
        return `定时任务 #${this.task.source.automationId}`
      }
      return '手动运行'
    },

    queuedTaskLabel () {
      const queue = Array.isArray(this.scan.queue) ? this.scan.queue : []
      return queue.map(item => {
        const task = COLLECTION_TASKS_BY_KIND[item.kind]
        const title = task ? task.title : item.kind
        if (item.source && item.source.type === COLLECTION_TASK_SOURCE.automation) {
          return `${title}（定时 #${item.source.automationId}）`
        }
        return title
      }).join('、')
    },

    elapsedSeconds () {
      if (!this.task?.startedAt) return 0
      const start = new Date(this.task.startedAt).getTime()
      const end = this.task.finishedAt
        ? new Date(this.task.finishedAt).getTime()
        : this.scan.now
      return Math.max(0, Math.floor((end - start) / 1000))
    },

    elapsedLabel () {
      const hours = Math.floor(this.elapsedSeconds / 3600)
      const minutes = Math.floor((this.elapsedSeconds % 3600) / 60)
      const seconds = this.elapsedSeconds % 60
      return [hours, minutes, seconds]
        .map(value => String(value).padStart(2, '0'))
        .join(':')
    }
  },

  methods: {
    formatDateTime (value) {
      if (!value) return '—'
      return new Date(value).toLocaleString('zh-CN', { hour12: false })
    }
  }
}
</script>

<style lang="scss" scoped>
.collection-status-card {
  position: sticky;
  top: 8px;
  z-index: 5;
}
</style>
