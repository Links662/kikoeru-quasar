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

const fromScanLogDto = ({ work_id: workId, id, timestamp, level, type, message }) => ({
  id, timestamp, level, type, message,
  ...(workId == null ? {} : { workId })
})

const fromScanWorkDto = ({ work_id: workId, result, logs }) => ({
  workId, result, logs: asArray(logs).map(fromScanLogDto)
})

const fromScanResultDto = ({ work_id: workId, result, count, log }) => ({
  workId, result, count, log: log ? fromScanLogDto(log) : null
})

const fromScanTaskDto = task => ({
  id: task.id ?? null,
  kind: task.kind ?? null,
  source: task.source ? {
    type: task.source.type,
    ...(task.source.type === 'automation' ? { automationId: task.source.automation_id } : {})
  } : null,
  status: task.status ?? null,
  queuedAt: task.queued_at ?? null,
  startedAt: task.started_at ?? null,
  finishedAt: task.finished_at ?? null,
  phase: task.phase ?? null,
  tasks: asArray(task.tasks).map(fromScanWorkDto),
  failedTasks: asArray(task.failed_tasks).map(fromScanWorkDto),
  completedTasks: asArray(task.completed_tasks).map(fromScanWorkDto),
  mainLogs: asArray(task.main_logs).map(fromScanLogDto),
  results: asArray(task.results).map(fromScanResultDto),
  summary: task.summary ? {
    stages: asArray(task.summary.stages).map(({ stage, succeeded, skipped, failed, pending }) => ({
      stage: stage === 'tag_translations' ? 'tagTranslations' : stage,
      succeeded, skipped, failed, pending
    }))
  } : null
})

/** @returns {CollectionScanState} */
export const fromScanStateDto = (state = {}) => ({
  revision: Number.isInteger(state.revision) ? state.revision : 0,
  currentTask: state.current_task ? fromScanTaskDto(state.current_task) : null,
  queue: asArray(state.queue).filter(Boolean).map(fromScanTaskDto),
  counters: {
    ...createCollectionTaskCounters(),
    ...state.counters
  }
})

export const createCollectionScanState = () => fromScanStateDto()
