export const COLLECTION_TASK_STATUS = Object.freeze({
  queued: 'queued',
  running: 'running',
  stopping: 'stopping',
  finished: 'finished',
  error: 'error',
  terminated: 'terminated'
})

export const COLLECTION_TASK_SOURCE = Object.freeze({
  manual: 'manual',
  automation: 'automation'
})

/**
 * @typedef {'scan'|'update'|'tags'} CollectionTaskKind
 * @typedef {{ type: 'manual' }} ManualCollectionTaskSource
 * @typedef {{ type: 'automation', automationId: number }} AutomationCollectionTaskSource
 * @typedef {ManualCollectionTaskSource|AutomationCollectionTaskSource} CollectionTaskSource
 *
 * @typedef {object} CollectionTask
 * @property {number|null} id
 * @property {CollectionTaskKind|null} kind
 * @property {CollectionTaskSource|null} source
 * @property {'queued'|'running'|'stopping'|'finished'|'error'|'terminated'|null} status
 * @property {string|null} queuedAt
 * @property {string|null} startedAt
 * @property {string|null} finishedAt
 * @property {string|null} phase
 * @property {Array<object>} tasks
 * @property {Array<object>} failedTasks
 * @property {Array<object>} completedTasks
 * @property {Array<object>} mainLogs
 * @property {Array<object>} results
 */

/**
 * @typedef {object} CollectionTaskCounters
 * @property {number} completed
 * @property {number} running
 * @property {number} failed
 * @property {number} skipped
 * @property {number} blocked
 * @property {number|null} total
 */

/**
 * @typedef {object} CollectionScanState
 * @property {number} revision
 * @property {CollectionTask|null} currentTask
 * @property {CollectionTask[]} queue
 * @property {CollectionTaskCounters} counters
 */

const asArray = value => Array.isArray(value) ? value : []

export const createCollectionTaskCounters = () => ({
  completed: 0,
  running: 0,
  failed: 0,
  skipped: 0,
  blocked: 0,
  total: null
})

/**
 * @param {Partial<CollectionTask>} task
 * @returns {CollectionTask}
 */
export const normalizeCollectionTask = (task = {}) => ({
  id: task.id ?? null,
  kind: task.kind ?? null,
  source: task.source ? { ...task.source } : null,
  status: task.status ?? null,
  queuedAt: task.queuedAt ?? null,
  startedAt: task.startedAt ?? null,
  finishedAt: task.finishedAt ?? null,
  phase: task.phase ?? null,
  tasks: asArray(task.tasks),
  failedTasks: asArray(task.failedTasks),
  completedTasks: asArray(task.completedTasks),
  mainLogs: asArray(task.mainLogs),
  results: asArray(task.results)
})

export const normalizeCollectionTaskQueue = queue => (
  asArray(queue)
    .filter(Boolean)
    .map(normalizeCollectionTask)
)

const normalizeCollectionTaskCounters = (counters = {}) => ({
  ...createCollectionTaskCounters(),
  ...counters
})

/**
 * @param {Partial<CollectionScanState>} state
 * @returns {CollectionScanState}
 */
export const normalizeCollectionScanState = (state = {}) => ({
  revision: Number.isInteger(state.revision) ? state.revision : 0,
  currentTask: state.currentTask
    ? normalizeCollectionTask(state.currentTask)
    : null,
  queue: normalizeCollectionTaskQueue(state.queue),
  counters: normalizeCollectionTaskCounters(state.counters)
})

export const createCollectionScanState = () => (
  normalizeCollectionScanState()
)
