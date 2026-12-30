// 个人设置（每账号一份）的默认值与合法范围。
// 后端 GET/PUT /api/credentials/settings 使用同一组键和范围，前端表单校验也以此为准。
export const DEFAULT_USER_SETTINGS = Object.freeze({
  pageSize: 12,
  listPageSize: 50,
  recentCount: 20,
  rewindSeekTime: 5,
  forwardSeekTime: 30
})

export const USER_SETTING_LIMITS = Object.freeze({
  pageSize: { min: 1, max: 100 },
  listPageSize: { min: 1, max: 200 },
  recentCount: { min: 1, max: 100 },
  rewindSeekTime: { min: 1, max: 60 },
  forwardSeekTime: { min: 1, max: 300 }
})

export function isValidUserSetting (key, value) {
  const limit = USER_SETTING_LIMITS[key]
  if (!limit) return false

  const number = Number(value)
  return Number.isInteger(number) && number >= limit.min && number <= limit.max
}

// 把后端返回（或本地表单）的设置收敛成固定五个字段；
// 缺失、非数字或越界的值回退到后端同样的缺省值，避免坏数据直接写进 store。
export function normalizeUserSettings (raw) {
  const source = raw && typeof raw === 'object' ? raw : {}
  const settings = {}

  Object.keys(DEFAULT_USER_SETTINGS).forEach((key) => {
    settings[key] = isValidUserSetting(key, source[key])
      ? Number(source[key])
      : DEFAULT_USER_SETTINGS[key]
  })

  return settings
}
