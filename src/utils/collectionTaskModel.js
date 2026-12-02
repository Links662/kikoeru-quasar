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
 * @typedef {object} CollectionStageResult
 * @property {'scan'|'tags'|'tagTranslations'|'metadata'|'subtitle'|'cover'} stage
 * @property {number} succeeded
 * @property {number} skipped
 * @property {number} failed
 * @property {number} pending
 *
 * @typedef {object} CollectionTaskSummary
 * @property {CollectionStageResult[]} stages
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
 * @property {CollectionTaskSummary|null} summary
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

const normalizeStageResult = stage => ({
  stage: stage.stage,
  succeeded: Number.isSafeInteger(stage.succeeded) ? stage.succeeded : 0,
  skipped: Number.isSafeInteger(stage.skipped) ? stage.skipped : 0,
  failed: Number.isSafeInteger(stage.failed) ? stage.failed : 0,
  pending: Number.isSafeInteger(stage.pending) ? stage.pending : 0
})

const normalizeCollectionTaskSummary = summary => (
  summary && Array.isArray(summary.stages)
    ? { stages: summary.stages.filter(Boolean).map(normalizeStageResult) }
    : null
)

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
  results: asArray(task.results),
  summary: normalizeCollectionTaskSummary(task.summary)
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
