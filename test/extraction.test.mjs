import assert from 'node:assert/strict'
import test from 'node:test'
import { extract } from '../web/extract.mjs'
import { samples } from '../web/demo.mjs'

const messages = (lines) =>
  lines.map((line, i) => ({
    编号: 'M-' + (i + 1),
    来源: '项目经理 · 方珂',
    时间: '4月8日',
    内容: 'T-024 ' + line,
  }))
const parse = (...lines) => extract(samples, messages(lines)).result

test('否定、询问、暂缓和历史陈述不能成为确认建议或风险候选', () => {
  for (const line of [
    '不由许晨负责。',
    '请勿改由许晨接手。',
    '暂不改由许晨接手。',
    '撤回改由许晨接手的安排。',
    '改由许晨接手，尚未确认。',
    '改由许晨接手，待审批。',
    '改由许晨接手，未得到批准。',
    '改由许晨接手，等批准后实施。',
    '不打算改由许晨接手。',
    '请问是否由许晨负责。',
    '改由谁负责。',
    '改由许晨或宋宁负责。',
    '改由许晨和宋宁共同负责。',
    '负责人保持不变。',
    '当前安排改为原方案不变。',
    '历史记录：由许晨接手。',
    '原负责人为许晨。',
    '之前由许晨负责。',
    '原截止日为 4 月 10 日。',
    '之前截止日改为 4 月 10 日。',
  ]) {
    const candidates = []
    const { changes, issues } = extract(samples, messages([line]), (x) => candidates.push(x)).result
    assert.deepEqual(changes, [], line)
    assert.deepEqual(candidates, [], line)
    assert.equal(issues.length, 1, line)
    assert.deepEqual(issues[0].refs, ['M-1'])
  }
})
test('只保留明确的新安排，旧负责人和历史交付日期不参与冲突判断', () => {
  for (const line of [
    '原由林夏负责现改由陈屿接手。',
    '原由许晨负责，现改由陈屿接手。',
    '昨天由许晨负责，今天改由陈屿接手。',
    '之前由许晨负责，现在由陈屿跟进。',
    '负责人改为由陈屿负责。',
    '责任人改为陈屿。',
    '原负责人为许晨，负责人改为陈屿接手。',
    '原截止日改为4月8日；改由陈屿负责，交付时间不变。',
  ]) {
    const { changes, issues } = parse(line)
    assert.deepEqual(issues, [], line)
    assert.deepEqual(
      changes.map((x) => [x.field, x.value]),
      [['责任人', '陈屿']],
      line,
    )
  }
})
test('中文及英文标点与换行分隔多项指令，描述中的普通逗号和小数点保留', () => {
  for (const boundary of ['，', ', ', '；', '; ', '\r\n', '。', '. ']) {
    const { changes, issues } = parse(
      [
        '当前安排更新为报价已确认，等待打样',
        '验收条件改为提交2.0版, 保留源文件',
        '截止日改为4月15日',
        '负责人改为陈屿负责.',
      ].join(boundary),
    )
    assert.deepEqual(issues, [])
    assert.deepEqual(
      Object.fromEntries(changes.map((x) => [x.field, x.value])),
      {
        当前安排: '报价已确认，等待打样',
        验收条件: '提交2.0版, 保留源文件',
        截止日: '4月15日',
        责任人: '陈屿',
      },
      boundary,
    )
    assert.ok(changes.every((x) => x.refs.length === 1 && x.refs[0] === 'M-1'))
  }
})
test('同字段多次改派仍需核实，每条来源仅出现一次', () => {
  const { changes, issues } = parse('改由陈屿负责，T-024 改由许晨负责。', '改由顾南跟进。', '改由陈屿跟进。')
  assert.deepEqual(changes, [])
  assert.equal(issues.length, 1)
  assert.deepEqual(issues[0].refs, ['M-1', 'M-2', 'M-3'])
})
test('相同日期和空白变体合并证据，等同于原值时省去建议', () => {
  const { changes, issues } = parse(
    '截止日改为2024-02-29。',
    '截止日调整至 2024 年 2 月 29 号。',
    '截止日改为2024年02月29日。',
  )
  assert.deepEqual(issues, [])
  assert.deepEqual(
    changes.map((x) => [x.value, x.refs]),
    [['2024-02-29', ['M-1', 'M-2', 'M-3']]],
  )
  assert.deepEqual(parse('截止日改为04月12号。'), { changes: [], issues: [] })
  const repeated = parse('验收标准改为交付 2 张海报。', '验收标准改为交付2张海报。')
  assert.deepEqual(
    repeated.changes.map((x) => x.refs),
    [['M-1', 'M-2']],
  )
})
test('不合法或模糊的截止日期列为待核实，同条中的其他明确字段仍可核对', () => {
  for (const date of ['2025-02-29', '2026年2月30日', '13月45日', '4月31号', '2024-00-01', '下周三']) {
    const { changes, issues } = parse('当前安排改为打样，截止日改为' + date + '。')
    assert.deepEqual(
      changes.map((x) => [x.field, x.value]),
      [['当前安排', '打样']],
    )
    assert.equal(issues.length, 1)
    assert.ok(issues[0].question.includes(date))
    assert.deepEqual(issues[0].refs, ['M-1'])
  }
})
