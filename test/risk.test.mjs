import assert from 'node:assert/strict'
import test from 'node:test'
import { begin, current, project, supplement } from '../web/core.mjs'
import { example, samples } from '../web/demo.mjs'
import { extract } from '../web/extract.mjs'
import { reviewRisks } from '../web/risk.mjs'

function setup(...texts) {
  const p = project(samples)
  const chats = texts.map((内容, i) => ({
    编号: 'R-' + (i + 1),
    来源: '项目负责人',
    时间: '4 月 5 日',
    内容,
  }))
  begin(p, chats, extract(samples, chats))
  return p
}

test('示例提醒交接、推迟三天和负责人冲突，不修改项目或建议', () => {
  const b = current(example())
  const before = structuredClone(b)
  const risks = [...b.items, ...b.issues].flatMap((x) => reviewRisks(b, x))
  assert.deepEqual(
    risks.map((r) => r.kind),
    ['owner', 'date', 'conflict'],
  )
  assert.match(risks[0].detail, /林夏.*陈屿/)
  assert.deepEqual(risks[0].refs, ['M-01'])
  assert.match(risks[1].title, /推迟 3 天/)
  assert.deepEqual(risks[1].refs, ['M-03'])
  assert.deepEqual(risks[2].refs, ['M-05', 'M-07'])
  assert.match(risks[2].detail, /宋宁.*许晨/)
  assert.ok(!b.items.some((x) => x.id === 'T-027'))
  assert.deepEqual(b, before)
})

test('同字段出现不同安排时展示候选和依据，同一任务的其他字段独立核对', () => {
  const b = current(
    setup(
      'T-024 改由小何接手，截止日改为 4 月 10 日。',
      'T-024 改由小周接手。',
      'T-024 希望由小方负责。',
      'T-025 改由小齐接手。',
    ),
  )
  const [risk] = reviewRisks(
    b,
    b.issues.find((x) => x.question.includes('多个')),
  )
  assert.equal(risk.kind, 'conflict')
  assert.match(risk.title, /责任人/)
  assert.match(risk.detail, /小何.*小周/)
  assert.deepEqual(risk.refs, ['R-1', 'R-2'])
  assert.deepEqual(reviewRisks(b, b.issues[0]), [])
  const [date] = reviewRisks(
    b,
    b.items.find((x) => x.field === '截止日'),
  )
  assert.equal(date.kind, 'date')
  assert.match(date.title, /提前 2 天/)
})

test('新指令再次指定原负责人时保留冲突，不把第二条当作历史描述', () => {
  const b = current(setup('T-024 改由许晨负责。', 'T-024 改由林夏接手。'))
  const [risk] = reviewRisks(b, b.issues[0])
  assert.equal(risk.field, '责任人')
  assert.deepEqual(
    risk.options.map((x) => x.value),
    ['许晨', '林夏'],
  )
})

test('同一条消息也可能有冲突，人工建议在冲突之后提醒交接', () => {
  const p = setup('T-024 改由小周接手。T-024 改由小何接手。')
  const b = current(p)
  const [risk] = reviewRisks(b, b.issues[0])
  assert.match(risk.detail, /小周.*小何/)
  assert.deepEqual(risk.refs, ['R-1'])
  supplement(p, { id: 'T-024', field: '责任人', value: '小周', refs: ['R-1'], reason: '待复核' })
  assert.deepEqual(
    reviewRisks(b, b.items[0]).map((r) => r.kind),
    ['conflict', 'owner'],
  )
})

test('模型候选与明确指令不同，标出两种说法并关联原文', () => {
  const b = current(setup('T-024 改由陈屿接手。', 'T-024 请小周帮忙核对。'))
  const item = b.items[0]
  item.value = '小周'
  item.refs = ['R-2']
  const [risk] = reviewRisks(b, item)
  assert.equal(risk.kind, 'conflict')
  assert.match(risk.detail, /R-1「陈屿」.*建议「小周」/)
  assert.deepEqual(risk.refs, ['R-1', 'R-2'])
})

test('提到原负责人、日期格式差异和同值重复不触发冲突', () => {
  const b = current(
    setup(
      'T-024 原由林夏负责，改由陈屿接手。',
      'T-024 改由陈屿接手，截止日改为 4 月 15 日。',
      'T-024 截止日改为 04月15号。',
    ),
  )
  assert.equal(b.issues.length, 0)
  assert.deepEqual(
    b.items.map((x) => [x.field, x.value, x.refs]),
    [
      ['责任人', '陈屿', ['R-1', 'R-2']],
      ['截止日', '4 月 15 日', ['R-2', 'R-3']],
    ],
  )
  assert.deepEqual(
    b.items.flatMap((x) => reviewRisks(b, x).map((r) => r.kind)),
    ['owner', 'date'],
  )
  const repeat = current(setup('T-024 改由陈屿接手。', 'T-024 改由陈屿接手。'))
  assert.deepEqual(
    reviewRisks(repeat, repeat.items[0]).map((r) => r.kind),
    ['owner'],
  )
})

test('明确的闰年按日历计算，跨年不明、无效日期和模糊文本不猜测天数', () => {
  const b = current(example())
  const date = (old, value) => reviewRisks(b, { ...b.items[1], old, value })
  assert.deepEqual(date('2024-03-01', '2024年3月1号'), [])
  assert.match(date('2024-02-28', '2024年3月1日').at(-1).title, /推迟 2 天/)
  for (const [old, value] of [
    ['12月31日', '1月1日'],
    ['2025-02-29', '2025-03-01'],
    ['下周', '6月12日'],
  ]) {
    const r = date(old, value).at(-1)
    assert.equal(r.kind, 'date')
    assert.doesNotMatch(r.title + r.detail, /\d+ 天/)
  }
})
