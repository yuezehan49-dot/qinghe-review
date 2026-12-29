// A change of tab, batch or filter alone does not invalidate another review.
function dataOnly(raw) {
  if (!raw) return raw
  const { view, choice, selected, bi, ...data } = JSON.parse(raw)
  return JSON.stringify(data)
}

export function draftStore(storage, key) {
  let baseline
  function changed() {
    const raw = storage.getItem(key)
    if (raw === baseline) return false
    if (dataOnly(raw) !== dataOnly(baseline)) return true
    baseline = raw
    return false
  }
  return {
    load() {
      baseline = storage.getItem(key)
      return JSON.parse(baseline)
    },
    changed,
    save(data) {
      if (changed()) return false
      const raw = JSON.stringify(data)
      if (raw !== baseline) storage.setItem(key, raw)
      baseline = raw
      return true
    },
  }
}
