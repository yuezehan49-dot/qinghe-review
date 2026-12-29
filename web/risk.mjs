import { readDate, normalized, invalidDate } from './values.mjs'
import { isRetraction } from './retractions.mjs'
import { fields } from './core.mjs'
import { extract } from './extract.mjs'

// A batch's original chats and task snapshot are immutable. Reuse their analysis
// across list rows, but read manual additions and decisions afresh on each call.
const evidence = new WeakMap()
function candidates(batch) {
  if (!evidence.has(batch)) {
    const groups = new Map()
    const { result } = extract(batch.before, batch.chats, ({ id, field, value, ref }) => {
      const key = JSON.stringify([id, field])
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push({ value, refs: [ref] })
    })
    const holds = result.issues.filter((x) => isRetraction(x.question))
    evidence.set(batch, { groups, holds })
  }
  return evidence.get(batch)
}

function conflict(batch, item, field) {
  const { id } = item
  const facts = candidates(batch).groups.get(JSON.stringify([id, field])) || []
  if (item.question && !facts.some((x) => item.refs.includes(x.refs[0]))) return
  const choices = new Map(),
    refs = new Set()
  const suggestions = batch.items.filter((x) => x.id === id && x.field === field && !x.decision)
  for (const x of [...facts, ...suggestions]) {
    const key = normalized(field, x.value)
    if (!choices.has(key)) {
      const value = x.value.length > 32 ? x.value.slice(0, 32) + '…' : x.value
      const source = x.field ? (x.manual ? '人工建议' : '建议') : x.refs[0]
      choices.set(key, { source, value: x.value, summary: source + '「' + value + '」' })
    }
    for (const ref of x.refs) refs.add(ref)
  }
  if (choices.size < 2) return
  const options = [...choices.values()]
  const preview = options
    .slice(0, 3)
    .map((o) => o.summary)
    .join('、')
  return {
    kind: 'conflict',
    field,
    options,
    title: field + '说法冲突',
    detail: preview + (choices.size > 3 ? '等 ' + choices.size + ' 种说法' : '') + '，请核实最终安排。',
    refs: [...refs],
  }
}

function dateRisk(item) {
  const start = readDate(item.old),
    end = readDate(item.value)
  // When years are omitted, only compare dates in the same month. A year
  // boundary or a leap day could otherwise change the direction or duration.
  const comparable =
    start &&
    end &&
    ((start.year && end.year) ||
      (!start.year &&
        !end.year &&
        start.month === end.month &&
        !(start.month === 2 && Math.max(start.day, end.day) === 29)))
  const days = comparable ? (end.time - start.time) / 86400000 : null
  return {
    kind: 'date',
    title: days ? (days > 0 ? '推迟 ' : '提前 ') + Math.abs(days) + ' 天' : '截止日待核实',
    detail: days
      ? '请确认相关人员已知晓新日期，并同步调整后续安排。'
      : '请核实具体的年月日，再同步后续安排。',
    refs: [...item.refs],
  }
}

export function reviewRisks(batch, item) {
  if (!item.id) return []
  const hold = isRetraction(item.question)
    ? item
    : item.field && candidates(batch).holds.find((x) => x.id === item.id && x.question.includes(item.field))
  if (hold)
    return [
      {
        kind: 'hold',
        title: '撤回提醒',
        detail: '请先核对 ' + hold.refs.join('、') + ' 的原话，确认最终决定后再更新。',
        refs: hold.refs,
      },
    ]
  if ((item.field === '截止日' && invalidDate(item.value)) || item.question?.includes('不是有效日期')) {
    return [
      {
        kind: 'invalid',
        title: '日期无效',
        detail: item.question ? '请确认实际截止日，原值会保留。' : '请修改日期或否决这条建议。',
        refs: item.refs,
      },
    ]
  }
  const named = fields.filter((field) => item.question?.includes(field))
  const relevant = item.field ? [item.field] : named.length ? named : fields
  const risks = relevant.map((field) => conflict(batch, item, field)).filter(Boolean)
  if (!item.field || normalized(item.field, item.old) === normalized(item.field, item.value)) return risks
  if (item.field === '截止日') risks.push(dateRisk(item))
  if (item.field === '责任人')
    risks.push({
      kind: 'owner',
      title: '交接提醒',
      detail: item.old
        ? '请确认' + item.old + '已将资料和待办交接给' + item.value + '。'
        : '请确认' + item.value + '已收到任务资料和待办。',
      refs: [...item.refs],
    })
  return risks
}
