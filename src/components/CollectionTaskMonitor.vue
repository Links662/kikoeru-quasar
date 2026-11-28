<template>
  <q-card class="full-height">
    <q-card-section>
      <div class="row items-center">
        <div class="col text-h6 text-weight-regular">任务监视</div>
        <q-badge color="primary" :label="tasks.length" />
      </div>
    </q-card-section>

    <q-separator />

    <q-card-section>
      <div class="text-subtitle2 text-weight-medium q-mb-sm">正在处理</div>
      <div v-if="tasks.length === 0" class="text-caption app-text-secondary q-pb-sm">
        当前没有正在处理的任务。
      </div>
      <q-list v-else separator class="scroll monitor-list">
        <q-item v-for="task in visibleTasks" :key="task.workId" dense>
          <q-item-section avatar>
            <q-spinner-hourglass color="app-accent" size="18px" />
          </q-item-section>
          <q-item-section>
            <q-item-label>{{ workLabel(task.workId) }}</q-item-label>
            <q-item-label caption class="ellipsis">
              {{ lastMessage(task.logs) }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card-section>

    <q-separator />

    <q-card-section>
      <div class="row items-center q-mb-sm">
        <div class="col text-subtitle2 text-weight-medium">异常</div>
        <q-badge
          :color="exceptionItems.length > 0 ? 'app-danger-fill' : 'grey-6'"
          :text-color="exceptionItems.length > 0 ? 'app-danger-contrast' : 'white'"
          :label="exceptionItems.length"
        />
      </div>
      <div v-if="exceptionItems.length === 0" class="text-caption app-text-secondary">
        本次运行没有需要处理的异常。
      </div>
      <q-list v-else separator class="scroll monitor-list">
        <q-item
          v-for="item in visibleExceptions"
          :key="`${item.result}-${item.workId}`"
          dense
        >
          <q-item-section avatar>
            <q-icon name="error_outline" color="app-danger" size="18px" />
          </q-item-section>
          <q-item-section>
            <q-item-label>{{ workLabel(item.workId) }}</q-item-label>
            <q-item-label caption class="ellipsis">
              {{ lastMessage(item.logs) }}
            </q-item-label>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card-section>
  </q-card>
</template>

<script>
import {
  buildExceptionItems,
  getLastLogMessage
} from '../utils/collectionTaskLogs'
import { formatRJLabel } from '../utils/rjCode'

export default {
  name: 'CollectionTaskMonitor',

  props: {
    tasks: {
      type: Array,
      default: () => []
    },
    failedTasks: {
      type: Array,
      default: () => []
    },
    results: {
      type: Array,
      default: () => []
    }
  },

  computed: {
    exceptionItems () {
      return buildExceptionItems({
        failedTasks: this.failedTasks,
        results: this.results
      })
    },

    visibleTasks () {
      return this.tasks.slice(0, 6)
    },

    visibleExceptions () {
      return this.exceptionItems.slice(0, 6)
    }
  },

  methods: {
    workLabel (workId) {
      return workId ? formatRJLabel(workId) : ''
    },

    lastMessage (logs) {
      return getLastLogMessage(logs)
    }
  }
}
</script>

<style lang="scss" scoped>
.monitor-list {
  max-height: 220px;
}
</style>
