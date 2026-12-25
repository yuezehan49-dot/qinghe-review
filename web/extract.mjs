/** Deliberately narrow, offline parser for explicit change notices. All other messages stay visible. */
const explicitRole = /^(?:项目负责人|项目经理|项目主管|项目总监|负责人|PM)(?:[· /：:（(]|$)/i
const uncertainty =
  /希望|争取|尽量|可能|如果|建议|提议|考虑|预计|暂定|最好|能否|尚未|没有批准|未批准|并未|不再|不要|取消|拒绝|不同意|不调整|[？?]/
const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const patterns = [
  ['责任人', /(?:改由|交由|转由|由)\s*([^，。；、：,;：\s]{1,16}?)\s*(?:接手|负责|跟进)(?:[，。；,;]|$)/u],
  [
    '责任人',
    /(?:负责人|经办人)\s*(?:调整为|变更为|改为|定为|为|[：:])\s*([^，。；、：,;\s]{1,16})(?:[，。；,;]|$)/u,
  ],
  [
    '截止日',
    /(?:交付日期|交付日|截止日期|截止日|交付时间|截止时间|交付|截止)\s*(?:调整到|调整至|改到|改为|定在|定为|提前至|延至|延期至|推迟至|变更为|[：:])\s*((?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*[日号]|\d{4}-\d{2}-\d{2})(?:[，。；,;]|$)/u,
  ],
  ['当前安排', /(?:当前安排|进度|任务状态|状态)\s*(?:改为|更新为|调整为|[：:])\s*([^。；;\n]{1,200})/u],
  ['验收条件', /(?:验收条件|验收标准)\s*(?:改为|更新为|调整为|[：:])\s*([^。；;\n]{1,200})/u],
]
export function extract(tasks, chats) {
  const indexes = tasks.map((t) => [
    t,
    new RegExp('(?:^|[^A-Za-z0-9_-])' + quote(t.编号) + '(?![A-Za-z0-9_-])', 'iu'),
  ])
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
    const id = linked[0][0].编号
    if (!explicitRole.test(m.来源) || uncertainty.test(text)) {
      issue('这是已确认的安排，还是请求或进展反馈？请核实后再更新。', id)
      continue
    }
    let found = false
    for (const [field, re] of patterns) {
      for (const match of text.matchAll(new RegExp(re.source, 'gu'))) {
        const value = match[1].trim()
        if (!value || /^(未定|不变|待定|原定|原负责人|不调整)$/.test(value)) continue
        const k = JSON.stringify([id, field])
        if (!groups.has(k)) groups.set(k, { id, field, refs: new Set(), values: new Set() })
        const g = groups.get(k)
        g.refs.add(m.编号)
        g.values.add(value)
        found = true
      }
    }
    if (!found) issue('这条消息是否包含需要写入任务表的变化？请对照原文判断。', id)
  }
  for (const g of groups.values()) {
    const { id, field, values } = g,
      refs = [...g.refs]
    if (values.size > 1) issues.push({ id, refs, question: field + '有多个不同说法，请确认最终安排。' })
    else
      changes.push({
        id,
        field,
        value: [...values][0],
        refs,
        reason: '项目管理角色明确提到了' + field + '的变更，请对照原文确认。',
      })
  }
  const result = { changes, issues }
  return {
    model: '浏览器规则提取',
    mode: '浏览器',
    version: '规则版',
    ms: 0,
    raw: JSON.stringify(result, null, 2),
    result,
  }
}
