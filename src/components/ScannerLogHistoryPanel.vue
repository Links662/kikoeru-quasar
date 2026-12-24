<template>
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
</template>

<script>
import LogEmptyState from './LogEmptyState.vue'

export default {
  name: 'ScannerLogHistoryPanel',

  components: {
    LogEmptyState
  },

  props: {
    logText: {
      type: String,
      default: ''
    },
    loading: {
      type: Boolean,
      default: false
    }
  },

  computed: {
    visibleLines () {
      return this.logText
        .split(/\r?\n/)
        .filter(line => line.length > 0)
    },

    emptyMessage () {
      if (this.loading) return '正在加载日志'
      if (!this.logText) return '暂无历史日志'
      return '日志文件暂无内容'
    }
  },

  methods: {
    lineClass (line) {
      if (line.includes('[ERROR]')) return 'text-red-4'
      if (line.includes('[WARN]')) return 'text-amber-5'
      if (line.includes('[SUCCESS]')) return 'text-green-4'
      return ''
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
