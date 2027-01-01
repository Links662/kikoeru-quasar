const stableTrackId = /^t-[A-Za-z0-9_-]+$/

const readNonnegativeInteger = (value) => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return null
  const number = Number(value)
  return Number.isSafeInteger(number) && number >= 0 ? number : null
}

export function normalizeRecentPlayback (history) {
  if (!history) return null
  const workId = readNonnegativeInteger(history.work_id)
  if (!workId) return null

  if (history.track_id != null) {
    if (typeof history.track_id !== 'string' || !stableTrackId.test(history.track_id)) return null
    return { ...history, work_id: workId, file_index: null }
  }

  const fileIndex = readNonnegativeInteger(history.file_index)
  if (fileIndex === null) return null
  return { ...history, work_id: workId, track_id: null, file_index: fileIndex }
}

export function resolveRecentPlayback (tree, history) {
  const record = normalizeRecentPlayback(history)
  if (!record || !Array.isArray(tree)) return { status: 'missing' }

  const hash = record.track_id === null ? null : `${record.work_id}/${record.track_id}`
  if (hash === null && (typeof record.file_name !== 'string' || !record.file_name)) return { status: 'missing' }

  let match = null
  const remaining = [tree]
  while (remaining.length > 0) {
    const directory = remaining.pop()
    for (const entry of directory) {
      if (entry.type === 'audio' && (hash === null ? entry.title === record.file_name : entry.hash === hash)) {
        if (match) return { status: 'ambiguous' }
        match = { directory, entry }
      }
      if (Array.isArray(entry.children)) remaining.push(entry.children)
    }
  }

  if (!match) return { status: 'missing' }
  const audio = match.directory.filter(entry => entry.type === 'audio')
  return {
    status: 'ready',
    tracks: audio.map(track => ({ ...track })),
    index: audio.indexOf(match.entry)
  }
}

// Recent cards share one pending selection, so the latest click always wins.
export function createRecentPlaybackRequests () {
  let active = null
  return {
    begin () {
      active?.abort()
      const controller = new AbortController()
      active = controller
      return {
        signal: controller.signal,
        isCurrent: () => active === controller,
        cancel () {
          if (active === controller) active = null
          controller.abort()
        }
      }
    }
  }
}
