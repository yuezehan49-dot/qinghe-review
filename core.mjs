import { invalidDate } from './values.mjs'
export const columns = ['编号', '工作项', '责任人', '当前安排', '截止日', '验收条件']
export const messages = ['编号', '时间', '来源', '内容']
export const fields = ['责任人', '截止日', '当前安排', '验收条件']
export const check = (ok, msg) => {
  if (!ok) throw new Error(msg)
}
const good = (s) => typeof s === 'string' && s.trim() && s.length <= 8000 && !s.includes('\0')
export function validate(rows, keys) {
  check(Array.isArray(rows) && rows.length > 0 && rows.length <= 500, '请提供 1 至 500 行数据。')
  const ids = new Set()
  return rows.map((r, i) => {
    check(
      r && keys.every((k) => typeof r[k] === 'string' && r[k].length <= 8000 && !r[k].includes('\0')),
      `第 ${i + 2} 行格式有误或字段过长。`,
    )
    const out = Object.fromEntries(keys.map((k) => [k, r[k].trim()]))
    check(
      out.编号 && (keys === columns ? out.工作项 : out.内容 && out.来源 && out.时间),
      `第 ${i + 2} 行缺少编号、工作项或聊天信息。`,
    )
    check(!ids.has(out.编号), '同一文件中出现重复编号 ' + out.编号 + '，请核对后重传。')
    ids.add(out.编号)
    return out
  })
}
export function csvParse(src, keys) {
  const s = src.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const rows = []
  let row = [],
    v = '',
    quoted = false,
    after = false
  for (let i = 0; i <= s.length; i++) {
    const c = s[i] ?? '\n'
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        v += '"'
        i++
      } else if (c === '"') {
        quoted = false
        after = true
      } else v += c
    } else if (c === ',' || c === '\n') {
      row.push(v)
      v = ''
      after = false
      if (c === '\n') {
        if (row.some((x) => x.trim())) rows.push(row)
        row = []
      }
    } else if (c === '"' && !v && !after) quoted = true
    else {
      check(!after && c !== '"', 'CSV 引号格式有误，请检查。')
      v += c
    }
  }
  check(!quoted, 'CSV 存在未闭合的引号。')
  const header = rows.shift()?.map((x) => x.trim()) || []
  check(
    header.length === keys.length && keys.every((k) => header.includes(k)),
    '请上传 UTF-8 CSV，列名应为「' + keys.join('、') + '」。',
  )
  return validate(
    rows.map((r, i) => {
      check(r.length === header.length, '第 ' + (i + 2) + ' 行列数有误，请检查英文逗号及引号。')
      return Object.fromEntries(header.map((k, j) => [k, r[j]]))
    }),
    keys,
  )
}
export function csvOut(rows, keys = columns) {
  const cell = (s) => '"' + (/^[\t\r=+@\-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  return (
    '\ufeff' +
    [keys.join(','), ...rows.map((r) => keys.map((k) => cell(r[k])).join(','))].join('\r\n') +
    '\r\n'
  )
}
export const project = (tasks) => ({ schema: 'qinghe/1', tasks: validate(tasks, columns), batches: [] })
export const current = (p) => p.batches.at(-1)
export const pending = (p) => current(p)?.items.filter((x) => !x.decision).length || 0
export function partition(p, chats) {
  const seen = new Map(p.batches.flatMap((b) => b.chats).map((c) => [c.编号, c]))
  const fresh = [],
    repeated = []
  for (const m of chats) {
    const prev = seen.get(m.编号)
    if (!prev) fresh.push(m)
    else {
      check(
        messages.every((k) => prev[k] === m[k]),
        '编号 ' + m.编号 + ' 已处理，但内容、来源或时间有变化。请核对编号，原结果已保留。',
      )
      repeated.push(m)
    }
  }
  return { fresh, repeated }
}
export function proposals(tasks, chats, result) {
  check(
    Array.isArray(result?.changes) && Array.isArray(result?.issues),
    '模型结构错误，需要 changes 和 issues 数组。',
  )
  const items = [],
    issues = [],
    alerts = [],
    ids = new Set(chats.map((c) => c.编号))
  const validRefs = (r) => Array.isArray(r) && r.length > 0 && r.every((x) => ids.has(x))
  for (const x of result.changes) {
    const task = tasks.find((t) => t.编号 === x?.id)
    if (!task || !fields.includes(x.field) || !good(x.value) || !good(x.reason) || !validRefs(x.refs)) {
      alerts.push('已拦截一条字段、内容或证据无效的建议。请核查原始输出。')
      continue
    }
    const { id, field, value, reason, refs } = x
    const old = task[field]
    if (old.replace(/\s/g, '') === value.replace(/\s/g, '')) continue
    if (items.some((i) => i.id === id && i.field === field)) {
      alerts.push(id + ' 的' + field + '有多个候选，已拦截后续项，请核对。')
      continue
    }
    items.push({ id, field, old, value: value.trim(), reason, refs: [...new Set(refs)] })
  }
  for (const x of result.issues) {
    if (!good(x?.question) || !validRefs(x.refs)) {
      alerts.push('已拦截一条缺少有效原文的问题。')
      continue
    }
    issues.push({
      id: tasks.some((t) => t.编号 === x.id) ? x.id : '',
      question: x.question,
      refs: [...new Set(x.refs)],
    })
  }
  check(!alerts.length || items.length + issues.length > 0, '模型未返回可核对的有效证据，请重试。')
  items.sort((a, b) => fields.indexOf(a.field) - fields.indexOf(b.field))
  return { items, issues, alerts }
}
export function begin(p, chats, analysis) {
  check(!pending(p), '请先处理当前批次剩余的建议。')
  const { fresh, repeated } = partition(p, validate(chats, messages))
  check(!repeated.length && fresh.length, '存在已处理消息，请先去重。')
  const { raw, model, mode, version, ms, result } = analysis
  check(
    good(model) && good(version) && good(mode) && typeof raw === 'string' && Number.isFinite(ms),
    '分析信息不完整。',
  )
  const review = proposals(p.tasks, fresh, result)
  p.batches.push({
    time: new Date().toISOString(),
    before: structuredClone(p.tasks),
    chats: fresh,
    model,
    mode,
    version,
    ms,
    raw,
    ...review,
  })
}
function checkDate(field, value) {
  if (field === '截止日' && typeof value === 'string')
    check(!invalidDate(value), '截止日无效，请核实年月日。')
}
export function supplement(p, item) {
  checkDate(item.field, item.value)
  appendSupplement(p, item)
}
function appendSupplement(p, { id, field, value, reason, refs }) {
  const b = current(p)
  const a = proposals(p.tasks, b.chats, { changes: [{ id, field, value, reason, refs }], issues: [] })
  check(a.items.length === 1, '请填写不同的新值、理由并选择原文。')
  check(
    !b.items.some((i) => i.id === id && i.field === field && !i.decision),
    '该字段还有待审建议，请先处理。',
  )
  b.items.push({ ...a.items[0], manual: true })
}
export function decide(p, index, decision, note, newValue) {
  const item = current(p).items[index]
  if (item && decision !== '否决') checkDate(item.field, decision === '确认' ? item.value : newValue)
  recordDecision(p, index, decision, note, newValue)
}
// Replay original decisions even when an older release accepted a date now flagged as invalid.
function recordDecision(p, index, decision, note, newValue) {
  const i = current(p).items[index],
    t = p.tasks.find((x) => x.编号 === i?.id)
  check(t && !i.decision && t[i.field] === i.old, '建议已处理或原值已变化。')
  check(['确认', '修改后确认', '否决'].includes(decision) && good(note), '请记录本次处理理由。')
  const final = decision === '否决' ? i.old : decision === '确认' ? i.value : newValue?.trim()
  if (decision === '修改后确认')
    check(good(final) && final !== i.old && final !== i.value, '请填写与原值和建议不同的内容。')
  t[i.field] = final
  Object.assign(i, { decision, note, final, at: new Date().toISOString() })
}
export function undoDecision(p, item) {
  const items = current(p)?.items || [],
    index = items.indexOf(item)
  check(index >= 0 && item.decision, '只能撤销当前批次已处理的建议。')
  const task = p.tasks.find((t) => t.编号 === item.id)
  check(task && task[item.field] === item.final, '任务字段已变化，无法撤销。')
  check(
    !items.slice(index + 1).some((x) => x.id === item.id && x.field === item.field),
    '该字段已有后续建议，无法撤销。',
  )
  task[item.field] = item.old
  delete item.decision
  delete item.note
  delete item.final
  delete item.at
}

function sameEntry(saved, original, keys) {
  return (
    original &&
    keys.every((k) => saved[k] === original[k]) &&
    Array.isArray(saved.refs) &&
    saved.refs.length === original.refs.length &&
    saved.refs.every((ref, i) => ref === original.refs[i])
  )
}

export function restore(src) {
  const p = JSON.parse(src)
  check(p?.schema === 'qinghe/1' && Array.isArray(p.batches), '请选择青禾导出的项目 JSON。')
  const out = project(p.batches[0]?.before || p.tasks)
  for (const b of p.batches) {
    check(
      typeof b?.raw === 'string' && good(b.time) && Array.isArray(b.items) && Array.isArray(b.issues),
      '项目批次记录不完整。',
    )
    check(JSON.stringify(out.tasks) === JSON.stringify(b.before), '批次衔接异常，请重新导出。')
    begin(out, b.chats, {
      ...b,
      result: JSON.parse(
        b.raw
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/, ''),
      ),
    })
    const fresh = current(out)
    fresh.time = b.time
    const originalCount = fresh.items.length
    for (const [j, x] of b.items.entries()) {
      check(x && x.manual === (j < originalCount ? undefined : true), '建议来源与原始记录不一致。')
      if (x.manual === true) appendSupplement(out, x)
      const y = fresh.items[j]
      check(sameEntry(x, y, ['id', 'field', 'value', 'old', 'reason']), '核对记录与原始建议不一致。')
      if (x.decision !== undefined) {
        check(typeof x.final === 'string' && good(x.at), '已处理的建议缺少最终值或处理时间。')
        recordDecision(out, j, x.decision, x.note, x.final)
        check(y.final === x.final, '最终值与核对决定不一致。')
        y.at = x.at
      } else {
        check(
          x.note === undefined && x.final === undefined && x.at === undefined,
          '待确认的建议中存在未关联的处理记录。',
        )
      }
    }
    check(b.items.length === fresh.items.length, '建议记录缺失。')
    // Bind a follow-up to its original task, question and evidence before restoring its answer.
    check(b.issues.length >= fresh.issues.length, '待核实问题记录缺失。')
    for (const [j, q] of b.issues.entries()) {
      if (j < fresh.issues.length) {
        check(
          q && q.manual === undefined && sameEntry(q, fresh.issues[j], ['id', 'question']),
          '待核实问题与原始记录不一致。',
        )
      } else {
        check(
          q?.manual === true &&
            (q.id === '' || out.tasks.some((t) => t.编号 === q.id)) &&
            good(q.question) &&
            Array.isArray(q.refs) &&
            q.refs.length &&
            new Set(q.refs).size === q.refs.length &&
            q.refs.every((id) => fresh.chats.some((m) => m.编号 === id)),
          '人工问题的来源、任务或原文无效。',
        )
        fresh.issues.push({ id: q.id, question: q.question, refs: q.refs, manual: true })
      }
      if (q.answer !== undefined) {
        check(good(q.answer), '跟进记录无效。')
        fresh.issues[j].answer = q.answer
      }
    }
  }
  check(JSON.stringify(p.tasks) === JSON.stringify(out.tasks), '任务表与已确认的变更不一致。')
  return out
}
export function summary(p) {
  const lines = [
    '# 青禾协作 · 任务变更说明',
    '',
    `保留 ${p.tasks.length} 项任务，累计 ${p.batches.length} 批。仅确认和修改后确认会写入。`,
  ]
  const safe = (x) => String(x).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replace(/\n/g, ' ')
  for (const [j, b] of p.batches.entries()) {
    lines.push(
      '',
      `## 第 ${j + 1} 批 · ${b.chats[0].编号} 至 ${b.chats.at(-1).编号}`,
      '',
      `${b.mode} / ${b.model} / ${b.version} · ${b.time}`,
      '',
    )
    for (const i of b.items) {
      lines.push(
        `- **${i.id} · ${i.field}**（${i.decision || '待审'}）原值「${i.old}」，${i.manual ? '人工补充' : '模型建议'}「${i.value}」，本次保存「${i.final ?? i.old}」。`,
        `  - ${i.refs.join('、')} · ${i.reason}`,
        `  - 核对意见　${i.note || '尚未决定，保留原值'}`,
      )
    }
    if (!b.items.length) lines.push('没有字段变更。')
    lines.push(
      '',
      '### 待核实与跟进',
      '',
      ...b.issues.map(
        (q) =>
          `- ${q.manual ? '人工补充 · ' : ''}${q.id || '未关联'}（${q.refs.join('、')}）${q.question}　${q.answer ? '处理记录 · ' + q.answer : '待核实'}`,
      ),
      ...b.alerts.map((a) => '- ' + a),
    )
    if (!b.issues.length) lines.push('本批无新增问题。')
    lines.push(
      '',
      '### 消息原文',
      '',
      ...b.chats.map((m) => `- ${m.编号} · ${m.时间} · ${m.来源}　${m.内容}`),
    )
  }
  return lines.map(safe).join('\n') + '\n'
}
