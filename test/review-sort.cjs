const assert = require('node:assert/strict')
const test = require('node:test')
const { parseReviewSort, REVIEW_SORT_OPTIONS } = require('../src/utils/reviewSort.js')

test('progress sorting uses only current preferences and resets old or invalid values', () => {
  const invalid = [null, 'null', '{', '[]', JSON.stringify({ order: 'updatedAt', sort: 'asc' }),
    JSON.stringify({ order: 'release', sort: 'invalid' })]
  for (const saved of invalid) {
    assert.deepEqual(parseReviewSort(saved), { label: '标记时间', order: 'updated_at', sort: 'desc' })
  }
})

test('progress sorting keeps valid direction and reads labels from the current options', () => {
  for (const option of REVIEW_SORT_OPTIONS) {
    assert.deepEqual(
      parseReviewSort(JSON.stringify({ order: option.order, sort: 'asc', label: 'stored label' })),
      { ...option, sort: 'asc' }
    )
  }
})
