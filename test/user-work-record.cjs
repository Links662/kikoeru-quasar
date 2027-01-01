const test = require('node:test')
const assert = require('node:assert/strict')
const {
  applyUserWorkNote,
  createUserWorkRecordService,
  getUserWorkRecordErrorMessage,
  hydrateUserWorkRecord,
  updateUserWorkRecord
} = require('../src/services/userWorkRecord.js')

test('note save and clear send only the work ID and note text', async () => {
  const requests = []
  const service = createUserWorkRecordService({ put: async (...args) => requests.push(args) })
  await service.saveNote(42, '最后一轨很好')
  await service.saveNote(42, '')
  assert.deepEqual(requests, [
    ['/api/review/note', { work_id: 42, review_text: '最后一轨很好' }],
    ['/api/review/note', { work_id: 42, review_text: '' }]
  ])
})

test('a delayed note response does not revert local rating, progress or their newer timestamp', async () => {
  const workId = 43
  const record = hydrateUserWorkRecord(workId, { rating: 1, progress: 'marked', review_text: '旧短评', updated_at: '2027-01-01 00:00:00' })
  let respond
  const service = createUserWorkRecordService({ put: () => new Promise(resolve => { respond = resolve }) })
  const pending = service.saveNote(workId, '新短评')
  updateUserWorkRecord(workId, { rating: 5, progress: 'listened', updatedAt: '2027-01-01 00:00:02' })
  respond({ data: { record: { review_text: '新短评', rating: 1, progress: 'marked', updated_at: '2027-01-01 00:00:01' } } })
  applyUserWorkNote(workId, (await pending).data.record)
  assert.deepEqual({ ...record }, { rating: 5, progress: 'listened', reviewText: '新短评', updatedAt: '2027-01-01 00:00:02' })

  applyUserWorkNote(workId, { review_text: '', updated_at: '2027-01-01 00:00:03' })
  assert.deepEqual({ ...record }, { rating: 5, progress: 'listened', reviewText: '', updatedAt: '2027-01-01 00:00:03' })
})

test('delayed rating and progress responses cannot replace a newly saved note', async () => {
  const workId = 44
  const record = hydrateUserWorkRecord(workId, { rating: 1, progress: 'marked', review_text: '旧短评', updated_at: '2027-01-02 00:00:00' })
  const requests = []
  const service = createUserWorkRecordService({ put: (...args) => new Promise(resolve => requests.push({ args, resolve })) })
  const rating = service.updateRating(workId, 4)
  const progress = service.updateProgress(workId, 'listened')
  assert.deepEqual(requests.map(request => request.args), [
    ['/api/review', { work_id: workId, rating: 4 }, { params: { star_only: true } }],
    ['/api/review', { work_id: workId, progress: 'listened' }, { params: { star_only: false, progress_only: true } }]
  ])

  applyUserWorkNote(workId, { review_text: '新短评', updated_at: '2027-01-02 00:00:03' })
  requests[1].resolve({ data: { record: { review_text: '旧短评', rating: 1, progress: 'listened', updated_at: '2027-01-02 00:00:02' } } })
  hydrateUserWorkRecord(workId, (await progress).data.record)
  requests[0].resolve({ data: { record: { review_text: '旧短评', rating: 4, progress: 'marked', updated_at: '2027-01-02 00:00:01' } } })
  hydrateUserWorkRecord(workId, (await rating).data.record)
  assert.deepEqual({ ...record }, { rating: 4, progress: 'listened', reviewText: '新短评', updatedAt: '2027-01-02 00:00:03' })
})

test('renders the existing validator response without assuming a response body', () => {
  assert.equal(getUserWorkRecordErrorMessage({ response: { status: 400, data: { errors: [{ msg: '短评必须为文本' }] } } }), '短评必须为文本')
  assert.equal(getUserWorkRecordErrorMessage({ response: { status: 503, statusText: 'Unavailable' } }), '503 Unavailable')
})
