import { reactive } from 'vue'

export const PROGRESS_OPTIONS = Object.freeze([
  { label: '想听', value: 'marked' },
  { label: '在听', value: 'listening' },
  { label: '听过', value: 'listened' },
  { label: '重听', value: 'replay' },
  { label: '搁置', value: 'postponed' }
])

// 同一个作品可能同时显示在详情面板、作品卡片和进度页。
// 所有实例共用这一份记录，避免各自维护本地副本。
const userWorkRecords = reactive({})

const USER_WORK_RECORD_FIELDS = { rating: 'rating', progress: 'progress', review_text: 'reviewText', updated_at: 'updatedAt' }
const LOCAL_RECORD_FIELDS = new Set(Object.values(USER_WORK_RECORD_FIELDS))
const recordKey = (workId) => String(workId)
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key)
const createUserWorkRecord = () => ({
  rating: 0,
  progress: '',
  reviewText: '',
  updatedAt: ''
})

export const hydrateUserWorkRecord = (workId, metadata = {}) => {
  const key = recordKey(workId)
  const record = userWorkRecords[key] || (userWorkRecords[key] = createUserWorkRecord())

  // 只合并实际存在的字段，避免详情面板的占位 metadata 清空已有记录。
  if (!metadata || typeof metadata !== 'object') return record

  Object.entries(USER_WORK_RECORD_FIELDS).forEach(([key, field]) => {
    const value = metadata[key]
    if (!hasOwn(metadata, key) || value === undefined) return

    if (field === 'rating') {
      const rating = Number(value)
      record.rating = Number.isFinite(rating) ? rating : 0
    } else {
      record[field] = value || ''
    }
  })

  return record
}

export const getUserWorkRecord = (workId) => {
  return hydrateUserWorkRecord(workId)
}

export const peekUserWorkRecord = (workId) => {
  const key = recordKey(workId)
  return userWorkRecords[key] || null
}

const userWorkRecordMutationPatch = (workId, field, data) => {
  const patch = { [field]: data?.[field] }
  const current = peekUserWorkRecord(workId)
  if (typeof data?.updated_at === 'string' && data.updated_at > (current?.updatedAt || '')) {
    patch.updated_at = data.updated_at
  }
  return patch
}

export const applyUserWorkNote = (workId, note) =>
  hydrateUserWorkRecord(workId, userWorkRecordMutationPatch(workId, 'review_text', note))

// 评分、进度接口仍返回整条记录。迟到的响应不能覆盖其他操作修改的字段。
const scopeMutationResponse = (workId, field) => (response) => {
  if (!response.data?.record) return response
  return {
    ...response,
    data: { ...response.data, record: userWorkRecordMutationPatch(workId, field, response.data.record) }
  }
}

export const updateUserWorkRecord = (workId, patch) => {
  const record = getUserWorkRecord(workId)
  Object.keys(patch).forEach((field) => {
    if (LOCAL_RECORD_FIELDS.has(field)) {
      record[field] = patch[field]
    }
  })
  return record
}

export const clearUserWorkRecord = (workId) => {
  const record = getUserWorkRecord(workId)
  Object.assign(record, createUserWorkRecord())
  return record
}

export const getUserWorkRecordErrorMessage = (error) => {
  if (error.response) {
    return error.response.data?.error || error.response.data?.errors?.[0]?.msg || `${error.response.status} ${error.response.statusText}`
  }
  return error.message || error
}

export const createUserWorkRecordService = (axios) => ({
  updateRating (workId, rating) {
    return axios.put('/api/review', {
      work_id: workId,
      rating
    }, {
      params: { star_only: true }
    }).then(scopeMutationResponse(workId, 'rating'))
  },

  updateProgress (workId, progress) {
    return axios.put('/api/review', {
      work_id: workId,
      progress
    }, {
      params: {
        star_only: false,
        progress_only: true
      }
    }).then(scopeMutationResponse(workId, 'progress'))
  },

  saveNote (workId, reviewText) {
    return axios.put('/api/review/note', { work_id: workId, review_text: reviewText })
  },

  remove (workId) {
    return axios.delete('/api/review', {
      params: { work_id: workId }
    })
  }
})
