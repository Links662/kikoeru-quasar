<template>
  <q-card class="collection-status-card q-mx-md q-mb-md">
    <q-card-section class="q-pb-sm">
      <div class="row no-wrap items-start">
        <q-spinner-gears
          v-if="scan.status === 'running'"
          color="app-accent"
          size="2.25em"
          class="q-mr-md q-mt-xs"
        />
        <q-icon
          v-else-if="scan.status === 'finished'"
          name="done"
          color="positive"
          size="2.25em"
          class="q-mr-md q-mt-xs"
        />
        <q-icon
          v-else-if="scan.status === 'error'"
          name="error"
          color="app-danger"
          size="2.25em"
          class="q-mr-md q-mt-xs"
        />
        <q-icon
          v-else
          name="schedule"
          color="app-accent"
          size="2.25em"
          class="q-mr-md q-mt-xs"
        />

        <div class="col">
          <div class="row no-wrap items-center">
            <div class="col text-subtitle1 text-weight-medium">
              {{ stateTitle }}
            </div>
            <q-btn
              v-if="scan.status === 'running'"
              unelevated
              no-caps
              color="app-danger-fill"
              text-color="app-danger-contrast"
              label="终止"
              :disable="!scan.socketConnected"
              @click="$emit('request-stop')"
            />
          </div>

          <div v-if="scan.status" class="text-caption app-text-secondary q-mt-xs">
            {{ sourceLabel }}
            <span v-if="scan.startedAt">
              · 开始于 {{ formatDateTime(scan.startedAt) }}
            </span>
            <span v-if="scan.status === 'running'">
              · 已运行 {{ elapsedLabel }}
            </span>
            <span v-else-if="scan.finishedAt">
              · 结束于 {{ formatDateTime(scan.finishedAt) }}
            </span>
          </div>
          <div v-else class="text-caption app-text-secondary q-mt-xs">
            尚未执行采集任务，可从上方手动任务开始。
          </div>
        </div>
      </div>
    </q-card-section>

    <q-linear-progress
      v-if="scan.status === 'running'"
      indeterminate
      color="app-accent"
    />
  </q-card>
</template>

<script>
import { COLLECTION_TASKS_BY_KIND } from '../utils/collectionTasks'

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
    currentTaskDefinition () {
      return COLLECTION_TASKS_BY_KIND[this.scan.kind] || null
    },

    stateTitle () {
      const taskName = this.currentTaskDefinition
        ? this.currentTaskDefinition.title
        : '采集任务'
      if (this.scan.status === 'running') return `${taskName}正在运行`
      if (this.scan.status === 'finished') return `${taskName}已完成`
      if (this.scan.status === 'error') return `${taskName}异常结束`
      return '等待任务运行'
    },

    sourceLabel () {
      if (!this.scan.source) return '来源未知'
      if (this.scan.source.type === 'automation') {
        return `定时任务 #${this.scan.source.automationId}`
      }
      return '手动运行'
    },

    elapsedSeconds () {
      if (!this.scan.startedAt) return 0
      const start = new Date(this.scan.startedAt).getTime()
      const end = this.scan.finishedAt
        ? new Date(this.scan.finishedAt).getTime()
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
