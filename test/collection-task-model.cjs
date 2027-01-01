const assert = require('node:assert/strict')
const test = require('node:test')
const { fromScanStateDto } = require('../src/utils/collectionTaskModel.js')

const log = { id: 1, type: 'entry', level: 'error', timestamp: 42, work_id: 19, message: 'keep workId text' }
const work = { work_id: 19, result: 'failed', logs: [log] }

test('scanner view model explicitly maps nested scan DTO fields', () => {
  const dto = {
    revision: 3,
    current_task: {
      id: 1, kind: 'tags', source: { type: 'automation', automation_id: 6 }, status: 'finished',
      queued_at: '2027-01-01T00:00:00Z', started_at: '2027-01-01T00:00:01Z', finished_at: '2027-01-01T00:00:04Z',
      phase: '扫描阶段', tasks: [], failed_tasks: [work], completed_tasks: [], main_logs: [log],
      results: [{ work_id: 19, result: 'failed', count: 1, log }],
      summary: { stages: [{ stage: 'tag_translations', succeeded: 0, skipped: 0, failed: 1, pending: 0 }] }
    },
    queue: [{ id: 2, kind: 'scan', source: { type: 'manual' }, status: 'queued', queued_at: '2027-01-01T00:00:03Z' }],
    counters: { completed: 1, failed: 1 }
  }
  const initial = structuredClone(dto)
  const model = fromScanStateDto(dto)
  const { work_id: workId, ...logFields } = log
  const modelLog = { ...logFields, workId }
  assert.equal(model.revision, 3)
  assert.deepEqual(model.currentTask.source, { type: 'automation', automationId: 6 })
  assert.equal(model.currentTask.startedAt, dto.current_task.started_at)
  assert.deepEqual(model.currentTask.failedTasks, [{ workId, result: 'failed', logs: [modelLog] }])
  assert.deepEqual(model.currentTask.mainLogs, [modelLog])
  assert.deepEqual(model.currentTask.results, [{ workId, result: 'failed', count: 1, log: modelLog }])
  assert.equal(model.currentTask.summary.stages[0].stage, 'tagTranslations')
  assert.deepEqual(model.queue[0].source, { type: 'manual' })
  assert.equal(model.queue[0].queuedAt, dto.queue[0].queued_at)
  assert.deepEqual(model.counters, { completed: 1, running: 0, failed: 1, skipped: 0, blocked: 0, total: null })
  assert.deepEqual(dto, initial)
})

test('scanner view model does not read legacy wire aliases', () => {
  assert.equal(fromScanStateDto({ currentTask: { id: 1, status: 'running' } }).currentTask, null)
})
