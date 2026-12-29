import { readDate, normalized, invalidDate } from './values.mjs'
import { reconcileRetractions } from './retractions.mjs'

/** Deliberately narrow, offline parser for explicit change notices. All other messages stay visible. */
const explicitRole = /^(?:项目负责人|项目经理|项目主管|项目总监|负责人|PM)(?:[· /：:（(]|$)/i
const uncertainty =
  /希望|争取|尽量|可能|如果|建议|提议|考虑|预计|暂定|最好|能否|是否|可否|请问|能不能|行不行|谁|哪位|[吗么呢][。！!，,\s]*$|[？?]/
const unconfirmed =
  /尚未|并未|(?:等|待)(?:批准|审批|核实|确认|定夺)|(?:没有|未|不予|还没)(?:获|获得|得到|通过)?(?:批准|审批|确认|通过|同意)|撤回|撤销|收回|作废|取消|拒绝|不同意|暂缓|暂不|不再|不要|请勿|不调整|不打算|(?:不|不是|不用|不能|不必|未|无需|勿|别)\s*(?:再)?(?:改由|交由|转由|由|改为|调整|变更|延期|推迟|提前|改期|负责|接手)/
const historical =
  /(?:原|原来|原本|之前|此前|先前|最初|原定|曾经?|当时|上次|以前|过去|昨天|昨日|上周|上月|历史记录)(?:的|是|[：:])?\s*$/
const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const taskPattern = (id) => new RegExp('(?:^|[^A-Za-z0-9_-])' + quote(id) + '(?![A-Za-z0-9_-])', 'iu')
// Only split free text at a new instruction. Commas inside a description are data.
const nextInstruction =
  /[，,]\s*(?=(?:(?:现在?|今天|今日|同时|并且|并|再)\s*)?(?:改由|交由|转由|由[^，,\s]{1,16}(?:接手|负责|跟进)|(?:负责人|责任人|经办人|交付日期|交付日|截止日期|截止日|交付时间|截止时间|交付|截止|当前安排|进度|任务状态|状态|验收条件|验收标准)\s*(?:调整|更新|变更|改为|改到|定在|定为|提前|延至|延期|推迟|不变|为|[：:])))/gu
const patterns = [
  ['责任人', /(?:改由|交由|转由|由)\s*([^，、：,:\s]{1,16}?)\s*(?:接手|负责|跟进)\s*(?=[，,]|$)/u],
  [
    '责任人',
    /(?:负责人|责任人|经办人)\s*(?:调整为|变更为|改为|定为|为|[：:])\s*(?!由[^，,\s]{1,16}(?:接手|负责|跟进))([^，、：,:\s]{1,16}?)\s*(?:接手|负责|跟进)?\s*(?=[，,]|$)/u,
  ],
  [
    '截止日',
    /(?:交付日期|交付日|截止日期|截止日|交付时间|截止时间|交付|截止)\s*(?:(?:调整|提前|延期|推迟)[到至为]|改到|改为|定在|定为|延至|变更为|[：:])\s*([^，,]{1,60})(?=[，,]|$)/u,
  ],
  ['当前安排', /(?:当前安排|进度|任务状态|状态)\s*(?:改为|更新为|调整为|[：:])\s*(.{1,200})$/u],
  ['验收条件', /(?:验收条件|验收标准)\s*(?:改为|更新为|调整为|[：:])\s*(.{1,200})$/u],
]
export function extract(tasks, chats, onCandidate) {
  const indexes = tasks.map((t) => [t, taskPattern(t.编号)])
  const linkedMessages = new Map()
  const changes = [],
    issues = [],
    groups = new Map()
  for (const m of chats) {
    const text = m.内容.trim()
    const linked = indexes.filter(([, re]) => re.test(text))
    const issue = (question, id = '') => issues.push({ id, question, refs: [m.编号] })
    if (linked.length !== 1) {
      issue(
        linked.length
          ? '一条消息提到了多个任务，分别需要更新什么？'
          : '这条消息对应哪个任务？请核实编号和具体变化。',
      )
      continue
    }
    const task = linked[0][0],
      id = task.编号
    const manager = explicitRole.test(m.来源)
    if (manager) linkedMessages.set(m.编号, id)
    if (!manager || uncertainty.test(text) || unconfirmed.test(text)) {
      issue('这是已确认的安排，还是请求或进展反馈？请核实后再更新。', id)
      continue
    }
    let found = false
    const clauses = text
      .replace(/(接手|负责|跟进)(?=现在?(?:改由|交由|转由))/gu, '$1，')
      .replace(nextInstruction, '\n')
      .split(/[。！!；;\r\n]+|\.(?=\s|$)/u)
    for (const clause of clauses) {
      for (const [field, re] of patterns) {
        for (const match of clause.matchAll(new RegExp(re.source, 'gu'))) {
          if (historical.test(clause.slice(0, match.index))) continue
          const value = match[1].trim()
          if (!value || /^(未定|待定|原定|原负责人|不调整|维持原状|照旧)$|不变$/.test(value)) continue
          if (field === '责任人' && /或|[/／]|共同|一起|改由|交由|转由/.test(value)) continue
          if (field === '截止日' && !readDate(value)) {
            issue(
              invalidDate(value)
                ? '截止日「' + value + '」不是有效日期，请核实年月日。'
                : '截止日「' + value + '」不够明确，请核实具体日期。',
              id,
            )
            found = true
            continue
          }
          const k = JSON.stringify([id, field])
          if (!groups.has(k))
            groups.set(k, { id, field, old: task[field], refs: new Set(), values: new Map() })
          const g = groups.get(k)
          g.refs.add(m.编号)
          const key = normalized(field, value)
          if (!g.values.has(key)) g.values.set(key, value)
          onCandidate?.({ id, field, value, ref: m.编号 })
          found = true
        }
      }
    }
    if (!found) issue('这条消息是否包含需要写入任务表的变化？请对照原文判断。', id)
  }
  for (const g of groups.values()) {
    const { id, field, values } = g,
      refs = [...g.refs]
    if (values.size > 1) issues.push({ id, refs, question: field + '有多个不同说法，请确认最终安排。' })
    else if (!values.has(normalized(field, g.old ?? '')))
      changes.push({
        id,
        field,
        value: values.values().next().value,
        refs,
        reason: '项目管理角色明确提到了' + field + '的变更，请对照原文确认。',
      })
  }
  const result = reconcileRetractions(chats, linkedMessages, changes, issues)
  return {
    model: '浏览器规则提取',
    mode: '浏览器',
    version: '规则版',
    ms: 0,
    raw: JSON.stringify(result, null, 2),
    result,
  }
}

export function relatedChats(batch, item) {
  const refs = new Set(item.refs)
  if (!item.id) return batch.chats.filter((m) => refs.has(m.编号))
  const pattern = taskPattern(item.id)
  for (const other of [...batch.items, ...batch.issues]) {
    if (other.id !== item.id) continue
    for (const ref of other.refs) refs.add(ref)
  }
  return batch.chats.filter((m) => refs.has(m.编号) || pattern.test(m.内容))
}

const normalize = (value) => (value ?? '').replace(/\s+/gu, '').toLowerCase()
export function matchesReview(batch, item, query) {
  const term = normalize(query)
  if (!term) return true
  const task = batch.before.find((t) => t.编号 === item.id)
  const matches = (value) => normalize(value).includes(term)
  const fields = [
    item.id,
    task?.工作项,
    task?.责任人,
    item.field,
    item.old,
    item.value,
    item.final,
    item.reason,
    item.question,
    item.answer,
    item.note,
  ]
  if (fields.some(matches)) return true
  const refs = new Set(item.refs)
  return batch.chats.some((m) => refs.has(m.编号) && [m.编号, m.内容, m.来源, m.时间].some(matches))
}
