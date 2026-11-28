import { reactive } from 'vue'
import {
  COLLECTION_SCAN_EVENTS,
  COLLECTION_TASKS_BY_KIND
} from '../utils/collectionTasks'

const POLL_INTERVAL = 2000
const CLOCK_INTERVAL = 1000

const createInitialState = () => ({
  status: null,
  kind: null,
  source: null,
  startedAt: null,
  finishedAt: null,
  message: null,
  messageLevel: 'info',
  tasks: [],
  failedTasks: [],
  mainLogs: [],
  results: [],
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
  let getSnapshot = null
  let notify = null
  let pollTimer = null
  let clockTimer = null
  let disposed = false
  const socketHandlers = {}

  const applySnapshot = (scan) => {
    if (!scan || !scan.status) return

    state.status = scan.status
    state.kind = scan.kind || state.kind
    state.source = scan.source || state.source
    state.startedAt = scan.startedAt || state.startedAt
    state.finishedAt = scan.finishedAt || null
    state.message = scan.message || null
    state.messageLevel = scan.messageLevel || 'info'
    state.tasks = scan.tasks || []
    state.failedTasks = scan.failedTasks || []
    state.mainLogs = scan.mainLogs || []
    state.results = scan.results || []
  }

  const applyEvent = (event, payload = {}) => {
    switch (event) {
      case COLLECTION_SCAN_EVENTS.started:
      case COLLECTION_SCAN_EVENTS.state:
        applySnapshot(payload)
        break
      case COLLECTION_SCAN_EVENTS.tasks:
        state.tasks = payload.tasks
        break
      case COLLECTION_SCAN_EVENTS.failedTasks:
        state.failedTasks = payload.failedTasks
        break
      case COLLECTION_SCAN_EVENTS.mainLogs:
        state.mainLogs = payload.mainLogs
        break
      case COLLECTION_SCAN_EVENTS.results:
        state.results = payload.results
        break
      case COLLECTION_SCAN_EVENTS.initState:
        state.status = 'running'
        state.tasks = payload.tasks
        state.failedTasks = payload.failedTasks
        state.mainLogs = payload.mainLogs
        state.results = payload.results
        break
      case COLLECTION_SCAN_EVENTS.finished:
        state.status = 'finished'
        state.message = payload.message
        state.messageLevel = payload.level || 'info'
        state.finishedAt = new Date().toISOString()
        break
      case COLLECTION_SCAN_EVENTS.error:
        state.status = 'error'
        state.finishedAt = new Date().toISOString()
        break
      default:
        break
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
    if (disposed || !getSnapshot) return

    try {
      const scan = await getSnapshot()
      if (!disposed) applySnapshot(scan)
    } catch (error) {
      if (error.response && error.response.status === 401) {
        stopPolling()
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
    const alreadyPolling = state.polling
    startPolling()
    if (message && !alreadyPolling) {
      notify(message)
    }
  }

  const bindSocket = () => {
    socketHandlers[COLLECTION_SCAN_EVENTS.started] = payload => (
      applyEvent(COLLECTION_SCAN_EVENTS.started, payload)
    )
    socketHandlers[COLLECTION_SCAN_EVENTS.state] = payload => (
      applyEvent(COLLECTION_SCAN_EVENTS.state, payload)
    )
    socketHandlers[COLLECTION_SCAN_EVENTS.tasks] = payload => (
      applyEvent(COLLECTION_SCAN_EVENTS.tasks, payload)
    )
    socketHandlers[COLLECTION_SCAN_EVENTS.failedTasks] = payload => (
      applyEvent(COLLECTION_SCAN_EVENTS.failedTasks, payload)
    )
    socketHandlers[COLLECTION_SCAN_EVENTS.mainLogs] = payload => (
      applyEvent(COLLECTION_SCAN_EVENTS.mainLogs, payload)
    )
    socketHandlers[COLLECTION_SCAN_EVENTS.results] = payload => (
      applyEvent(COLLECTION_SCAN_EVENTS.results, payload)
    )
    socketHandlers[COLLECTION_SCAN_EVENTS.initState] = payload => (
      applyEvent(COLLECTION_SCAN_EVENTS.initState, payload)
    )
    socketHandlers[COLLECTION_SCAN_EVENTS.finished] = payload => (
      applyEvent(COLLECTION_SCAN_EVENTS.finished, payload)
    )
    socketHandlers[COLLECTION_SCAN_EVENTS.error] = () => (
      applyEvent(COLLECTION_SCAN_EVENTS.error)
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
    state.status = 'running'
    state.kind = kind
    state.source = { type: 'manual' }
    state.startedAt = new Date().toISOString()
    state.finishedAt = null
    state.message = null
    state.messageLevel = 'info'
    state.tasks = []
    state.failedTasks = []
    state.mainLogs = []
    state.results = []
  }

  const startTask = (kind) => {
    const task = COLLECTION_TASKS_BY_KIND[kind]
    if (!task || state.status === 'running' || !state.socketConnected) {
      return false
    }

    resetForManualTask(kind)
    socket.emit(task.socketEvent)
    return true
  }

  const killTask = () => {
    if (!socket) return false
    socket.emit(COLLECTION_SCAN_EVENTS.kill)
    return true
  }

  const start = ({
    socket: socketInstance,
    getSnapshot: snapshotGetter,
    notify: notifyHandler
  }) => {
    socket = socketInstance
    getSnapshot = snapshotGetter
    notify = notifyHandler || (() => {})
    disposed = false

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
