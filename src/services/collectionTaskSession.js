import { reactive } from 'vue'
import {
  COLLECTION_SCAN_EVENTS,
  COLLECTION_TASKS_BY_KIND
} from '../utils/collectionTasks'
import {
  COLLECTION_TASK_SOURCE,
  COLLECTION_TASK_STATUS,
  createCollectionScanState,
  createCollectionTaskCounters,
  normalizeCollectionScanState,
  normalizeCollectionTask
} from '../utils/collectionTaskModel'

const POLL_INTERVAL = 2000
const CLOCK_INTERVAL = 1000

const createInitialState = () => ({
  ...createCollectionScanState(),
  socketConnected: false,
  polling: false,
  now: Date.now()
})

export const createCollectionTaskSession = ({
  pollInterval = POLL_INTERVAL,
  clockInterval = CLOCK_INTERVAL
} = {}) => {
  const state = reactive(createInitialState())

  let socket = null
  let getState = null
  let notify = null
  let pollTimer = null
  let clockTimer = null
  let disposed = false
  let pollErrorReported = false
  const socketHandlers = {}

  const applyState = (incoming) => {
    const next = normalizeCollectionScanState(incoming)
    if (next.revision < state.revision) return
    Object.assign(state, next)
  }

  const applyEvent = (event, payload = {}) => {
    if (event === COLLECTION_SCAN_EVENTS.state) {
      applyState(payload)
    }
  }

  const stopPolling = () => {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
    state.polling = false
  }

  const fetchScanState = async () => {
    if (disposed || !getState) return

    try {
      const scanState = await getState()
      pollErrorReported = false
      if (!disposed) applyState(scanState)
    } catch (error) {
      if (error.response && error.response.status === 401) {
        stopPolling()
        return
      }
      if (!pollErrorReported) {
        console.warn('轮询采集进度失败:', error)
        pollErrorReported = true
      }
    }
  }

  const startPolling = () => {
    if (pollTimer) return

    state.polling = true
    fetchScanState()
    pollTimer = setInterval(fetchScanState, pollInterval)
  }

  const handleSocketUp = async () => {
    const wasPolling = state.polling

    if (wasPolling) {
      await fetchScanState()
    }
    if (disposed) return

    state.socketConnected = true
    stopPolling()
    socket.emit(COLLECTION_SCAN_EVENTS.pageOpened)
  }

  const handleSocketDown = (message) => {
    state.socketConnected = false
    state.revision = -1
    const alreadyPolling = state.polling
    startPolling()
    if (message && !alreadyPolling) {
      notify(message)
    }
  }

  const bindSocket = () => {
    socketHandlers[COLLECTION_SCAN_EVENTS.state] = payload => (
      applyEvent(COLLECTION_SCAN_EVENTS.state, payload)
    )
    socketHandlers.success = handleSocketUp
    socketHandlers.disconnect = () => {
      handleSocketDown('Socket 连接已断开，已切换为轮询获取进度')
    }
    socketHandlers.connect_error = () => {
      handleSocketDown('连接 Socket 失败，已切换为轮询获取进度')
    }
    socketHandlers.reconnect_failed = () => {
      handleSocketDown('Socket 重连次数已用尽，已切换为轮询获取进度')
    }

    for (const [event, handler] of Object.entries(socketHandlers)) {
      socket.on(event, handler)
    }
  }

  const unbindSocket = () => {
    if (!socket) return

    for (const [event, handler] of Object.entries(socketHandlers)) {
      socket.off(event, handler)
    }
  }

  const resetForManualTask = (kind) => {
    state.currentTask = normalizeCollectionTask({
      kind,
      source: { type: COLLECTION_TASK_SOURCE.manual },
      status: COLLECTION_TASK_STATUS.running,
      startedAt: new Date().toISOString()
    })
    state.queue = []
    state.counters = createCollectionTaskCounters()
  }

  const isBusy = () => (
    state.currentTask !== null &&
    (
      state.currentTask.status === COLLECTION_TASK_STATUS.running ||
      state.currentTask.status === COLLECTION_TASK_STATUS.stopping
    )
  )

  const startTask = (kind) => {
    const task = COLLECTION_TASKS_BY_KIND[kind]
    if (!task || isBusy() || !state.socketConnected) {
      return false
    }

    resetForManualTask(kind)
    socket.emit(task.socketEvent)
    return true
  }

  const updateTaskStatus = (task, status) => (
    normalizeCollectionTask({
      ...task,
      status
    })
  )

  const killTask = () => {
    if (
      !socket ||
      !state.currentTask ||
      state.currentTask.status !== COLLECTION_TASK_STATUS.running
    ) {
      return false
    }

    state.currentTask = updateTaskStatus(
      state.currentTask,
      COLLECTION_TASK_STATUS.stopping
    )
    state.queue = []
    socket.emit(COLLECTION_SCAN_EVENTS.kill)
    return true
  }

  const start = ({
    socket: socketInstance,
    getState: stateGetter,
    notify: notifyHandler
  }) => {
    socket = socketInstance
    getState = stateGetter
    notify = notifyHandler || (() => {})
    disposed = false
    pollErrorReported = false

    bindSocket()
    state.socketConnected = socket.connected
    if (!state.socketConnected) {
      startPolling()
    }
    socket.emit(COLLECTION_SCAN_EVENTS.pageOpened)
    clockTimer = setInterval(() => {
      state.now = Date.now()
    }, clockInterval)
  }

  const dispose = () => {
    disposed = true
    stopPolling()
    if (clockTimer) {
      clearInterval(clockTimer)
      clockTimer = null
    }
    unbindSocket()
  }

  return {
    state,
    start,
    dispose,
    startTask,
    killTask,
    applyEvent
  }
}
