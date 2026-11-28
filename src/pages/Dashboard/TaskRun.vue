<template>
  <div>
    <q-banner v-if="scan.polling" dense class="bg-warning text-black q-ma-md">
      <template v-slot:avatar>
        <q-icon name="sync_problem" />
      </template>
      Socket 连接不可用，已切换为每 2 秒轮询获取进度（只读）。
      启动和终止操作需等待连接恢复。
    </q-banner>

    <q-card class="q-ma-md">
      <q-card-section>
        <div class="text-h6 text-weight-regular q-mb-md">手动任务</div>
        <div class="row q-col-gutter-md">
          <div
            v-for="group in manualTaskGroups"
            :key="group.id"
            class="col-12 col-md-4"
          >
            <q-card flat bordered class="column full-height">
              <q-card-section class="row items-center q-px-md q-py-sm">
                <q-icon
                  :name="group.icon"
                  size="20px"
                  color="app-accent"
                  class="q-mr-sm"
                />
                <span class="text-body2 text-weight-bold">{{ group.title }}</span>
              </q-card-section>
              <q-separator />
              <q-card-section class="column q-pa-sm q-gutter-y-sm">
                <q-btn
                  v-for="task in group.tasks"
                  :key="task.kind"
                  no-caps
                  align="left"
                  size="md"
                  padding="8px 12px"
                  color="app-accent"
                  :text-color="task.primary ? 'app-accent-contrast' : undefined"
                  class="full-width"
                  :outline="!task.primary"
                  :unelevated="task.primary"
                  :disable="scan.status === 'running' || !scan.socketConnected"
                  @click="startTask(task.kind)"
                >
                  <span class="row no-wrap items-center full-width">
                    <q-icon :name="task.icon" size="20px" class="q-mr-sm" />
                    <span class="col text-left ellipsis">{{ task.title }}</span>
                    <q-spinner
                      v-if="scan.status === 'running' && scan.kind === task.kind"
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
              </q-card-section>
            </q-card>
          </div>
        </div>
      </q-card-section>
    </q-card>

    <CollectionTaskSummary
      :scan="scan"
      @request-stop="stopDialog = true"
    />

    <div class="row q-col-gutter-md q-px-md q-pb-md">
      <div class="col-12 col-lg-4">
        <CollectionTaskMonitor
          :tasks="scan.tasks"
          :failed-tasks="scan.failedTasks"
          :results="scan.results"
        />
      </div>

      <div class="col-12 col-lg-8">
        <CollectionLogPanel
          :logs="allLogs"
          :state="scan.status"
        />
      </div>
    </div>

    <q-dialog v-model="stopDialog">
      <q-card style="width: 420px; max-width: 90vw">
        <q-card-section>
          <div class="text-h6">终止当前任务</div>
          <div class="text-body2 app-text-secondary q-mt-sm">
            当前任务会立即终止，已经完成的结果不会回滚。确定继续吗？
          </div>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat label="取消" color="primary" v-close-popup />
          <q-btn
            unelevated
            label="终止任务"
            color="app-danger-fill"
            text-color="app-danger-contrast"
            @click="confirmStop"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script>
import NotifyMixin from '../../mixins/Notification.js'
import CollectionLogPanel from '../../components/CollectionLogPanel.vue'
import CollectionTaskMonitor from '../../components/CollectionTaskMonitor.vue'
import CollectionTaskSummary from '../../components/CollectionTaskSummary.vue'
import { createCollectionTaskSession } from '../../services/collectionTaskSession.js'
import {
  COLLECTION_TASK_GROUPS_WITH_TASKS
} from '../../utils/collectionTasks.js'
import { buildLogTimeline } from '../../utils/collectionTaskLogs.js'

export default {
  name: 'CollectionTaskRun',

  mixins: [NotifyMixin],

  components: {
    CollectionLogPanel,
    CollectionTaskMonitor,
    CollectionTaskSummary
  },

  data () {
    return {
      session: createCollectionTaskSession(),
      stopDialog: false
    }
  },

  computed: {
    scan () {
      return this.session.state
    },

    manualTaskGroups () {
      return COLLECTION_TASK_GROUPS_WITH_TASKS
    },

    allLogs () {
      return buildLogTimeline(this.scan)
    }
  },

  methods: {
    startTask (kind) {
      this.session.startTask(kind)
    },

    confirmStop () {
      this.stopDialog = false
      this.session.killTask()
    }
  },

  mounted () {
    this.session.start({
      socket: this.$socket,
      getSnapshot: () => (
        this.$axios.get('/api/scanner/state').then(response => response.data)
      ),
      notify: message => this.showWarnNotif(message)
    })
  },

  beforeUnmount () {
    this.session.dispose()
  }
}
</script>
