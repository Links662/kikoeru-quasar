const assert = require('node:assert/strict')
const test = require('node:test')
const {
  createRecentPlaybackRequests,
  normalizeRecentPlayback,
  resolveRecentPlayback
} = require('../src/utils/recentPlayback.js')

const audio = (id, title) => ({ type: 'audio', hash: `42/${id}`, title })
const folder = (...children) => ({ type: 'folder', children })
const stableHistory = { work_id: 42, track_id: 't-MDE', file_index: null, file_name: 'renamed.mp3' }
const legacyHistory = { work_id: 42, track_id: null, file_index: 0, file_name: '同名.mp3' }

test('normalizes stable and legacy history without converting a null index into zero', () => {
  assert.deepEqual(normalizeRecentPlayback({ ...stableHistory, work_id: '42' }), stableHistory)
  assert.deepEqual(normalizeRecentPlayback({ ...legacyHistory, file_index: '0' }), legacyHistory)
  for (const fileIndex of [null, undefined, '', ' ', false, -1, 0.5]) {
    assert.equal(normalizeRecentPlayback({ ...legacyHistory, file_index: fileIndex }), null)
  }
  assert.equal(normalizeRecentPlayback({ ...legacyHistory, track_id: 'invalid' }), null)
})

test('uses the exact stable ID and queues only audio siblings in their original order', () => {
  const first = audio('t-MDA', '00.mp3')
  const target = audio('t-MDE', '01.mp3')
  const attachment = { type: 'text', hash: '42/t-LRC', title: '01.lrc' }
  const sameName = audio('t-MTE', '01.mp3')
  const tree = [folder(audio('t-MTI', 'renamed.mp3')), folder(first, attachment, target, folder(sameName))]
  assert.deepEqual(resolveRecentPlayback(tree, stableHistory), { status: 'ready', tracks: [first, target], index: 1 })
  assert.notEqual(resolveRecentPlayback(tree, stableHistory).tracks[1], target)
})

test('does not fall back to filename when a stable target is unavailable or not audio', () => {
  const tree = [audio('t-MDI', 'renamed.mp3'), { type: 'text', hash: '42/t-MDE', title: '01.lrc' }]
  assert.deepEqual(resolveRecentPlayback(tree, stableHistory), { status: 'missing' })
  assert.deepEqual(resolveRecentPlayback([audio('t-MDE', '1'), audio('t-MDE', '2')], stableHistory), { status: 'ambiguous' })
})

test('resolves legacy history by unique basename across nested directories, never by index', () => {
  const original = audio('t-MDM', '同名.mp3')
  const reindexed = audio('t-MDQ', 'other.mp3')
  const text = { type: 'text', hash: '42/t-U05', title: '同名.mp3' }
  const tree = [reindexed, text, folder(folder(original))]
  assert.deepEqual(resolveRecentPlayback(tree, legacyHistory), { status: 'ready', tracks: [original], index: 0 })
  assert.deepEqual(resolveRecentPlayback([reindexed, text], legacyHistory), { status: 'missing' })
  assert.deepEqual(resolveRecentPlayback([...tree, folder(audio('t-MDU', '同名.mp3'))], legacyHistory), { status: 'ambiguous' })
})

test('new selections invalidate previous reads and stale cleanup cannot cancel the latest selection', async () => {
  const requests = createRecentPlaybackRequests()
  const first = requests.begin()
  let resolveFirst
  const oldResult = new Promise(resolve => { resolveFirst = resolve })
  const commits = []
  const oldSelection = oldResult.then(() => {
    if (first.isCurrent()) commits.push('old')
    first.cancel()
  })
  const second = requests.begin()
  assert.equal(first.signal.aborted, true)
  if (second.isCurrent()) commits.push('new')
  resolveFirst()
  await oldSelection
  assert.deepEqual(commits, ['new'])
  assert.equal(second.signal.aborted, false)
  second.cancel()
  assert.equal(second.isCurrent(), false)
  assert.equal(second.signal.aborted, true)
})
