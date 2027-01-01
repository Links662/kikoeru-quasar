export const REVIEW_SORT_OPTIONS = [
  { label: '标记时间', order: 'updated_at', sort: 'desc' },
  { label: '评价排序', order: 'rating', sort: 'desc' },
  { label: '发布时间', order: 'release', sort: 'desc' },
  { label: '销量排序', order: 'dl_count', sort: 'desc' }
]

export function parseReviewSort (storedSort) {
  try {
    const saved = JSON.parse(storedSort)
    const option = REVIEW_SORT_OPTIONS.find(option => option.order === saved?.order)
    if (option && (saved.sort === 'asc' || saved.sort === 'desc')) {
      return { ...option, sort: saved.sort }
    }
  } catch {
    // 无法读取的偏好不影响加载进度列表。
  }
  return { ...REVIEW_SORT_OPTIONS[0] }
}
