import assert from 'node:assert/strict'
import test from 'node:test'
import { matchesReview, relatedChats } from '../web/extract.mjs'

const item = {
  id: 'Q-1',
  field: '截止日',
  old: '未定',
  value: '6 月 12 日',
  final: '6 月 13 日',
  reason: '已获批准',
  note: '补足测试时间',
  refs: ['M-3', 'M-1'],
}
const issue = { id: 'Q-1', question: '谁来验收？', answer: '由周经理负责', refs: ['M-4'] }
const unlinked = { id: '', question: '对应哪个任务？', refs: ['M-6'] }
const batch = {
  before: [{ 编号: 'Q-1', 工作项: '活动\n海报', 责任人: '明月' }],
  items: [item, { id: 'Q-1', refs: ['M-2', 'M-3'] }, { id: 'Q-10', refs: ['M-7'] }],
  issues: [issue, unlinked, { id: '', refs: ['M-8'] }],
  chats: [
    { 编号: 'M-1', 内容: '上线通知', 来源: 'PM · 张三', 时间: '6 月 3 日 14:00' },
    { 编号: 'M-2', 内容: '设计交接' },
    { 编号: 'M-3', 内容: '请预留一个工作日' },
    { 编号: 'M-4', 内容: '验收流程' },
    { 编号: 'M-5', 内容: '请检查（q-1）和 Q-10 的进度。' },
    { 编号: 'M-6', 内容: '请确认归属' },
    { 编号: 'M-7', 内容: 'Q-10、Q-1-2、Q-1_A、XQ-1、X-Q-1、Q-1B' },
    { 编号: 'M-8', 内容: '另一条未归类消息' },
  ],
}

test('相关消息合并同任务引用和完整编号，去重并按原顺序返回原对象', () => {
  const before = structuredClone(batch)
  for (const entry of [item, issue]) {
    const result = relatedChats(batch, entry)
    assert.equal(result.length, 5)
    result.forEach((m, i) => assert.equal(m, batch.chats[i]))
  }
  assert.deepEqual(relatedChats(batch, unlinked), [batch.chats[5]])
  assert.deepEqual(batch, before)
})
test('任务编号中的正则符号按字面匹配', () => {
  const chats = [{ 内容: '任务 A.1+，待确认' }, { 内容: '任务 AB11，待确认' }]
  const result = relatedChats({ ...batch, chats }, { id: 'A.1+', refs: [] })
  assert.deepEqual(result, [chats[0]])
})
test('搜索任务原始信息、建议、最终值、处理理由和所引用的消息，忽略大小写和空白', () => {
  const before = structuredClone(batch)
  for (const query of [
    '',
    ' \t\n',
    'q- 1',
    '活动海报',
    '明 月',
    '截止日',
    '未定',
    '6月12日',
    '6月13日',
    '已获批准',
    '补足测试',
    'm-3',
    '一个工作日',
    'pm·张三',
    '6月3日14:00',
  ]) {
    assert.equal(matchesReview(batch, item, query), true, query)
  }
  assert.deepEqual(batch, before)
})
test('搜索跟进问题和答案，排除同任务下未被当前条目引用的消息', () => {
  assert.equal(matchesReview(batch, issue, '谁来验收'), true)
  assert.equal(matchesReview(batch, issue, '周经理'), true)
  assert.equal(matchesReview(batch, unlinked, '确认归属'), true)
  assert.equal(matchesReview(batch, unlinked, '明月'), false)
  for (const query of ['设计交接', '验收流程', '进度', 'M-4', '周经理']) {
    assert.equal(matchesReview(batch, item, query), false, query)
  }
})
