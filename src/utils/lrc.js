const LEADING_TIME = /^\[((?:\d+:)?\d+:\d{1,2})(?:\.(\d+))?\]/

// The playback parser reads one timestamp per line and expects milliseconds.
export function normalizeLrc (lyrics) {
  return lyrics.split(/\r\n|\n|\r/).map(line => {
    const timestamps = []
    let text = line.trimStart()
    let match
    while ((match = LEADING_TIME.exec(text))) {
      const milliseconds = (match[2] || '').slice(0, 3).padEnd(3, '0')
      timestamps.push(`[${match[1]}.${milliseconds}]`)
      text = text.slice(match[0].length).trimStart()
    }
    // Leave metadata (notably [offset:...]) and un-timed lines intact.
    return timestamps.length ? timestamps.map(timestamp => timestamp + text).join('\n') : line
  }).join('\n')
}
