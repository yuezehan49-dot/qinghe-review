import test from 'node:test'
import assert from 'node:assert/strict'
import { draftStore } from '../web/draft.mjs'
import { samples } from '../web/demo.mjs'
import { begin, current, project, decide, restore, supplement } from '../web/core.mjs'
import { extract } from '../web/extract.mjs'
import { reviewRisks } from '../web/risk.mjs'

function run(...lines) {
  const chats = lines.map((line, i) => ({
    编号: 'M' + i,
    来源: '项目经理 · 方珂',
    时间: '4月8日',
    ...(typeof line === 'string' ? { 内容: line } : line),
  }))
  const p = project(samples)
  begin(p, chats, extract(samples, chats))
  return p
}

test('撤回指令保留两条证据，已明确的其他字段和其他任务仍可核对', () => {
  const p = run('T-024 改由陈屿接手，截止日改为4月16日。', 'T-025 改由宋宁接手。', 'T-024 负责人不变。')
  const b = current(p)
  assert.deepEqual(
    b.items.map((x) => [x.id, x.field]),
    [
      ['T-025', '责任人'],
      ['T-024', '截止日'],
    ],
  )
  assert.deepEqual(
    b.issues.map((x) => x.refs),
    [['M0', 'M2']],
  )
  assert.equal(reviewRisks(b, b.issues[0])[0].kind, 'hold')
  assert.deepEqual(restore(JSON.stringify(p)), p)
  assert.equal(p.tasks[0].责任人, '林夏')
})

test('“撤回上一条”按原文顺序限定在上一条，同一任务更早的改期保留', () => {
  for (const last of ['撤回上一条。', 'T-024 上条作废。', 'T-024 撤回上一条，暂不改由许晨接手。']) {
    const b = current(run('T-024 截止日改为4月16日。', 'T-024 改由许晨接手。', last))
    assert.deepEqual(
      b.items.map((x) => x.field),
      ['截止日'],
    )
    assert.deepEqual(
      b.issues.map((x) => x.refs),
      [['M1', 'M2']],
    )
  }
})

test('先说不变后明确调整、问句和其他来源的无编号撤回不会撤销当前任务', () => {
  const b = current(
    run(
      'T-024 负责人不变。',
      'T-024 改由小周接手。',
      { 来源: '项目经理 · 另一人', 内容: '撤回上一条。' },
      'T-024 是否撤回此次交接？',
    ),
  )
  assert.equal(b.items[0].value, '小周')
  assert.equal(
    b.issues.some((x) => x.question.includes('可能已撤回')),
    false,
  )
})

test('人工补充已撤回的变更时仍会提示，多个相互矛盾的指令撤回后不会直接写入', () => {
  const p = run('T-024 改由小周接手。', 'T-024 改由许晨接手。', 'T-024 撤销改派。')
  const b = current(p)
  assert.equal(b.items.length, 0)
  assert.deepEqual(b.issues[0].refs, ['M0', 'M1', 'M2'])
  supplement(p, { id: 'T-024', field: '责任人', value: '许晨', reason: '已再次核实', refs: ['M1'] })
  assert.equal(reviewRisks(b, b.items[0])[0].kind, 'hold')
})

test('无效日期不可补录、确认或改写；旧项目仍可回放，新建议可否决', () => {
  const p = run('T-024 截止日改为2025-02-29。'),
    b = current(p)
  assert.equal(reviewRisks(b, b.issues[0])[0].kind, 'invalid')
  const change = { id: 'T-024', field: '截止日', value: '2025-02-29', refs: ['M0'], reason: '核对日期' }
  assert.throws(() => supplement(p, change), /无效/)
  const legacy = project(samples),
    result = { changes: [change], issues: [] }
  begin(legacy, b.chats, { ...b, raw: JSON.stringify(result), result })
  assert.throws(() => decide(legacy, 0, '确认', '尝试写入'), /无效/)
  assert.throws(() => decide(legacy, 0, '修改后确认', '尝试改写', '4月31日'), /无效/)
  const past = structuredClone(legacy)
  Object.assign(current(past).items[0], {
    decision: '确认',
    at: new Date().toISOString(),
    final: change.value,
    note: '早期记录',
  })
  past.tasks[0].截止日 = change.value
  assert.deepEqual(restore(JSON.stringify(past)), past)
  decide(legacy, 0, '否决', '日期无效')
  assert.equal(legacy.tasks[0].截止日, '4 月 12 日')
})

test('同一项目切换视图不构成冲突，旧页不能覆盖已确认的草稿', () => {
  const store = new Map()
  const open = () =>
    draftStore({ getItem: (key) => store.get(key) ?? null, setItem: (k, v) => store.set(k, v) }, 'test')
  const a = open(),
    b = open()
  assert.equal(a.load(), null)
  const original = { p: run('T-024 改由小周接手。'), view: 'review' }
  assert.ok(a.save(original))
  const old = b.load()
  assert.ok(a.save({ ...original, view: 'history', selected: 2, choice: 'all' }))
  assert.equal(b.changed(), false)
  decide(original.p, 0, '确认', '明确交接')
  assert.ok(a.save(original))
  assert.equal(b.changed(), true)
  assert.equal(b.save({ ...old, view: 'tasks' }), false)
  assert.equal(b.load().p.tasks[0].责任人, '小周')
})
