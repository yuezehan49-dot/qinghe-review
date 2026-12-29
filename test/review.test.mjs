import assert from 'node:assert/strict'
import test from 'node:test'
import {
  columns,
  messages,
  csvParse,
  csvOut,
  begin,
  project,
  partition,
  pending,
  restore,
  proposals,
  current,
  decide,
  undoDecision,
  supplement,
  summary,
} from '../web/core.mjs'
import { example, samples, sampleMessages } from '../web/demo.mjs'
import { extract } from '../web/extract.mjs'
const tasks = [
  {
    编号: 'Q-1',
    工作项: '预约,管理\n"二期"',
    责任人: '明月',
    当前安排: '排期中',
    截止日: '未定',
    验收条件: '',
  },
]
const message = (内容, 来源 = '项目负责人', 编号 = 'F1') => ({ 编号, 时间: '6 月 3 日 14:00', 来源, 内容 })
const input = [message('Q-1 改由小满接手，交付日调整至 6 月 12 日。')]
function setup() {
  const p = project(tasks)
  begin(p, input, extract(tasks, input))
  return p
}
test('示例由与用户文件相同的提取逻辑生成', () => {
  const p = example()
  assert.deepEqual(p.tasks, samples)
  assert.equal(pending(p), 4)
  assert.equal(current(p).issues.length, 2)
  assert.deepEqual(JSON.parse(current(p).raw), extract(samples, sampleMessages).result)
})
test('UTF-8 BOM、引号、逗号、换行及空字段保留', () => {
  assert.deepEqual(csvParse(csvOut(tasks), columns), tasks)
  assert.deepEqual(csvParse(csvOut(input, messages), messages), input)
})
test('跨列错误和编号冲突被拒绝', () => {
  assert.throws(() => csvParse(csvOut(tasks), messages))
  assert.throws(() => csvParse(csvOut([...tasks, ...tasks]), columns), /重复/)
  assert.throws(() => csvParse(csvOut(tasks) + '"bad', columns), /引号/)
})
test('对公式样式的 CSV 内容加前缀', () => {
  assert.ok(csvOut([{ ...tasks[0], 工作项: '=A1' }]).includes("'=A1"))
})
test('没有批准、带条件、相似编号、重复改派不确定时列为问题', () => {
  for (const rows of [
    [message('Q-1 改由小满接手。', '客户')],
    [message('Q-1 希望改由小满接手。')],
    [message('Q-10 改由小满接手。')],
    [
      ...input.map((m) => ({ ...m, 内容: 'Q-1 改由小满接手。' })),
      message('Q-1 改由程风接手。', '项目经理', 'F2'),
    ],
  ]) {
    const { changes, issues } = extract(tasks, rows).result
    assert.equal(changes.length, 0)
    assert.equal(issues.length, 1)
  }
})
test('同一行的两项变更可以分别确认或否决', () => {
  const p = setup()
  assert.equal(pending(p), 2)
  assert.deepEqual(p.tasks, tasks)
  decide(p, 0, '确认', '明确指派')
  assert.deepEqual(p.tasks, [{ ...tasks[0], 责任人: '小满' }])
  decide(p, 1, '否决', '待补交付细节')
  assert.equal(p.tasks[0].截止日, '未定')
  assert.throws(() => decide(p, 1, '确认', '不应重复执行'))
})
test('修改时必须写理由，保存后可以继续审核', () => {
  const p = setup()
  assert.throws(() => decide(p, 0, '修改后确认', '', '小满（设计）'))
  decide(p, 0, '修改后确认', '标注团队', '小满（设计）')
  assert.equal(pending(p), 1)
  assert.deepEqual(p, restore(JSON.stringify(p)))
  assert.match(summary(p), /修改后确认/)
})
test('撤销确认、修改后确认或否决只恢复该项，仍可重新核对和回放', () => {
  for (const decision of ['确认', '修改后确认', '否决']) {
    const p = setup(),
      item = current(p).items[0]
    decide(p, 1, '确认', '已确定日期')
    const before = structuredClone(p)
    decide(p, 0, decision, '核实交接', '小满（设计）')
    undoDecision(p, item)
    assert.equal(current(p).items[0], item)
    assert.deepEqual(p, before)
    assert.equal(pending(p), 1)
    assert.deepEqual(restore(JSON.stringify(p)), p)
    assert.throws(() => undoDecision(p, item), /已处理/)
    decide(p, 0, '确认', '再次核对')
    assert.deepEqual(restore(JSON.stringify(p)), p)
  }
})
test('拒绝撤销其他批次、复制的建议或实际字段已变化的决定', () => {
  const p = setup(),
    item = current(p).items[0]
  decide(p, 0, '确认', '明确指派')
  assert.throws(() => undoDecision(p, { ...item }), /当前批次/)
  p.tasks[0].责任人 = '小满（设计）'
  assert.throws(() => undoDecision(p, item), /已变化/)
  assert.equal(p.tasks[0].责任人, '小满（设计）')
  p.tasks[0].责任人 = item.final
  decide(p, 1, '确认', '已确定日期')
  const rows = [message('Q-1 进度更新为设计中。', '项目经理', 'F2')]
  begin(p, rows, extract(p.tasks, rows))
  assert.throws(() => undoDecision(p, item), /当前批次/)
  assert.deepEqual(restore(JSON.stringify(p)), p)
})
test('同一字段有后续补充时不可撤销原决定，撤销补充后保留原决定和人工建议', () => {
  const p = setup(),
    item = current(p).items[0]
  decide(p, 0, '确认', '明确指派')
  supplement(p, { ...item, value: '小满（设计）', reason: '补充团队' })
  assert.throws(() => undoDecision(p, item), /后续建议/)
  const before = structuredClone(p)
  decide(p, 2, '否决', '保留原名')
  assert.throws(() => undoDecision(p, item), /后续建议/)
  undoDecision(p, current(p).items[2])
  assert.deepEqual(p, before)
  assert.deepEqual(restore(JSON.stringify(p)), p)
})
test('待核对时不允许处理下一批', () => {
  const p = setup()
  assert.throws(() => begin(p, input, extract(tasks, input)), /先处理/)
})
test('重复跳过、同号冲突拦截、混合批次保留新增', () => {
  const p = setup()
  assert.deepEqual(partition(p, input), { fresh: [], repeated: input })
  assert.throws(() => partition(p, [message('正文有变化')]), /已处理/)
  const more = message('Q-1 当前安排更新为打样。', '项目经理', 'F2')
  assert.deepEqual(partition(p, [...input, more]).fresh, [more])
})
test('人工补录与模型建议都要有真实依据', () => {
  const p = setup(),
    v = { id: 'Q-1', field: '当前安排', value: '准备交接', refs: ['F1'], reason: '已指派新人' }
  for (const patch of [{ field: '编号' }, { refs: [] }, { refs: ['F999'] }, { id: 'Q-11' }]) {
    assert.throws(() => proposals(p.tasks, input, { changes: [{ ...v, ...patch }], issues: [] }))
  }
  supplement(p, v)
  assert.deepEqual(p.tasks, tasks)
  decide(p, 2, '确认', '补充交接信息')
  assert.equal(p.tasks[0].当前安排, v.value)
})
test('第二批继承已确认结果，修改项目快照会导致导入失败', () => {
  const p = setup()
  decide(p, 0, '确认', '已指派')
  decide(p, 1, '确认', '日期确定')
  const rows = [message('Q-1 进度更新为设计中。', '项目经理', 'F2')]
  begin(p, rows, extract(p.tasks, rows))
  assert.equal(current(p).before[0].责任人, '小满')
  assert.deepEqual(p, restore(JSON.stringify(p)))
  p.tasks[0].责任人 = '被改动'
  assert.throws(() => restore(JSON.stringify(p)), /不一致/)
})

test('逆序核对、补录同一字段、撤销重审和跨批跟进可以完整回放', () => {
  const p = setup()
  const first = current(p)
  decide(p, 1, '否决', '日期需另行核实')
  decide(p, 0, '确认', '交接已确定')
  supplement(p, { ...first.items[0], value: '小满（设计）', reason: '补充团队' })
  decide(p, 2, '确认', '团队已核实')
  undoDecision(p, first.items[2])
  assert.deepEqual(restore(JSON.stringify(p)), p)
  decide(p, 2, '修改后确认', '请写团队全名', '小满（设计组）')
  first.issues.push({ id: '', question: '交付时间是否已确定？', refs: ['F1'], manual: true })
  const rows = [message('Q-1 改由程风接手。', '项目经理', 'F2'), message('Q-1 希望周五交付。', '客户', 'F3')]
  begin(p, rows, extract(p.tasks, rows))
  assert.equal(current(p).before[0].责任人, '小满（设计组）')
  decide(p, 0, '确认', '二次交接已确认')
  first.issues[0].answer = '暂未确定'
  current(p).issues[0].answer = '已向项目经理转达期望日期'
  assert.deepEqual(restore(JSON.stringify(p)), p)
})

test('回放时拒绝变更依据、理由、最终值与处理状态错配', () => {
  const p = setup()
  decide(p, 0, '确认', '已指派')
  for (const patch of [
    { refs: ['F2'] },
    { refs: ['F1', 'F1'] },
    { reason: '其他依据' },
    { final: '程风' },
    { at: null },
    { manual: 'true' },
    { manual: true },
    { decision: null },
  ]) {
    const copy = structuredClone(p)
    Object.assign(current(copy).items[0], patch)
    assert.throws(() => restore(JSON.stringify(copy)))
  }
  const pendingCopy = structuredClone(p)
  current(pendingCopy).items[1].final = '6 月 13 日'
  assert.throws(() => restore(JSON.stringify(pendingCopy)), /待确认/)
  decide(p, 1, '否决', '尚未定稿')
  current(p).items[1].final = '6 月 12 日'
  assert.throws(() => restore(JSON.stringify(p)), /最终值/)
})

test('待核实问题调序、缺失或被改写时拒绝错挂跟进', () => {
  const p = project(tasks)
  const rows = [message('Q-1 需要排期吗？'), message('Q-1 已收到样品吗？', '客户', 'F2')]
  begin(p, rows, extract(tasks, rows))
  const { issues } = current(p)
  issues[0].answer = '周一排期'
  issues[1].answer = '尚未收到'
  assert.deepEqual(restore(JSON.stringify(p)), p)
  for (const change of [
    (a) => a.reverse(),
    (a) => a.pop(),
    (a) => a.push({ ...a[0] }),
    (a) => (a[0].id = ''),
    (a) => (a[0].question = '其他问题'),
    (a) => (a[0].refs = ['F2']),
    (a) => (a[0].manual = true),
    (a) => (a[0].answer = {}),
  ]) {
    const copy = structuredClone(p)
    change(current(copy).issues)
    assert.throws(() => restore(JSON.stringify(copy)), /问题|跟进/)
  }
})

test('补录问题必须有明确的人工标记和真实的原文引用', () => {
  const p = setup()
  const issue = { id: 'Q-1', question: '谁来验收？', refs: ['F1'], manual: true }
  current(p).issues.push(issue)
  assert.deepEqual(restore(JSON.stringify(p)), p)
  for (const patch of [
    { manual: 1 },
    { manual: false },
    { id: 0 },
    { refs: ['F2'] },
    { refs: ['F1', 'F1'] },
  ]) {
    const copy = structuredClone(p)
    Object.assign(current(copy).issues[0], patch)
    assert.throws(() => restore(JSON.stringify(copy)), /人工问题/)
  }
})
