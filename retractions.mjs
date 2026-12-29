import { fields } from './core.mjs'

// Only use messages explicitly tied to one task by the parser. A bare
// "撤回上一条" is linked only to an adjacent same-sender instruction.
const withdrawal =
  /撤回|撤销|作废|收回|取消(?:上|刚|原|这|该|改|交|转|安排|变更|调整)|(?:暂不|不再|请勿|不要|不用|无需|不)(?:改|变更|调整|转由|交由|由|延期|推迟|提前|换)|(?:保持|维持|沿用)原|不变/
const fieldNames = {
  责任人: /责任人|负责人|经办人|接手|交接|改派|指派|换人|由.+(?:负责|跟进)/,
  截止日: /截止|日期|交付时间|交付日|改期|延期|推迟|提前|时间|排期/,
  当前安排: /当前安排|进度|状态/,
  验收条件: /验收|标准/,
}
const holdPrefix = '指令可能已撤回'
export const isRetraction = (question) => question?.startsWith(holdPrefix)

export function reconcileRetractions(chats, linked, changes, issues) {
  const notices = []
  const order = new Map(chats.map((m, i) => [m.编号, i]))
  for (const [index, m] of chats.entries()) {
    const prev = chats[index - 1]
    let id = linked.get(m.编号)
    if (
      !id &&
      prev?.来源 === m.来源 &&
      /^(?:请)?(?:撤回上一条|上一条作废|上条作废|撤回上条)[。！!\s]*$/u.test(m.内容.trim())
    ) {
      id = linked.get(prev.编号)
    }
    if (!id) continue
    for (const clause of m.内容.split(/[，,。；;！!\n]/)) {
      if (!withdrawal.test(clause) || /[？?]|是否|能否|希望|如果|建议/.test(m.内容)) continue
      const scope = fields.filter((f) => fieldNames[f].test(clause))
      if (!scope.length && !/撤回|撤销|作废|收回|取消|(?:保持|维持|沿用)原|暂不调整/.test(clause)) continue
      const adjacent = /上(?:一)?条/.test(clause)
      if (adjacent && linked.get(prev?.编号) !== id) continue
      notices.push({ id, ref: m.编号, scope, index, target: adjacent ? prev.编号 : null })
    }
  }
  if (!notices.length) return { changes, issues }
  const merged = new Set(),
    holds = []
  function keep(item) {
    const field = item.field ?? fields.find((f) => item.question === f + '有多个不同说法，请确认最终安排。')
    if (!field) return true
    const found = notices.filter(
      (n) =>
        n.id === item.id &&
        (!n.scope.length || n.scope.includes(field)) &&
        item.refs.some((ref) => (n.target ? ref === n.target : order.get(ref) < n.index)),
    )
    if (!found.length) return true
    const refs = new Set(item.refs)
    for (const n of found) {
      refs.add(n.ref)
      merged.add(n.ref)
    }
    holds.push({
      id: item.id,
      question: holdPrefix + '，请核实' + field + '是否仍要变更。',
      refs: chats.filter((c) => refs.has(c.编号)).map((c) => c.编号),
    })
    return false
  }
  const kept = changes.filter(keep)
  const remaining = issues
    .filter(keep)
    .filter(
      (x) => x.refs.length !== 1 || !merged.has(x.refs[0]) || !/^(?:这是已确认|这条消息)/.test(x.question),
    )
  return { changes: kept, issues: [...remaining, ...holds] }
}
