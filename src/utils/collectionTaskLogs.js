const dedupeLogs = logs => Array.from(
  new Map(
    logs
      .filter(Boolean)
      .map(log => [log.id, log])
  ).values()
).sort((left, right) => left.id - right.id)

const taskLogs = tasks => (
  (Array.isArray(tasks) ? tasks : [])
    .flatMap(task => Array.isArray(task.logs) ? task.logs : [])
)

export const buildGlobalLogTimeline = scan => {
  if (!scan) return []
  return dedupeLogs(scan.mainLogs)
}

export const buildWorkLogGroups = scan => {
  if (!scan) return []

  const groups = new Map()
  const ensureGroup = workId => {
    const id = Number(workId)
    if (!groups.has(id)) {
      groups.set(id, {
        workId: id,
        status: 'processing',
        count: null,
        logs: []
      })
    }
    return groups.get(id)
  }

  for (const task of scan.tasks) {
    const group = ensureGroup(task.workId)
    group.logs.push(...taskLogs([task]))
  }

  for (const task of scan.failedTasks) {
    const group = ensureGroup(task.workId)
    group.status = 'failed'
    group.logs.push(...taskLogs([task]))
  }

  for (const task of scan.completedTasks) {
    const group = ensureGroup(task.workId)
    group.status = task.result || 'completed'
    group.logs.push(...taskLogs([task]))
  }

  for (const result of scan.results) {
    const group = ensureGroup(result.workId)
    group.status = result.result
    group.count = result.count
    if (result.log) group.logs.push(result.log)
  }

  return Array.from(groups.values())
    .map(group => ({
      ...group,
      logs: dedupeLogs(group.logs)
    }))
    .sort((left, right) => {
      const leftActive = left.status === 'processing' ? 0 : 1
      const rightActive = right.status === 'processing' ? 0 : 1
      return leftActive - rightActive || left.workId - right.workId
    })
}

export const getLastLogMessage = (logs = [], fallback = '等待日志...') => (
  logs.length > 0 ? logs[logs.length - 1].message : fallback
)
