<template>
  <q-card class="full-height">
    <q-card-section class="q-px-md q-py-sm">
      <div class="row items-center">
        <div class="col text-h6 text-weight-regular">任务队列</div>
      </div>
    </q-card-section>

    <q-separator />

    <q-card-section class="q-px-md q-py-sm">
      <div
        v-if="!activeTask && waitingTasks.length === 0"
        class="text-caption app-text-secondary q-py-sm"
      >
        当前没有正在运行或排队中的任务。
      </div>

      <template v-else>
        <template v-if="activeTask">
          <div class="text-subtitle2 text-weight-medium q-mb-sm">当前运行</div>
          <q-item
            class="current-task-row rounded-borders q-px-sm q-py-sm items-center"
          >
            <q-item-section avatar class="compact-icon q-pr-md self-center">
              <q-spinner-hourglass color="app-accent" size="18px" />
            </q-item-section>
            <q-item-section>
              <q-item-label class="ellipsis">
                {{ taskLabel(activeTask) }}
              </q-item-label>
              <q-item-label caption class="ellipsis">
                {{ taskMeta(activeTask) }}
              </q-item-label>
            </q-item-section>
            <q-item-section side class="self-center">
              <div class="row no-wrap items-center q-gutter-x-sm">
                <q-badge
                  class="task-status-badge"
                  color="app-accent"
                  text-color="app-accent-contrast"
                  :label="statusLabel(activeTask.status)"
                />
                <q-btn
                  v-if="canStop"
                  round
                  flat
                  dense
                  color="app-danger"
                  icon="stop_circle"
                  :aria-label="stopActionLabel"
                  :disable="!socketConnected"
                  @click="$emit('request-stop')"
                >
                  <q-tooltip>{{ stopActionLabel }}</q-tooltip>
                </q-btn>
              </div>
            </q-item-section>
          </q-item>
        </template>

        <template v-if="waitingTasks.length > 0">
          <div
            class="text-subtitle2 text-weight-medium q-mb-sm"
            :class="{ 'q-mt-md': activeTask }"
          >
            等待执行
          </div>
          <q-list class="q-py-none q-gutter-y-sm">
            <q-item
              v-for="(task, index) in waitingTasks"
              :key="task.id"
              class="waiting-task-row rounded-borders q-px-sm q-py-sm items-center"
            >
              <q-item-section avatar class="compact-icon q-pr-md self-center">
                <q-badge color="grey-6" :label="index + 1" rounded />
              </q-item-section>
              <q-item-section>
                <q-item-label class="ellipsis">
                  {{ taskLabel(task) }}
                </q-item-label>
                <q-item-label caption class="ellipsis">
                  {{ taskMeta(task) }}
                </q-item-label>
              </q-item-section>
              <q-item-section side class="self-center">
                <q-badge
                  class="task-status-badge"
                  outline
                  color="grey-7"
                  :label="statusLabel(task.status)"
                />
              </q-item-section>
            </q-item>
          </q-list>
        </template>
      </template>
    </q-card-section>

    <q-separator />

    <q-card-section class="q-px-md q-py-md">
      <div class="text-subtitle2 text-weight-medium q-mb-sm">后续任务</div>
      <div
        v-if="upcomingAutomations.length === 0"
        class="text-caption app-text-secondary q-py-sm"
      >
        暂无后续定时任务。
      </div>
      <q-list v-else class="q-py-none q-gutter-y-sm">
        <q-item
          v-for="automation in upcomingAutomations"
          :key="automation.id"
          class="upcoming-task-row rounded-borders q-px-sm q-py-sm items-center"
        >
          <q-item-section avatar class="compact-icon q-pr-md self-center">
            <q-icon
              :name="automationIcon(automation.type)"
              color="app-accent"
              size="18px"
            />
          </q-item-section>
          <q-item-section>
            <q-item-label class="ellipsis">
              {{ actionLabel(automation.type) }}
            </q-item-label>
            <q-item-label caption>
              定时任务 #{{ automation.id }}
            </q-item-label>
          </q-item-section>
          <q-item-section side class="self-center">
            <q-badge
              class="upcoming-time-badge"
              color="app-accent"
              text-color="app-accent-contrast"
              :label="scheduleLabel(automation.nextRunAt)"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card-section>
  </q-card>
</template>

<script>
import { COLLECTION_TASKS_BY_KIND } from '../utils/collectionTasks'
import {
  COLLECTION_TASK_SOURCE,
  COLLECTION_TASK_STATUS
} from '../utils/collectionTaskModel'

const STATUS_LABELS = Object.freeze({
  queued: '排队中',
  running: '运行中',
  stopping: '终止中'
})

export default {
  name: 'CollectionTaskQueue',

  props: {
    currentTask: {
      type: Object,
      default: null
    },
    queue: {
      type: Array,
      default: () => []
    },
    upcomingAutomations: {
      type: Array,
      default: () => []
    },
    socketConnected: {
      type: Boolean,
      default: false
    }
  },

  emits: ['request-stop'],

  computed: {
    activeTask () {
      return this.currentTask && this.isActive(this.currentTask)
        ? this.currentTask
        : null
    },

    waitingTasks () {
      return this.queue
    },

    canStop () {
      return Boolean(
        this.activeTask &&
        this.activeTask.status === COLLECTION_TASK_STATUS.running
      )
    },

    stopActionLabel () {
      return this.socketConnected
        ? '终止当前任务'
        : 'Socket 未连接，暂时无法终止任务'
    }
  },

  methods: {
    isActive (task) {
      return (
        task.status === COLLECTION_TASK_STATUS.running ||
        task.status === COLLECTION_TASK_STATUS.stopping
      )
    },

    statusLabel (status) {
      return STATUS_LABELS[status] || status
    },

    taskLabel (task) {
      const definition = COLLECTION_TASKS_BY_KIND[task.kind]
      return definition ? definition.title : task.kind
    },

    sourceLabel (task) {
      if (
        task.source &&
        task.source.type === COLLECTION_TASK_SOURCE.automation
      ) {
        return `定时任务 #${task.source.automationId}`
      }
      return '手动任务'
    },

    taskTimeLabel (task) {
      const value = task.status === COLLECTION_TASK_STATUS.queued
        ? task.queuedAt
        : task.startedAt
      if (!value) return ''
      return new Date(value).toLocaleTimeString('zh-CN', { hour12: false })
    },

    taskMeta (task) {
      const time = this.taskTimeLabel(task)
      return time ? `${this.sourceLabel(task)} · ${time}` : this.sourceLabel(task)
    },

    actionLabel (type) {
      const definition = COLLECTION_TASKS_BY_KIND[type]
      return definition ? definition.title : type
    },

    automationIcon (type) {
      const definition = COLLECTION_TASKS_BY_KIND[type]
      return definition ? definition.icon : 'schedule'
    },

    scheduleLabel (value) {
      if (!value) return '—'
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return '—'
      const day = date.toLocaleDateString('zh-CN', {
        month: '2-digit',
        day: '2-digit'
      })
      const time = date.toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      })
      return `${day} ${time}`
    }
  }
}
</script>

<style lang="scss" scoped>
.compact-icon {
  min-width: 24px !important;
}

.current-task-row {
  border-left: 3px solid var(--app-accent);
  background: color-mix(in srgb, var(--app-accent) 10%, transparent);
}

.waiting-task-row,
.upcoming-task-row {
  background: rgba(127, 127, 127, 0.07);
}

.task-status-badge {
  min-width: 60px;
  justify-content: center;
}

.upcoming-time-badge {
  min-width: 86px;
  justify-content: center;
  white-space: nowrap;
}
</style>
