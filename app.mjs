import {
  columns,
  messages,
  fields,
  check,
  project,
  partition,
  csvParse,
  csvOut,
  begin,
  supplement,
  decide,
  undoDecision,
  restore,
  summary,
  current,
  pending,
} from './core.mjs'
const $ = (s) => document.querySelector(s),
  root = $('#root'),
  modal = $('#modal')
import { example, sampleMessages, samples } from './demo.mjs'
import { extract, relatedChats, matchesReview } from './extract.mjs'
import { draftStore } from './draft.mjs'
import { normalized } from './values.mjs'
import { reviewRisks } from './risk.mjs'
const online = !document.querySelector('meta[name="local-app"]')
let sample = false,
  engine = 'browser'
const icons = {
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l4 2',
  alert: 'M10.3 4.3a2 2 0 0 1 3.4 0l8 14A1.8 1.8 0 0 1 20 21H4a1.8 1.8 0 0 1-1.7-2.7zM12 9v5m0 3v.2',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0zM16 16l5 5',
  layers: 'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
  more: 'M5 12h.5m6 0h.5m6 0h.5',
  checklist: 'M8 5H5v16h14V5h-3M9 3h6v4H9zM8 13l3 3 5-5',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21a8 7 0 0 1 16 0',
  date: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M8 3v4m8-4v4M3 10h18M8 15h3',
  flag: 'M5 21V4m0 1c4-6 10 5 15 0v10c-6 4-9-6-15 0',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 11v5m0-9v.4',
  chevron: 'M9 5l7 7-7 7',
  settings: 'M4 7h5m5 0h6M4 17h10m5 0h1M9 5h5v4H9zm5 10h5v4h-5z',
  down: 'M6 9l6 6 6-6',
  back: 'M10 5l-7 7 7 7M3 12h18',
  right: 'M5 12h14m-6-6 6 6-6 6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  up: 'M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4',
  ai: 'M10 4C9 10 8 11 2 12c6 1 7 2 8 8 1-6 2-7 8-8-6-1-7-2-8-8ZM19 2v6m-3-3h6m-3 11v5m-2.5-2.5h5',
  table: 'M3 5h18v14H3zM3 10h18M3 14.5h18M9 10v9',
  chat: 'M4 4h16v13H9l-5 4zM8 9h8m-8 4h5',
  check: 'M4 12l5 5L20 6',
  no: 'M6 6l12 12M18 6 6 18',
  edit: 'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',
  plus: 'M5 12h14M12 5v14',
  reset: 'M3 6h18M5 6l1 15h12l1-15M9 6V3h6v3M10 10v7m4-7v7',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  file: 'M6 3h8l5 5v13H6zM14 3v6h5m-10 4h6m-6 4h6',
}
const icon = (k) => `<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`
const e = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (x) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[x],
  )
const btn = (act, label, k = '', cls = '', extra = '') =>
  `<button type="button" data-act="${act}" class="${cls}" ${extra}>${k ? icon(k) : ''}${label}</button>`
const badge = (text, c = '') => `<span class="badge ${c}">${e(text)}</span>`
const key = 'qinghe-review:2:' + location.pathname
const maxProjectSize = 64 * 1024 * 1024
let p = null,
  chats = [],
  taskName = '',
  chatName = '',
  view = 'upload',
  cfg = {},
  version = 'v3',
  busy = false,
  simulate = false,
  notice = '',
  warning = '',
  selected = 0,
  expanded = false,
  query = '',
  lastDecision = null,
  bi = 0,
  timer,
  abort,
  choice = 'all',
  storageError = false,
  outdated = false,
  draft
const save = () => {
  try {
    if (!draft) throw new Error('存储不可用')
    outdated = !draft.save({
      p,
      chats,
      taskName,
      chatName,
      view,
      version,
      sample,
      engine,
      choice,
      selected,
      bi,
    })
    storageError = false
  } catch {
    storageError = true
  }
}
function load() {
  try {
    draft = draftStore(localStorage, key)
    const d = draft.load()
    if (!d) {
      sample = true
      p = example()
      view = 'review'
      return
    }
    sample = !!d.sample
    engine = cfg.ready && d.engine === 'server' ? 'server' : 'browser'
    p = d.p && restore(JSON.stringify(d.p))
    chats = d.chats
    taskName = d.taskName
    chatName = d.chatName
    version = ['v1', 'v2', 'v3', 'v4'].includes(d.version) ? d.version : 'v3'
    view = d.view
    if (p?.batches.length) {
      bi = Number.isInteger(d.bi) && p.batches[d.bi] ? d.bi : p.batches.length - 1
      const b = p.batches[bi],
        list = entries(b)
      choice = filters.includes(d.choice) ? d.choice : 'all'
      const indices = visibleIndices(list)
      selected = indices.includes(d.selected)
        ? d.selected
        : (indices.find((i) => openItem(list[i])) ?? indices[0] ?? list.length)
    }
  } catch {
    warning = '本地草稿无法读取，请重新导入项目文件。'
    p = null
    view = 'upload'
  }
}
function toast(msg, undoable = false) {
  clearTimeout(timer)
  const box = $('#toast')
  box.innerHTML = '<span>' + e(msg) + '</span>' + (undoable ? btn('undo', '撤销') : '')
  box.hidden = false
  timer = setTimeout(
    () => {
      box.hidden = true
    },
    undoable ? 7000 : 3000,
  )
}
function invalidateUndo() {
  lastDecision = null
  if ($('#toast [data-act="undo"]')) $('#toast').hidden = true
}
function show(title, body, footer = '') {
  modal.innerHTML = `<form method="dialog"><header><h2 id="dialog-name">${title}</h2>${btn('close', '', 'no', 'icon', 'aria-label="关闭"')}</header><article>${body}</article>${footer ? '<footer>' + footer + '</footer>' : ''}</form>`
  if (!modal.open) modal.showModal()
}
function ask(title, body, go, label = '继续') {
  show(title, body, btn('close', '取消') + btn('go', label, '', 'green'))
  modal.querySelector('[data-act="go"]').onclick = () => {
    modal.close()
    go()
  }
}
const taskTable = () =>
  `<div class="sheet"><header><h2>${icon('table')}当前任务表 ${badge(p.tasks.length + ' 项')}</h2>${btn('csv', '导出 CSV', 'download', 'plain')}</header><div class="scroller"><table><thead><tr>${columns.map((k) => ' <th>' + k + '</th>').join('')}</tr></thead><tbody>${p.tasks.map((t) => '<tr>' + columns.map((k) => `<td>${e(t[k]) || '—'}</td>`).join('') + '</tr>').join('')}</tbody></table></div></div>`
const original = (c) =>
  `<div class="source"><div class="line">${badge(c.编号, 'id')}<strong>${e(c.来源)}</strong><small>${e(c.时间)}</small></div><p>${e(c.内容)}</p></div>`
function inputCard(type, title, info, name, count) {
  const k = type === 'tasks',
    ready = k ? p : chats.length
  return `<div class="drop ${ready ? 'loaded' : ''}" data-drop="${type}">
  <div class="symbol">${icon(k ? 'table' : 'chat')}${ready ? '<i>' + icon('check') + '</i>' : ''}</div>
  <div class="droptext"><h3>${title}</h3>${ready ? `<p title="${e(name)}">${e(name)} · ${count}${k ? ' 项' : ' 条'}</p>` : `<p>${info}</p>`}</div>
  ${btn('pick-' + type, ready ? '更换' : '选择文件', ready ? '' : 'up', 'choose', busy ? 'disabled' : '')}
  <input type="file" accept="${k ? '.csv,.json' : '.csv'}" id="${type}" hidden></div>`
}
function upload() {
  const n = p && chats.length ? partition(p, chats) : null
  const dup = n?.repeated.length
  return `<div class="head"><div><h1>导入数据</h1><p>对照聊天记录，逐条核实任务变化。只有确认后才会更新任务表。</p></div>${p?.batches.length ? btn('review', '返回核对', 'back') : !p && !chats.length ? btn('openSample', '打开示例', 'layers') : ''}</div>
    <section class="import">
      <div class="cards">${inputCard('tasks', '任务清单', '拖入任务表 CSV 或上次导出的项目 JSON', taskName, p?.tasks.length)}${inputCard('chats', '聊天记录', '拖入本批聊天记录 CSV', chatName, chats.length)}</div>
      <footer><small>${icon('lock')}${engine === 'browser' ? '浏览器提取 · 仅在本地处理明确指令' : cfg.mode === '本地推理' ? '本机模型分析' : '分析时会把任务和新增聊天发送给 APIex'}</small>
      <div class="line">${busy ? btn('abort', '停止') : ''}${btn('run', busy ? '正在分析…' : dup && !n.fresh.length ? '已处理过本批' : warning ? '重试分析' : '开始分析', 'ai', 'green', busy || !n?.fresh.length ? 'disabled' : '')}</div></footer>
    </section>
    ${dup ? `<div class="banner">已跳过 ${dup} 条重复消息，${n.fresh.length ? '仅分析 ' + n.fresh.length + ' 条新消息。' : '没有新增行动，已确认结果保持不变。'}</div>` : ''}
    <div class="template">${btn('tplTasks', '清单示例', 'download', 'plain')}${btn('tplChats', '聊天示例', 'download', 'plain')}${btn('settings', '提取规则', 'info', 'plain')}</div>
    ${p ? taskTable() : ''}
    ${chats.length ? `<section class="log"><header><h2>${icon('chat')}聊天原文 ${badge(chats.length + ' 条')}</h2></header>${chats.map(original).join('')}</section>` : ''}
    ${
      !p && !chats.length
        ? `<section class="guide"><h2>如何更新一张任务表</h2><div>${[
            ['01', '准备材料', '任务表保留六个原始字段，聊天需有编号、时间、来源和内容。'],
            ['02', '核对建议', '对照聊天原话，确认、改写或否决每一处变更。'],
            ['03', '保存并继续', '导出任务表和说明，下一批用项目文件恢复核对记录。'],
          ]
            .map((a) => `<div><b>${a[0]}</b><h3>${a[1]}</h3><p>${a[2]}</p></div>`)
            .join('')}</div></section>`
        : ''
    }`
}

const taskTitle = (id) => p.tasks.find((t) => t.编号 === id)?.工作项 || '未关联任务'
const entries = (b) => [...b.items, ...b.issues]
const questionText = (x) =>
  x.question === '需向谁核实什么？' ? x.answer || '请对照原文补充需要核实的问题。' : x.question
const openItem = (x) => (x.question ? !x.answer : !x.decision)
const label = (x) => (x.question ? (x.answer ? '已记录' : '待核实') : x.decision || '待确认')
const typeIcon = (field) =>
  ({ 责任人: 'user', 截止日: 'date', 验收条件: 'checklist', 当前安排: 'flag' })[field] || 'help'

const avatar = (name, c = '') => `<span class="avatar ${c}">${e(Array.from(name || '?')[0])}</span>`
const isSample = () => sample && p

const itemName = (x) => (x.id ? taskTitle(x.id) : '待归类的消息')

const filters = ['all', 'todo', 'issues', 'done', 'risk']
const filterNames = ['全部', '待确认', '待核实', '已处理', '风险']
function choose(x, group = choice) {
  if (group === 'risk') return openItem(x) && reviewRisks(p.batches[bi], x).length > 0
  if (group === 'all') return true
  if (group === 'done') return !openItem(x)
  return openItem(x) && (group === 'issues') === !!x.question
}
function visibleIndices(list) {
  return list.flatMap((x, i) => (choose(x) && matchesReview(p.batches[bi], x, query) ? [i] : []))
}
function firstOpen(b) {
  return Math.max(0, entries(b).findIndex(openItem))
}
function nextOpen(b) {
  const list = entries(b)
  const available = visibleIndices(list).filter((i) => openItem(list[i]))
  selected = available.find((i) => i > selected) ?? available[0] ?? list.length
  expanded = false
}
const tool = (act, label, ic, disabled = false) =>
  btn(act, '', ic, 'icon', `aria-label="${label}" title="${label}" ${disabled ? 'disabled' : ''}`)
const projectName = () =>
  isSample() ? '春日市集筹备' : taskName?.replace(/\.(csv|json)$/i, '') || '我的工作区'

function row(b, y, i) {
  const issue = !!y.question,
    risk = openItem(y) && reviewRisks(b, y)[0]
  const status = openItem(y)
    ? issue
      ? risk?.kind === 'conflict'
        ? '说法冲突'
        : risk?.title || '待核实'
      : y.field
    : label(y)
  const preview =
    risk?.kind === 'conflict'
      ? risk.options.map((o) => o.value).join(' / ')
      : issue
        ? y.answer ||
          (y.manual ? questionText(y) : b.chats.find((c) => y.refs.includes(c.编号))?.内容 || questionText(y))
        : y.decision === '否决'
          ? y.field + '保持原值'
          : [y.old || '空', y.final ?? y.value].join(' → ')
  return `<button data-act="select-${i}" class="pick ${i === selected ? 'chosen' : ''} ${openItem(y) ? (issue ? 'issue' : '') : 'handled'}" aria-pressed="${i === selected}" title="${e([y.id, itemName(y), status, preview, risk?.title].filter(Boolean).join(' · '))}">
    ${icon(openItem(y) ? typeIcon(y.field) : 'check')}
    <span class="info"><strong>${e(itemName(y))}</strong>
    <span class="snippet"><span>${e(status)}</span><i></i><span>${e(preview)}</span></span></span>${risk ? `<span class="danger ${risk.kind}" role="img" aria-label="${e(risk.title)}" title="${e(risk.title)}">${icon('alert')}</span>` : ''}</button>`
}
function emptyDetail(list, groups) {
  let title = '本批没有变更建议',
    hint = '可以查看全部原文，检查有没有遗漏。',
    action = btn('evidence', '查看原文', 'chat')
  if (query.trim())
    return `<div class="empty"><h2>当前筛选下没有其他结果</h2><p>试试搜索任务编号、姓名或聊天原文。</p>${btn('clearSearch', '清除搜索和筛选')}</div>`
  if (list.length) {
    const group = filters.indexOf(choice)
    title =
      group === 4
        ? '没有待处理的风险提醒'
        : group === 3
          ? '还没有处理记录'
          : group === 0
            ? '本批核对完成'
            : filterNames[group] + '列表已清空'
    const next = groups[1] ? 1 : groups[2] ? 2 : 3
    hint =
      next === 3
        ? '已处理全部 ' + groups[3] + ' 项，可以查看任务清单或导出结果。'
        : '还有 ' + groups[next] + ' 项' + filterNames[next] + '。'
    action =
      next === 3
        ? btn('tasks', '查看任务清单', 'table')
        : btn('filter-' + next, '查看' + filterNames[next] + '项', 'right')
  }
  return `<div class="empty"><h2>${title}</h2><p>${hint}</p>${action}</div>`
}
function review() {
  const b = p.batches[bi],
    list = entries(b),
    latest = b === current(p)
  const results = query.trim() ? list.filter((x) => matchesReview(b, x, query)) : list
  const included = new Set(results)
  const indices = list.flatMap((x, i) => (included.has(x) && choose(x) ? [i] : [])),
    pos = indices.indexOf(selected)
  const groups = filters.map((f) => results.filter((x) => choose(x, f)).length),
    done = list.filter((x) => !openItem(x)).length
  const cited = new Set(list.flatMap((i) => i.refs))
  const unused = b.chats.filter((m) => !cited.has(m.编号))
  const batch =
    p.batches.length > 1
      ? `<select id="batch" aria-label="选择批次">${p.batches.map((s, i) => `<option value="${i}" ${bi === i ? 'selected' : ''}>第 ${i + 1} 批</option>`).join('')}</select>`
      : '第 1 批'
  const pager =
    pos < 0
      ? ''
      : `<div class="pager">${tool('prev', '上一条', 'chevron', pos <= 0)}<span>${pos + 1} / ${indices.length}</span>${tool('nextItem', '下一条', 'chevron', pos < 0 || pos + 1 >= indices.length)}</div>`
  return `<div class="head reviewhead">
    <div class="titleblock"><div class="line"><h1 title="${e(projectName())}">${e(projectName())}</h1>${isSample() ? badge('示例项目') : ''}</div>
    <div class="sub">${batch}<i></i>${b.chats.length} 条消息<i></i><span>${e(b.model)}${b.ms ? ' · ' + e(b.version) + ' · ' + (b.ms / 1000).toFixed(1) + ' 秒' : ''}</span></div></div>
    <div class="reviewtools"><div class="progress"><small>已处理 <b>${done}</b> / ${list.length}</small><progress aria-label="处理进度" max="${list.length || 1}" value="${done}"></progress></div>
    ${latest ? btn('add', '补充建议', 'plus') : btn('review', '最新批次', 'right')}</div>
  </div>
  ${b.alerts.map((s) => '<div class="banner warn">' + e(s) + '</div>').join('')}
  <div class="workspace">
   <aside aria-label="核对列表" class="${expanded ? 'expanded' : ''}">
    <div class="search">${icon('search')}<input id="search" type="search" maxlength="120" aria-label="搜索本批核对记录" placeholder="搜索任务、人员或原文" value="${e(query)}" autocomplete="off" aria-keyshortcuts="/"/><kbd aria-hidden="true">/</kbd>
    ${btn('filter-4', '风险 ' + groups[4], 'alert', choice === 'risk' ? 'active' : '', `aria-pressed="${choice === 'risk'}" title="仅显示需要留意的待处理项"`)}</div>
    <div class="tabs" aria-label="筛选核对记录" role="group">${filterNames
      .slice(0, 4)
      .map((l, i) =>
        btn(
          'filter-' + i,
          l + ' <span>' + groups[i] + '</span>',
          '',
          choice === filters[i] ? 'active' : '',
          `aria-pressed="${choice === filters[i]}"`,
        ),
      )
      .join('')}</div>
    <div class="mobileline">${btn('list', (expanded ? '收起' : '核对列表') + icon('down'), '', 'plain', `aria-expanded="${expanded}" aria-controls="queue"`)}${pager}</div>
    <div class="queue" id="queue">${indices.map((i) => row(b, list[i], i)).join('') || '<p class="empty">暂无此类记录</p>'}</div>
   </aside>
   <article class="details" aria-label="核对详情">${pos >= 0 ? detail(b, list[selected], latest, pager) : emptyDetail(list, groups)}</article>
  </div>
  ${unused.length ? `<details class="unused"><summary>还有 ${unused.length} 条消息未被引用，展开检查遗漏</summary>${unused.map(original).join('')}</details>` : ''}
  <div class="under"><small>${icon('lock')}${storageError || outdated ? '本地草稿未保存，请及时导出' : '草稿仅保存在当前浏览器'}</small>${btn('tasks', '查看' + (latest ? '' : '最新') + '任务清单 ' + icon('right'), '', 'plain')}</div>`
}

function conflictSummary(risk) {
  return `<section class="alternatives"><h3>${icon('alert')}${e(risk.title)}</h3>
    <div>${risk.options
      .slice(0, 4)
      .map((o) => `<div><code>${e(o.source)}</code><strong>${e(o.value)}</strong></div>`)
      .join('')}</div>
    ${risk.options.length > 4 ? `<p>共 ${risk.options.length} 种说法，更多内容见原文。</p>` : ''}</section>`
}
function detail(b, x, latest, pager) {
  const q = !!x.question,
    active = !q && !x.decision && latest
  const value = (s, c) =>
    `<strong>${x.field === '责任人' && s ? avatar(s, c) : ''}<span>${e(s) || '空'}</span></strong>`
  const source = b.chats.filter((c) => x.refs.includes(c.编号))
  const risks = openItem(x) ? reviewRisks(b, x) : []
  const held = risks.find((r) => r.kind === 'hold')
  const linked = new Set(relatedChats(b, x).map((c) => c.编号))
  const related = b.chats.filter(
    (c) => !x.refs.includes(c.编号) && (linked.has(c.编号) || held?.refs.includes(c.编号)),
  )
  const invalid = risks.some((r) => r.kind === 'invalid')
  const conflict = risks.find((r) => r.kind === 'conflict')
  const canPropose =
    latest &&
    q &&
    conflict &&
    !b.items.some((y) => y.id === x.id && y.field === conflict.field && !y.decision)
  const compare = q && conflict && x.question.includes('有多个不同说法')
  const diff = compare
    ? conflictSummary(conflict)
    : q
      ? `<div class="question">${icon('help')}<span>${e(questionText(x))}</span></div>`
      : `<div class="diff ${Math.max(x.old.length, x.value.length) > 14 ? 'long' : ''}">
      <div><small>原${e(x.field)}</small>${value(x.old, 'slate')}</div><em>${icon('right')}</em>
      <div><small>${x.manual ? '人工建议' : '建议'}${e(x.field)}</small>${value(x.value, 'leaf')}</div></div>
    ${b.mode === '浏览器' && !x.manual ? '' : `<p class="why">${icon(x.manual ? 'edit' : 'ai')}<span>${e(x.reason)}</span></p>`}`
  const action = active
    ? `<footer>${btn('reject', '否决', 'no', 'refuse')}<div class="line">${btn('edit', '修改建议', 'edit')}${btn('yes', '确认写入', 'check', 'green', invalid ? 'disabled title="请先更正日期"' : '')}</div></footer>`
    : q
      ? `<footer class="follow${x.answer ? ' recorded' : ''}"><p>${e(x.answer && x.answer === questionText(x) ? '已补充核对意见。' : x.answer || '跟进记录不会修改任务表。')}</p><div class="line">${btn('answer', x.answer ? '更新记录' : '记录处理', 'edit', canPropose ? '' : 'green')}${canPropose ? btn('propose', '核实后提议', 'plus', 'green') : ''}</div></footer>`
      : `<footer class="saved"><div><strong>${x.decision === '否决' ? '保留原值' : '本次保存'} · ${e(x.final) || '空'}</strong><p>${e(x.note)}</p></div>${lastDecision === x ? btn('undo', '撤销', 'back') : ''}</footer>`
  return `<div class="detailCore">
    <div class="identifiers"><code>${e(x.id || '未关联')}</code><i></i>${e(q ? '跟进问题' : x.field + '变更')}${badge(label(x), q && !x.answer ? 'amber' : openItem(x) ? 'ongoing' : 'mint')}${pager}</div>
    <h2 id="current-item" tabindex="-1">${e(itemName(x))}</h2>
    ${diff}
    ${risks
      .filter((r) => !compare || r !== conflict)
      .map(
        (r) =>
          `<div class="risk ${r.kind}">${icon('alert')}<span><strong>${e(r.title)}</strong>　${e(r.detail)}</span></div>`,
      )
      .join('')}
    <div class="subhead"><h3>${icon('chat')}消息依据</h3>${btn('evidence', '全部原文 ' + icon('chevron'), '', 'plain')}</div>
    <div class="quotes">${source
      .map((c) => {
        const parts = c.来源.split(/\s*·\s*/),
          who = parts.at(-1)
        const term = q ? conflict?.options.find((o) => o.source === c.编号)?.value : x.value
        const text = term
          ? c.内容
              .split(term)
              .map(e)
              .join('<mark>' + e(term) + '</mark>')
          : e(c.内容)
        return `<div class="quote">${avatar(who, 'sand')}<div><div class="line"><b>${e(who)}</b>${parts.length > 1 ? '<small>' + e(parts.slice(0, -1).join(' · ')) + '</small>' : ''}<small>${e(c.时间)}</small><code>${e(c.编号)}</code></div><p>${text}</p></div></div>`
      })
      .join('')}</div>
    ${related.length ? `<details class="related" ${conflict || held ? 'open' : ''}><summary>同一任务的其他消息（${related.length}）</summary>${related.map(original).join('')}</details>` : ''}
    </div>${action}`
}

function extra() {
  if (view === 'tasks')
    return `<div class="head"><div><h1>任务清单</h1><p>${e(projectName())} · 只显示已确认的字段。</p></div>${btn('home', sample ? '导入数据' : '导入下一批', 'plus')}</div>${p ? taskTable() : ''}`
  if (view === 'messages')
    return `<div class="head"><div><h1>消息原文</h1><p>${e(projectName())} · 按导入顺序查看每批消息。</p></div></div>${(
      p?.batches || []
    )
      .map(
        (s, i) =>
          `<section class="log"><header><h2>第 ${i + 1} 批 ${badge(s.chats.length + ' 条')}</h2>${btn('batch-' + i, '查看核对', 'right', 'plain')}</header>${s.chats.map(original).join('')}</section>`,
      )
      .reverse()
      .join('')}`
  return `<div class="head"><div><h1>批次记录</h1><p>${e(projectName())} · 查看各批核对进度。</p></div></div>${p.batches
    .map(
      (s, i) =>
        `<section class="log"><header><h2>第 ${i + 1} 批　${e(s.chats[0].编号)} 至 ${e(s.chats.at(-1).编号)}</h2>${btn('batch-' + i, '查看核对', 'right', 'plain')}</header><div class="source">${e(s.model)} · ${s.chats.length} 条消息 · 已处理 ${entries(s).filter((y) => !openItem(y)).length} / ${entries(s).length}</div></section>`,
    )
    .reverse()
    .join('')}`
}

function render() {
  const has = p?.batches.length || 0
  const tab = (id, txt, enabled = true) =>
    btn(
      id,
      txt,
      '',
      'navtab ' + (view === id ? 'active' : ''),
      (view === id ? 'aria-current="page" ' : '') + (!enabled || busy ? 'disabled' : ''),
    )
  root.innerHTML = `<div class="topbar"><div class="topinner">
   <div class="brand"><img src="./logo.svg" alt="">青禾协作</div>
   <nav aria-label="项目导航">
     ${tab('review', '变更核对', has)}
     ${tab('tasks', '任务清单', p)}
     ${tab('messages', '消息原文', has)}
     ${tab('history', '批次记录', has)}
   </nav>
   <div class="line tools">
     ${view !== 'upload' ? btn('home', '导入<span>数据</span>', 'up', '', 'aria-label="导入数据" ' + (busy ? 'disabled' : '')) : ''}
     ${btn('export', '导出<span>结果</span>', 'download', '', 'aria-label="导出结果" ' + (!p || busy ? 'disabled' : ''))}
     ${tool('more', '更多操作', 'more', busy)}
   </div></div></div>
   <main><div id="draftWarning" class="banner warn" role="alert" ${outdated ? '' : 'hidden'}>其他页面已更新草稿。本页已暂停保存，若要保留当前内容，请先导出项目。 ${btn('refreshDraft', '载入最新草稿', 'history', 'plain')}</div>${storageError ? '<div class="banner warn">浏览器未能保存草稿，请导出项目文件。</div>' : ''}
    ${warning ? `<div class="banner warn" role="alert">${e(warning)}</div>` : notice ? `<div class="banner">${e(notice)}</div>` : ''}
    ${view === 'upload' ? upload() : view === 'review' ? review() : extra()}
   </main>`
  if (view === 'review' && $('.chosen')) {
    const box = $('.queue'),
      pick = $('.chosen'),
      r = pick.getBoundingClientRect(),
      q = box.getBoundingClientRect()
    if (r.bottom > q.bottom || r.top < q.top) box.scrollTop += r.top - q.top - (q.height - r.height) / 2
  }
}

window.addEventListener('storage', (ev) => {
  if (!draft || (ev.key !== key && ev.key !== null)) return
  try {
    outdated = draft.changed()
    const warn = $('#draftWarning')
    if (warn) warn.hidden = !outdated
    if (outdated) toast('其他页面已更新草稿，当前页面已暂停保存')
  } catch {
    storageError = true
    toast('浏览器存储不可用，请及时导出')
  }
})
function update() {
  save()
  render()
}
function reviewNow() {
  check(p?.batches.length, '请先分析一批聊天记录。')
  bi = p.batches.length - 1
  view = 'review'
  query = ''
  choice = 'all'
  selected = firstOpen(current(p))
  expanded = false
  notice = warning = ''
  update()
}
async function loadInput(type, file) {
  if (!file || busy) return
  if (outdated) return toast('此页草稿已过期，请先载入最新草稿')
  try {
    if (p && pending(p) && type === 'chats') throw new Error('请先完成上一批审核。')
    const json = type === 'tasks' && /\.json$/i.test(file.name)
    check(
      file.size <= (json ? maxProjectSize : 8 * 1024 * 1024),
      json ? '项目文件超过 64 MB，请选用较小的项目备份。' : 'CSV 文件超过 8 MB，请缩小文件后重试。',
    )
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    if (busy) return
    let action
    if (type === 'tasks') {
      const next = json ? restore(raw) : project(csvParse(raw, columns))
      const same = !json && p?.batches.length && JSON.stringify(next.tasks) === JSON.stringify(p.tasks)
      action = () => {
        invalidateUndo()
        const prev = p
        sample = false
        if (!same) {
          p = next
          query = ''
          expanded = false
          bi = Math.max(0, p.batches.length - 1)
          choice = 'all'
          selected = p.batches.length ? firstOpen(current(p)) : 0
        }
        if (prev || (json && next.batches.length)) {
          chats = []
          chatName = ''
        }
        taskName = file.name
        notice = same
          ? '已识别当前任务表，沿用本机处理记录。'
          : json
            ? '已恢复 ' + p.batches.length + ' 批记录。'
            : ''
        warning = ''
        update()
        if (json && pending(p)) reviewNow()
      }
      if (p?.batches.length && !same)
        return ask(
          '载入另一份任务表？',
          '当前草稿将被替换。请先确认已导出需要保留的项目文件。',
          action,
          '载入文件',
        )
    } else {
      const rows = csvParse(raw, messages)
      if (p) partition(p, rows)
      action = () => {
        chats = rows
        chatName = file.name
        notice = warning = ''
        update()
      }
    }
    action()
  } catch (err) {
    warning = err instanceof TypeError ? '请使用 UTF-8 编码。' : err.message
    notice = ''
    render()
  }
}
async function run() {
  if (!p || busy) return
  check(engine === 'browser' || cfg.ready || simulate, '请先配置本地模型或有效的 APIex 密钥。')
  const { fresh } = partition(p, chats)
  check(!pending(p) && fresh.length, '请先核对已有建议或上传新的消息。')
  invalidateUndo()
  busy = true
  warning = notice = ''
  abort = new AbortController()
  render()
  try {
    if (engine === 'browser' && !simulate) {
      begin(p, fresh, extract(p.tasks, fresh))
      busy = false
      reviewNow()
      toast('规则提取完成，请逐条核对')
      return
    }
    const r = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ tasks: p.tasks, chats: fresh, version, failureTest: simulate }),
      signal: abort.signal,
    })
    const data = await r.json()
    check(r.ok, data.error || '分析失败。')
    begin(p, fresh, data)
    busy = false
    reviewNow()
    toast('分析完成，等待核对')
  } catch (err) {
    busy = false
    warning =
      (err.name === 'AbortError' ? '已停止。' : simulate ? '模拟调用失败。' : err.message) +
      ' 已确认的任务保持不变。'
    render()
  }
}
const area = (id, title, value = '') =>
  `<label>${title}<textarea id="${id}" rows="3" maxlength="2000">${e(value)}</textarea></label>`
function form(title, body, submit, done) {
  show(
    title,
    body + '<p id="formError" role="alert"></p>',
    btn('close', '取消') + `<button type="submit" class="green">${submit}</button>`,
  )
  modal.querySelector('form').onsubmit = (event) => {
    event.preventDefault()
    try {
      check(!outdated, '其他页面已更新草稿，请返回并载入最新草稿。')
      done()
      modal.close()
      update()
      if (view === 'review') focusItem()
    } catch (err) {
      $('#formError').innerText = err.message
    }
  }
}

function actOn(kind) {
  const b = current(p),
    x = b.items[selected]
  check(b === p.batches[bi] && x && !x.decision, '请先选择本批待确认的建议。')
  function apply(decision, note, newValue) {
    decide(p, selected, decision, note, newValue)
    lastDecision = x
    nextOpen(b)
    toast(decision === '否决' ? '已否决，保留原值' : '已更新' + x.field, true)
  }
  if (kind === 'yes') {
    const conflict = reviewRisks(b, x).find((r) => ['conflict', 'hold'].includes(r.kind))
    if (conflict)
      return form(
        conflict.kind === 'hold' ? '核实撤回消息后写入' : '核实冲突后写入',
        `<p>${e(conflict.detail)}</p><p>拟写入 · ${e(x.value)}</p>` +
          area('note', '确认采用这一说法的依据', x.manual ? x.reason : ''),
        '确认写入',
        () => apply('确认', $('#note').value),
      )
    apply('确认', '核对 ' + x.refs.join('、') + ' 原文，采纳该字段变更。')
    update()
    focusItem()
    return
  }
  const edit = kind === 'edit'
  form(
    edit ? '修改建议' : '否决建议',
    `<p>${e(x.id)} · ${e(x.field)}　${e(x.old)} → ${e(x.value)}</p>` +
      (edit ? area('value', '写入内容', x.value) : '') +
      area('note', '处理理由'),
    edit ? '确认写入' : '确认否决',
    () => {
      const value = $('#value')?.value.trim()
      apply(!edit ? '否决' : value === x.value ? '确认' : '修改后确认', $('#note').value, value)
    },
  )
}
function undo() {
  const item = lastDecision
  undoDecision(p, item)
  invalidateUndo()
  bi = p.batches.length - 1
  view = 'review'
  if (!matchesReview(current(p), item, query)) query = ''
  if (!choose(item)) choice = 'all'
  selected = current(p).items.indexOf(item)
  expanded = false
  update()
  focusItem()
  toast('已撤销，建议已恢复为待确认')
}

function proposeFromConflict(b, x) {
  const risk = reviewRisks(b, x).find((r) => r.kind === 'conflict')
  check(b === current(p) && risk && !x.answer, '请先选择本批待核实的冲突。')
  const task = p.tasks.find((t) => t.编号 === x.id)
  form(
    '核实后提议',
    `<p>${e(task.工作项)} · 当前${e(risk.field)}为「${e(task[risk.field]) || '空'}」。提交后会记录跟进结果，建议仍需单独确认才会写入。</p>
    <label>核实后的${e(risk.field)}<select id="candidate" required><option value="">请选择已核实的说法</option>
    ${risk.options.map((o, i) => `<option value="${i}" ${normalized(risk.field, o.value) === normalized(risk.field, task[risk.field]) ? 'disabled' : ''}>${e(o.source)} · ${e(o.value)}</option>`).join('')}</select></label>` +
      area('note', '核实依据') +
      '<p>如需保留原值，可取消并选择「记录处理」。</p>',
    '加入核对列表',
    () => {
      const reason = $('#note').value.trim(),
        value = risk.options[$('#candidate').value]?.value
      check(reason && value, '请选择已核实的说法，并填写核实依据。')
      supplement(p, { id: x.id, field: risk.field, value, reason, refs: risk.refs })
      x.answer = '已提出' + risk.field + '变更建议「' + value + '」。' + reason
      selected = b.items.length - 1
      choice = 'all'
      query = ''
      expanded = false
      invalidateUndo()
      toast('已记录跟进并加入建议，任务表尚未修改')
    },
  )
}
function add() {
  const b = current(p)
  form(
    '人工补充',
    `<label>任务<select id="id"><option value="">未关联（仅供问题）</option>${p.tasks.map((t) => `<option value="${e(t.编号)}">${e(t.编号)} · ${e(t.工作项)}</option>`).join('')}</select></label>
    <label>变更字段<select id="field">${[...fields, '待核实问题'].map((f) => '<option>' + f + '</option>').join('')}</select></label>` +
      area('value', '建议的新值或待核实问题') +
      area('note', '补充理由（新增问题可留空）') +
      '<b>选择证据</b>' +
      b.chats
        .map(
          (c, i) =>
            `<label class="ref"><input type="checkbox" name="ref" value="${i}">${e(c.编号)} · ${e(c.内容)}</label>`,
        )
        .join(''),
    '加入核对列表',
    () => {
      const refs = [...modal.querySelectorAll('[name="ref"]:checked')].map((el) => b.chats[el.value].编号)
      const id = $('#id').value,
        field = $('#field').value,
        value = $('#value').value.trim(),
        reason = $('#note').value
      check(refs.length && value, '请填写内容并选择证据。')
      if (field === '待核实问题') {
        b.issues.push({ id, question: value, refs, manual: true })
        selected = entries(b).length - 1
      } else {
        supplement(p, { id, field, value, reason, refs })
        selected = b.items.length - 1
      }
      choice = 'all'
      query = ''
      expanded = false
      invalidateUndo()
    },
  )
}

function download(kind) {
  const content = { csv: () => csvOut(p.tasks), md: () => summary(p), json: () => JSON.stringify(p, null, 2) }
  const names = { csv: '任务表.csv', md: '变更说明.md', json: '项目.json' }
  const a = document.createElement('a')
  const blob = new Blob([content[kind]()], {
    type: kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/octet-stream',
  })
  if (kind === 'json' && blob.size > maxProjectSize) {
    show(
      '项目文件过大',
      '<p>本次备份超过 64 MB，无法直接重新导入。请同时导出任务表，后续可用 CSV 开始新项目。</p>',
    )
  }
  const url = URL.createObjectURL(blob)
  a.href = url
  a.download = '青禾-第' + p.batches.length + '批-' + names[kind]
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
function settings() {
  const description =
    '浏览器提取依据明确的任务编号与指令，不使用大模型。项目负责人或项目经理可写“D-12 改由林溪接手。”或“D-12 截止日改为 6 月 8 日。” 其他说法先列入待核实。'
  if (online)
    return show(
      '浏览器提取',
      '<p>' + description + '</p><p>文件留在当前浏览器。需要大模型分析时，请按仓库说明在本机启动服务。</p>',
    )
  form(
    '分析设置',
    `<label>提取方式<select id="engine"><option value="browser">浏览器提取</option><option value="server" ${engine === 'server' ? 'selected' : ''} ${!cfg.ready ? 'disabled' : ''}>${e(cfg.mode)} · ${e(cfg.model)}</option></select></label>
    <p>${description}</p><p>${cfg.ready ? (cfg.mode === '本地推理' ? '本地模型仅在本机运行。' : '使用 APIex 时会把本批数据发送给外部模型。') : '可按 README 在服务端配置模型。'}</p>
    <label>模型提示词<select id="version">${['v1', 'v2', 'v3', 'v4'].map((v, i) => `<option value="${v}" ${v === version ? 'selected' : ''}>${v} · ${['基础提取', '区分权限与验收', '补充明确改期示例', '优先提取进展（实验）'][i]}</option>`).join('')}</select></label>
    <label class="ref"><input type="checkbox" id="failure" ${simulate ? 'checked' : ''}>模拟调用失败（仅限本地测试）</label>`,
    '保存设置',
    () => {
      version = $('#version').value
      engine = $('#engine').value
      simulate = $('#failure').checked
      notice = simulate ? '模拟故障已开启。' : ''
      warning = ''
    },
  )
}
function template(kind) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([kind === 'tasks' ? csvOut(samples) : csvOut(sampleMessages, messages)], {
      type: 'text/csv;charset=utf-8',
    }),
  )
  a.download = (kind === 'tasks' ? '任务清单' : '聊天记录') + '-示例.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
function clearDraft() {
  invalidateUndo()
  expanded = false
  sample = false
  p = null
  chats = []
  chatName = taskName = notice = warning = ''
  simulate = false
  view = 'upload'
  query = ''
  choice = 'all'
  bi = selected = 0
  update()
}

function focusItem() {
  const point = $('#current-item') || $('.details .empty h2')
  if (!point) return
  point.tabIndex = -1
  point.focus({ preventScroll: true })
  if (point.getBoundingClientRect().top < 0) $('.workspace').scrollIntoView({ block: 'start' })
}
function move(step) {
  const indices = visibleIndices(entries(p.batches[bi]))
  const pos = indices.indexOf(selected)
  if (pos < 0 || indices[pos + step] === undefined) return
  selected = indices[pos + step]
  expanded = false
  update()
  focusItem()
}
function switchBatch(index) {
  query = ''
  bi = index
  choice = 'all'
  selected = firstOpen(p.batches[bi])
  expanded = false
  view = 'review'
  warning = notice = ''
  update()
}
function command(act) {
  const b = p?.batches[bi]
  if (busy && !['abort', 'close'].includes(act)) return
  if (
    outdated &&
    [
      'yes',
      'edit',
      'reject',
      'add',
      'answer',
      'propose',
      'undo',
      'run',
      'home',
      'reset',
      'example',
      'openSample',
      'pick-tasks',
      'pick-chats',
    ].includes(act)
  ) {
    $('#draftWarning')?.scrollIntoView({ block: 'nearest' })
    return toast('请先导出需要保留的内容，再载入最新草稿')
  }
  if (act.startsWith('pick-')) return $('#' + act.slice(5)).click()
  if (act.startsWith('select-')) {
    selected = Number(act.slice(7))
    expanded = false
    update()
    return focusItem()
  }
  if (act.startsWith('filter-')) {
    const requested = filters[Number(act.slice(7))]
    choice = requested === 'risk' && choice === 'risk' ? 'all' : requested
    const list = entries(b),
      indices = visibleIndices(list)
    if (!indices.includes(selected))
      selected = indices.find((i) => openItem(list[i])) ?? indices[0] ?? list.length
    expanded = false
    update()
    $('aside .active').focus({ preventScroll: true })
    if ($('.tabs').getBoundingClientRect().top < 0) $('.workspace').scrollIntoView({ block: 'start' })
    return
  }
  if (act.startsWith('batch-')) return switchBatch(Number(act.slice(6)))
  switch (act) {
    case 'refreshDraft':
      return ask(
        '重新载入草稿？',
        '本页未导出的修改会丢失。请先导出需要保留的内容。',
        () => location.reload(),
        '载入最新草稿',
      )
    case 'list':
      expanded = !expanded
      render()
      $('[data-act="list"]').focus({ preventScroll: true })
      return
    case 'clearSearch':
      query = ''
      return command('filter-0')
    case 'prev':
      return move(-1)
    case 'nextItem':
      return move(1)
    case 'undo':
      return undo()

    case 'more':
      return show(
        '更多操作',
        btn('settings', '分析设置', 'settings', 'file') +
          btn('help', '使用说明', 'help', 'file') +
          btn('tplTasks', '下载任务清单示例', 'table', 'file') +
          btn('tplChats', '下载聊天记录示例', 'chat', 'file') +
          btn('example', '重新体验示例', 'layers', 'file') +
          btn('reset', '重置工作区', 'reset', 'file red'),
      )
    case 'openSample':
      if (!p && !chats.length) {
        sample = true
        p = example()
        return reviewNow()
      }
      return
    case 'example':
      return ask(
        '打开示例项目？',
        '将替换当前草稿，请提前导出需要保留的内容。',
        () => {
          clearDraft()
          sample = true
          p = example()
          reviewNow()
        },
        '载入示例',
      )
    case 'tplTasks':
      return template('tasks')
    case 'tplChats':
      return template('messages')
    case 'tasks':
    case 'messages':
    case 'history':
      view = act
      notice = warning = ''
      return update()
    case 'close':
      return modal.close()
    case 'settings':
      return settings()
    case 'help':
      return show(
        '使用说明',
        `<h3>1　准备两份 UTF-8 文件</h3><p>清单 CSV · ${columns.join('、')}<br>聊天 CSV · ${messages.join('、')}<br>单份最多 500 行，长内容可分批处理。</p><h3>2　审核每一个字段</h3><p>分析后核对原文，可以改写、否决，也可以人工补充遗漏。按 / 搜索任务、人员或原文，左右方向键切换建议。「风险」筛选本批未处理的交接、改期、撤回和说法冲突。提醒根据明确指令和建议生成，仍需核对原文。确认后立即更新本机任务表，点「撤销」可以还原上一步。需要自行填写理由时可选「修改建议」。跟进问题单独记录。</p><h3>3　导出并继续</h3><p>CSV 只有六个业务字段。换设备或重置后请先导入项目 JSON 以恢复处理记录，再上传下一批。重复编号且正文相同会跳过，内容冲突将拦截。</p>`,
      )
    case 'review':
      if (view === 'review' && b !== current(p)) return reviewNow()
      if (!b) return reviewNow()
      view = 'review'
      warning = notice = ''
      return update()
    case 'home':
    case 'next':
      if (sample && view !== 'upload') {
        if (
          p.batches.some(
            (s) => s.items.some((x) => x.decision || x.manual) || s.issues.some((q) => q.answer || q.manual),
          )
        )
          return ask(
            '退出示例项目？',
            '导入新数据将替换示例草稿。需要保留时，请先导出。',
            clearDraft,
            '导入新数据',
          )
        return clearDraft()
      }
      if (p && pending(p)) return toast('请先处理待确认建议，或导出后在更多操作中重置。')
      if (view !== 'upload' && p?.batches.length) {
        chats = []
        chatName = ''
      }
      view = 'upload'
      warning = notice = ''
      return update()
    case 'run':
      return run()
    case 'abort':
      return abort?.abort()
    case 'reset':
      return ask('重置工作区？', '本地草稿和核对记录将移除，已导出的文件不受影响。', clearDraft, '重置')
    case 'propose':
      return proposeFromConflict(b, entries(b)[selected])
    case 'add':
      return add()
    case 'evidence':
      return show(
        '本批消息与分析输出',
        b.chats.map(original).join('') +
          '<details><summary>查看模型原始输出</summary><pre>' +
          e(b.raw) +
          '</pre></details>',
      )
    case 'yes':
    case 'reject':
    case 'edit':
      return actOn(act)
    case 'answer': {
      const x = entries(b)[selected]
      return form(
        '记录跟进结果',
        '<p>' + e(x.question) + '</p>' + area('answer', '核实结果、后续动作或依据', x.answer),
        '保存记录',
        () => {
          const note = $('#answer').value.trim()
          check(note, '请填写跟进说明。')
          const wasOpen = openItem(x)
          x.answer = note
          invalidateUndo()
          if (wasOpen) nextOpen(b)
          toast('已保存跟进记录')
        },
      )
    }
    case 'export': {
      const questions = p.batches.reduce((sum, b) => sum + b.issues.filter(openItem).length, 0)
      return show(
        '导出结果',
        `<p>${p.tasks.length} 项任务 · ${p.batches.length} 个批次</p><p>${pending(p)} 项待确认，${questions} 项待核实。待确认字段保留原值，跟进问题不写入任务表。</p>` +
          [
            ['json', '可续用项目 · JSON', '完整任务表、原文、审核记录与去重信息'],
            ['csv', '任务表 · CSV', '六个业务字段，可用表格软件查看'],
            ['md', '变更说明 · Markdown', '逐条查看建议、最终值、处理理由与待核实问题'],
          ]
            .map(([k, t, d]) =>
              btn(k, `<span><strong>${t}</strong><small>${d}</small></span>`, 'download', 'file'),
            )
            .join(''),
      )
    }
    case 'csv':
    case 'json':
    case 'md':
      return download(act)
  }
}
document.addEventListener('click', async (evt) => {
  const target = evt.target.closest('button[data-act]')
  if (target?.disabled || (evt.detail > 1 && target?.dataset.act === 'yes')) return
  if (target)
    try {
      await command(target.dataset.act)
    } catch (err) {
      toast(err.message)
    }
})
root.addEventListener('change', (ev) => {
  if (ev.target.type === 'file') loadInput(ev.target.id, ev.target.files[0])
  if (ev.target.id === 'batch') switchBatch(Number(ev.target.value))
})
function onSearch(ev) {
  if (ev.target.id !== 'search' || ev.isComposing || ev.target.value === query) return
  const input = ev.target
  query = input.value
  const list = entries(p.batches[bi])
  const indices = visibleIndices(list)
  selected = indices.find((i) => openItem(list[i])) ?? indices[0] ?? list.length
  expanded = false
  // Keep the native input mounted for Chinese IME composition and mobile keyboards.
  const next = document.createElement('template')
  next.innerHTML = review()
  for (const selector of ['.search button', '.tabs', '.mobileline', '.queue', '.details'])
    $(selector).replaceWith(next.content.querySelector(selector))
  $('aside').classList.remove('expanded')
}
root.addEventListener('input', onSearch)
root.addEventListener('compositionend', onSearch)
document.addEventListener('keydown', (ev) => {
  if (
    view !== 'review' ||
    modal.open ||
    ev.defaultPrevented ||
    ev.ctrlKey ||
    ev.metaKey ||
    ev.altKey ||
    ev.shiftKey ||
    ev.target.closest('select,input,textarea') ||
    window.getSelection()?.toString()
  )
    return
  if (ev.key === '/') {
    ev.preventDefault()
    $('#search').select()
    return
  }
  if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
    ev.preventDefault()
    move(ev.key === 'ArrowLeft' ? -1 : 1)
  }
})
for (const name of ['dragover', 'drop', 'dragleave'])
  root.addEventListener(name, (ev) => {
    ev.preventDefault()
    const d = ev.target.closest('[data-drop]')
    if (!d) return
    d.classList.toggle('over', name === 'dragover')
    if (name === 'drop') loadInput(d.dataset.drop, ev.dataTransfer.files[0])
  })
if (!online)
  try {
    cfg = await (await fetch('/config')).json()
    if (cfg.ready) engine = 'server'
  } catch {
    warning = '本地模型未连接，已启用浏览器提取。'
  }
load()
render()
