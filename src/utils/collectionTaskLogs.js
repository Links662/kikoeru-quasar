const EXCEPTION_RESULTS = new Set(['failed', 'blocked', 'delisted'])

const toTimestamp = value => {
  if (!value) return Date.now()
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? Date.now() : timestamp
}

export const buildLogTimeline = scan => {
  const logsById = new Map()
  const resultLogs = scan.results.map(result => result.log)

  scan.mainLogs.concat(resultLogs).forEach((log) => {
    logsById.set(log.id, log)
  })

  const logs = Array.from(logsById.values()).sort(
    (left, right) => left.id - right.id
  )

  if (scan.message) {
    logs.push({
      id: Number.MAX_SAFE_INTEGER,
      timestamp: toTimestamp(scan.finishedAt),
      level: scan.messageLevel || 'info',
      type: 'summary',
      depth: 0,
      message: scan.message
    })
  }

  return logs
}

export const buildExceptionItems = ({ failedTasks, results }) => {
  const items = failedTasks.map(task => ({
    workId: task.workId,
    result: 'failed',
    logs: task.logs || []
  }))
  const seen = new Set(items.map(item => item.workId))

  for (const result of results) {
    if (!EXCEPTION_RESULTS.has(result.result) || seen.has(result.workId)) {
      continue
    }

    seen.add(result.workId)
    items.push({
      workId: result.workId,
      result: result.result,
      logs: [result.log]
    })
  }

  return items
}

export const getLastLogMessage = (logs = [], fallback = '等待日志...') => (
  logs.length > 0 ? logs[logs.length - 1].message : fallback
)
