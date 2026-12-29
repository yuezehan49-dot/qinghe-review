const compact = (text) => text.replace(/\s+/gu, '')
export function readDate(value) {
  const text = compact(value)
  const m =
    /^(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]$/.exec(text) || /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text)
  if (!m) return null
  const year = m[1] ? Number(m[1]) : null,
    month = Number(m[2]),
    day = Number(m[3])
  if (year !== null && year < 100) return null
  const time = Date.UTC(year ?? 2000, month - 1, day)
  const date = new Date(time)
  if (date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return null
  return { year, month, day, time }
}

export function normalized(field, value) {
  const date = field === '截止日' && readDate(value)
  return date ? [date.year, date.month, date.day].join('-') : compact(value)
}

export function invalidDate(value) {
  const text = compact(value)
  return /^(?:(?:\d{4}年)?\d+月\d+[日号]|\d{4}-\d+-\d+)$/.test(text) && !readDate(text)
}
