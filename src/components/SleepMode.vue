<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <q-card class="sleep-mode-card">
      <q-card-section class="row items-center no-wrap q-px-md q-pt-md q-pb-none">
        <div class="col">
          <div class="text-h6">播放定时</div>
        </div>
        <q-btn
          flat
          round
          dense
          icon="close"
          aria-label="关闭播放定时设置"
          @click="closeDialog"
        />
      </q-card-section>

      <q-card-section class="q-px-md q-pt-sm q-pb-none">
        <div
          v-if="sleepMode"
          class="sleep-mode-status row items-center q-py-sm q-px-md rounded-borders q-mb-sm"
        >
          <q-icon name="schedule" size="20px" class="q-mr-sm" />
          <div class="col">
            <div class="text-weight-medium">已开启 · {{ sleepTime }}</div>
            <div class="text-caption">
              <template v-if="activeTimeInfo">
                {{ activeTimeInfo.dayLabel }}，约 {{ activeTimeInfo.delayLabel }}后
              </template>
              <template v-else>定时已开启</template>
            </div>
          </div>
          <q-btn
            flat
            round
            dense
            color="app-accent"
            icon="close"
            aria-label="关闭定时"
            @click="clearSleepTimer"
          />
        </div>

        <div class="text-app-accent q-mb-sm">
          <div class="text-subtitle1 text-weight-medium">
            <template v-if="timerMode === 'custom' && customTimeInfo">
              {{ customTimeInfo.dayLabel }} {{ customTime }} 自动暂停
            </template>
            <template v-else-if="timerMode === 'custom'">
              请选择结束时间
            </template>
            <template v-else-if="selectedQuickDuration.minutes === 0">
              请选择有效时长
            </template>
            <template v-else>
              {{ selectedQuickDuration.minutes }} 分钟后自动暂停
            </template>
          </div>
          <div class="q-mt-none text-caption app-text-secondary">
            <template v-if="timerMode === 'custom' && customTimeInfo">
              约 {{ customTimeInfo.delayLabel }}后
            </template>
            <template v-else-if="timerMode === 'custom'">
              选择时间后即可开始计时
            </template>
            <template v-else-if="selectedQuickDuration.minutes === 0">
              0 分钟无法开始计时
            </template>
            <template v-else>
              开始计时后生效
            </template>
          </div>
        </div>

        <q-btn-toggle
          v-model="timerMode"
          :options="timerModeOptions"
          dense
          unelevated
          spread
          no-caps
          no-wrap
          toggle-color="primary"
          class="full-width rounded-borders app-theme-control q-mb-md"
        />

        <div
          v-if="timerMode === 'duration'"
          class="sleep-mode-panel q-pa-md rounded-borders"
        >
          <div class="text-caption text-weight-medium app-text-secondary">
            快捷时长（分钟）
          </div>
          <q-slider
            :model-value="quickDurationIndex"
            :min="0"
            :max="quickDurations.length - 1"
            :step="1"
            snap
            dense
            :marker-labels="(index) => String(quickDurations[index]?.minutes ?? '')"
            marker-labels-class="app-text-secondary"
            color="app-accent"
            track-size="28px"
            thumb-size="0px"
            aria-label="快捷暂停时长"
            :aria-valuetext="selectedQuickDuration.label"
            @update:model-value="selectQuickDuration"
          />
        </div>

        <div v-else class="sleep-mode-panel q-pa-md rounded-borders">
          <div class="text-caption text-weight-medium app-text-secondary q-mb-sm">
            指定结束时间
          </div>
          <q-input
            v-model="customTime"
            type="time"
            outlined
            clearable
            step="60"
            color="app-accent"
            class="full-width"
            aria-label="选择自动暂停播放的结束时间"
          />
        </div>
      </q-card-section>

      <q-card-actions align="right" class="q-px-md q-pt-sm q-pb-sm">
        <q-btn
          flat
          no-caps
          color="app-accent"
          :label="sleepMode ? '更新定时' : '开始计时'"
          :disable="!canStartTimer"
          @click="startTimer"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script>
import { mapState, mapMutations } from 'vuex'
import { NOTIFICATION_TIMEOUTS } from '../utils/notificationTimeouts'

export default {
  name: 'SleepMode',

  // v-model: showTimer from MainLayout
  props: ['modelValue'],

  data () {
    return {
      now: Date.now(),
      customTime: '',
      timerMode: 'duration',
      timerModeOptions: [
        { label: '快捷设置', value: 'duration' },
        { label: '指定时间', value: 'custom' }
      ],
      quickDurationIndex: 1,
      quickDurations: [
        { minutes: 0, label: '0 分钟' },
        { minutes: 15, label: '15 分钟' },
        { minutes: 30, label: '30 分钟' },
        { minutes: 45, label: '45 分钟' },
        { minutes: 60, label: '60 分钟' },
      ]
    }
  },

  computed: {
    ...mapState('AudioPlayer', [
      'sleepTime',
      'sleepDeadline',
      'sleepMode'
    ]),

    selectedQuickDuration () {
      return this.quickDurations[this.quickDurationIndex] || this.quickDurations[1]
    },

    activeTimeInfo () {
      return this.getTimeInfo(this.sleepDeadline)
    },

    customTimeInfo () {
      return this.getTimeInfo(this.customDeadline(this.now))
    },

    canStartTimer () {
      return this.timerMode === 'custom'
        ? Boolean(this.customTimeInfo)
        : this.selectedQuickDuration.minutes > 0
    }
  },

  mounted () {
    try {
      const storage = this.$q.sessionStorage
      storage.remove('sleepMode')
      storage.remove('sleepTime')
      const deadline = storage.getItem('sleepDeadline')
      if (!Number.isSafeInteger(deadline) || deadline <= Date.now() || Number.isNaN(new Date(deadline).getTime())) {
        storage.remove('sleepDeadline')
      } else if (!this.sleepMode) {
        this.SET_SLEEP_TIMER({ time: this.formatTime(new Date(deadline)), deadline })
      }
    } catch {
      // Session Storage 不可用时，定时器仍保留在内存状态中。
    }
  },

  watch: {
    modelValue: {
      immediate: true,
      handler (visible, previous, onCleanup) {
        if (!visible) return

        this.customTime = ''
        this.timerMode = 'duration'
        this.now = Date.now()
        const timer = setInterval(() => { this.now = Date.now() }, 1000)
        onCleanup(() => clearInterval(timer))
      }
    }
  },

  methods: {
    ...mapMutations('AudioPlayer', [
      'SET_SLEEP_TIMER',
      'CLEAR_SLEEP_MODE'
    ]),

    formatTime (date) {
      const hours = date.getHours().toString().padStart(2, '0')
      const minutes = date.getMinutes().toString().padStart(2, '0')
      return `${hours}:${minutes}`
    },

    customDeadline (now) {
      const matched = /^(\d{1,2}):(\d{1,2})$/.exec(this.customTime)
      if (matched === null) return null

      const hours = Number(matched[1])
      const minutes = Number(matched[2])
      if (hours > 23 || minutes > 59) return null

      const target = new Date(now)
      target.setHours(hours, minutes, 0, 0)
      if (target.getTime() <= now) {
        target.setDate(target.getDate() + 1)
      }
      return target.getTime()
    },

    getTimeInfo (deadline) {
      if (!Number.isFinite(deadline) || deadline <= this.now) return null

      const isTomorrow = new Date(deadline).toDateString() !== new Date(this.now).toDateString()
      const delayMinutes = Math.ceil((deadline - this.now) / 60000)
      const delayHours = Math.floor(delayMinutes / 60)
      const remainingMinutes = delayMinutes % 60
      let delayLabel = `${delayMinutes} 分钟`

      if (delayHours > 0) {
        delayLabel = remainingMinutes > 0
          ? `${delayHours} 小时 ${remainingMinutes} 分钟`
          : `${delayHours} 小时`
      }

      return {
        dayLabel: isTomorrow ? '明天' : '今天',
        delayLabel
      }
    },

    selectQuickDuration (index) {
      this.quickDurationIndex = Number(index)
    },

    startTimer () {
      if (!this.canStartTimer) return

      const now = Date.now()
      const deadline = this.timerMode === 'custom'
        ? this.customDeadline(now)
        : now + this.selectedQuickDuration.minutes * 60000
      if (!Number.isFinite(deadline) || deadline <= now) return

      const time = this.formatTime(new Date(deadline))
      this.SET_SLEEP_TIMER({ time, deadline })
      try {
        this.$q.sessionStorage.set('sleepDeadline', deadline)
      } catch {
        // Session Storage 不可用时，定时器仍保留在内存状态中。
      }
      this.showSuccessNotif(`将在 ${time} 自动暂停播放`)
      this.closeDialog()
    },

    clearSleepTimer () {
      this.CLEAR_SLEEP_MODE()
      try {
        this.$q.sessionStorage.remove('sleepDeadline')
      } catch {
        // Session Storage 不可用时，定时器仍保留在内存状态中。
      }
      this.showSuccessNotif('播放定时已关闭')
      this.closeDialog()
    },

    closeDialog () {
      this.$emit('update:modelValue', false)
    },

    showSuccessNotif (message) {
      this.$q.notify({
        message,
        color: 'primary',
        icon: 'schedule',
        timeout: NOTIFICATION_TIMEOUTS.success
      })
    }
  }
}
</script>

<style scoped>
.sleep-mode-card {
  width: min(92vw, 380px);
}

.sleep-mode-status {
  color: var(--app-accent);
  background: color-mix(in srgb, var(--app-accent) 10%, transparent);
}

.sleep-mode-panel {
  background: color-mix(in srgb, var(--app-accent) 7%, transparent);
}

</style>
