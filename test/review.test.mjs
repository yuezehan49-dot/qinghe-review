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
