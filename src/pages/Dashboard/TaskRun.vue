<template>
  <div class="column q-pa-md q-gutter-y-md">
    <q-banner v-if="scan.polling" dense class="bg-warning text-black">
      <template v-slot:avatar>
        <q-icon name="sync_problem" />
      </template>
      Socket 连接不可用，已切换为每 2 秒轮询获取进度（只读）。
      启动和终止操作需等待连接恢复。
    </q-banner>

    <q-card>
      <q-card-section class="q-px-md q-py-sm">
        <div class="row items-center">
          <div class="col text-h6 text-weight-regular">手动执行</div>
        </div>
      </q-card-section>
      <q-separator />

      <q-card-section class="q-px-md q-py-sm">
        <div class="row q-col-gutter-sm">
          <div
            v-for="task in manualTasks"
            :key="task.kind"
            class="col-12 col-sm-6 col-md-4"
          >
            <q-btn
              no-caps
              align="left"
              size="md"
              padding="8px 12px"
              color="app-accent"
              :text-color="task.primary ? 'app-accent-contrast' : undefined"
              class="full-width"
              :outline="!task.primary"
              :unelevated="task.primary"
              :disable="isTaskUnavailable(task.kind) || !scan.socketConnected"
              :aria-label="taskButtonLabel(task)"
              @click="startTask(task.kind)"
            >
              <span class="row no-wrap items-center full-width">
                <q-icon :name="task.icon" size="20px" class="q-mr-sm" />
                <span class="col text-left ellipsis">{{ taskButtonLabel(task) }}</span>
                <q-spinner
                  v-if="isTaskRunning(task.kind)"
                  size="18px"
                  class="q-ml-sm"
                />
                <q-icon
                  v-else-if="isTaskQueued(task.kind)"
                  name="hourglass_top"
                  size="18px"
                  class="q-ml-sm"
                />
                <q-icon
                  v-else
                  name="play_arrow"
                  size="18px"
                  class="q-ml-sm"
                />
              </span>
            </q-btn>
          </div>
        </div>
      </q-card-section>
    </q-card>

    <CollectionTaskSummary :scan="scan" />

    <div>
      <div class="row q-col-gutter-md">
        <div class="col-12 col-lg-4">
          <CollectionTaskQueue
            :current-task="currentTask"
            :queue="scan.queue"
            :upcoming-automations="upcomingAutomations"
            :socket-connected="scan.socketConnected"
            @request-stop="stopTask"
          />
        </div>

        <div class="col-12 col-lg-8">
          <CollectionLogPanel
            :current-task="currentTask"
          />
        </div>
      </div>
    </div>

  </div>
</template>

<script>
import NotifyMixin from '../../mixins/Notification.js'
import CollectionLogPanel from '../../components/CollectionLogPanel.vue'
import CollectionTaskQueue from '../../components/CollectionTaskQueue.vue'
import CollectionTaskSummary from '../../components/CollectionTaskSummary.vue'
import { createCollectionTaskSession } from '../../services/collectionTaskSession.js'
import { COLLECTION_TASKS } from '../../utils/collectionTasks.js'
import { COLLECTION_TASK_STATUS } from '../../utils/collectionTaskModel.js'

export default {
  name: 'CollectionTaskRun',

  mixins: [NotifyMixin],

  components: {
    CollectionLogPanel,
    CollectionTaskQueue,
    CollectionTaskSummary
  },

  data () {
    return {
      session: createCollectionTaskSession(),
      upcomingAutomations: [],
      automationRequestId: 0
    }
  },

  sockets: {
    SCAN_AUTOMATION_UPDATED () {
      this.requestUpcomingAutomations()
    },
    SCAN_AUTOMATIONS_CHANGED () {
      this.requestUpcomingAutomations()
    }
  },

  computed: {
    scan () {
      return this.session.state
    },

    currentTask () {
      return this.scan.currentTask
    },

    currentStatus () {
      return this.currentTask ? this.currentTask.status : null
    },

    isBusy () {
      return (
        this.currentStatus === COLLECTION_TASK_STATUS.running ||
        this.currentStatus === COLLECTION_TASK_STATUS.stopping
      )
    },

    manualTasks () {
      return COLLECTION_TASKS
    }
  },

  methods: {
    isTaskRunning (kind) {
      return Boolean(
        this.isBusy &&
        this.currentTask &&
        this.currentTask.kind === kind
      )
    },

    isTaskQueued (kind) {
      return this.scan.queue.some(task => task.kind === kind)
    },

    isTaskUnavailable (kind) {
      return this.isTaskRunning(kind) || this.isTaskQueued(kind)
    },

    taskButtonLabel (task) {
      if (this.isTaskRunning(task.kind)) return `${task.title}正在运行`
      if (this.isTaskQueued(task.kind)) return `${task.title}已排队`
      return task.title
    },

    async requestUpcomingAutomations () {
      const requestId = ++this.automationRequestId
      try {
        const response = await this.$axios.get('/api/scanner/automations')
        if (requestId !== this.automationRequestId) return

        this.upcomingAutomations = (response.data.automations || [])
          .filter(automation => automation.enabled && automation.nextRunAt)
          .sort((left, right) => (
            new Date(left.nextRunAt).getTime() -
            new Date(right.nextRunAt).getTime()
          ))
          .slice(0, 3)
      } catch (error) {
        if (requestId !== this.automationRequestId) return
        if (error.response && error.response.status === 401) return
        const message = error.response && error.response.data
          ? error.response.data.error
          : error.message
        this.showErrNotif(message || '加载后续定时任务失败')
      }
    },

    startTask (kind) {
      this.session.startTask(kind)
    },

    stopTask () {
      this.session.killTask()
    }
  },

  mounted () {
    this.session.start({
      socket: this.$socket,
      getState: () => (
        this.$axios.get('/api/scanner/state').then(response => response.data)
      ),
      notify: message => this.showWarnNotif(message)
    })
    this.requestUpcomingAutomations()
  },

  beforeUnmount () {
    this.automationRequestId += 1
    this.session.dispose()
  }
}
</script>
