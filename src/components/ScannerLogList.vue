<template>
  <div class="column q-py-none">
    <div
      v-for="log in logs"
      :key="log.id"
      class="scanner-log-row row no-wrap items-start q-py-none"
    >
      <div class="log-time text-caption text-mono">
        {{ formatTime(log) }}
      </div>
      <div
        class="col row no-wrap items-start"
        :class="indentClass(log)"
      >
        <div class="q-pr-sm">
          <q-icon
            :name="iconName(log)"
            :class="iconClass(log)"
            size="16px"
          />
        </div>
        <div class="col log-message" :class="messageClass(log)">
          <span>{{ log.message }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
const SECTION_TYPES = new Set(['section', 'summary'])

export default {
  name: 'ScannerLogList',

  props: {
    logs: {
      type: Array,
      default: () => []
    },
    dark: {
      type: Boolean,
      default: false
    }
  },

  methods: {
    formatTime (log) {
      if (!log.timestamp) return '--:--:--'
      const date = new Date(log.timestamp)
      if (Number.isNaN(date.getTime())) return '--:--:--'
      return date.toLocaleTimeString('zh-CN', { hour12: false })
    },

    indentClass (log) {
      return SECTION_TYPES.has(log.type) ? 'q-pl-none' : 'q-pl-sm'
    },

    iconName (log) {
      if (log.level === 'error') return 'error_outline'
      if (log.level === 'warn') return 'warning_amber'
      if (log.level === 'success') return 'check_circle_outline'

      return {
        section: 'segment',
        summary: 'flag',
        entry: 'chevron_right'
      }[log.type] || 'circle'
    },

    iconClass (log) {
      if (log.level === 'error') {
        return this.dark ? 'text-app-on-dark-danger' : 'text-app-danger'
      }
      if (log.level === 'warn') return 'text-warning'
      if (log.level === 'success') return 'text-positive'
      if (SECTION_TYPES.has(log.type)) {
        return this.dark ? 'text-white' : ''
      }
      return this.dark ? 'text-grey-4' : 'app-text-secondary'
    },

    messageClass (log) {
      const classes = []

      if (SECTION_TYPES.has(log.type)) {
        classes.push('text-subtitle2', 'text-weight-bold')
      } else {
        classes.push('text-body2')
      }

      if (log.level === 'error') {
        classes.push(this.dark ? 'text-app-on-dark-danger' : 'text-app-danger')
      } else if (log.level === 'warn') {
        classes.push('text-warning')
      } else if (log.level === 'success') {
        classes.push('text-positive')
      } else if (SECTION_TYPES.has(log.type) && this.dark) {
        classes.push('text-white')
      }

      return classes
    }
  }
}
</script>

<style lang="scss" scoped>
.scanner-log-row {
  min-height: 24px;
}

.log-time {
  flex: 0 0 5.25rem;
  padding-top: 1px;
  opacity: 0.7;
  white-space: nowrap;
}

.log-message {
  overflow-wrap: anywhere;
  line-height: 1.5;
}

</style>
