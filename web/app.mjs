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
  restore,
  summary,
  current,
  pending,
} from './core.mjs'
const $ = (s) => document.querySelector(s),
  root = $('#root'),
  modal = $('#modal')
import { example, sampleMessages, samples } from './demo.mjs'
import { extract } from './extract.mjs'
const online = !document.querySelector('meta[name="local-app"]')
let sample = false,
  engine = 'browser'
const icons = {
  folder: 'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  layers: 'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
  more: 'M5 12h.5m6 0h.5m6 0h.5',
  cloud: 'M6 18a5 5 0 0 1-1-9 7 7 0 0 1 13 0 4.5 4.5 0 0 1 0 9M8 14l3 3 5-6',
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
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l4 2',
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
  bi = 0,
  timer,
  abort,
  choice = 'all',
  storageError = false
const save = () => {
  try {
    localStorage.setItem(key, JSON.stringify({ p, chats, taskName, chatName, view, version, sample, engine }))
    storageError = false
  } catch {
    storageError = true
  }
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(key))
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
    bi = (p?.batches.length || 1) - 1
    selected = Math.max(0, current(p || projectPlaceholder)?.items.findIndex((x) => !x.decision) ?? 0)
  } catch {
    warning = '本地草稿无法读取，请重新导入项目文件。'
    p = null
    view = 'upload'
  }
}
const projectPlaceholder = { batches: [] }
function toast(msg) {
  clearTimeout(timer)
  $('#toast').innerText = msg
  $('#toast').hidden = false
  timer = setTimeout(() => ($('#toast').hidden = true), 3300)
}
function show(title, body, footer = '') {
  modal.innerHTML = `<form method="dialog"><header><h2>${title}</h2>${btn('close', '', 'no', 'icon', 'aria-label="关闭"')}</header><article>${body}</article>${footer ? '<footer>' + footer + '</footer>' : ''}</form>`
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
  <div class="symbol ${k ? '' : 'blue'}">${icon(k ? 'table' : 'chat')}${ready ? '<i>' + icon('check') + '</i>' : ''}</div>
  <div class="droptext"><h3>${title}</h3>${ready ? `<p title="${e(name)}">${e(name)} · ${count}${k ? ' 项' : ' 条'}</p>` : `<p>${info}</p>`}</div>
  ${btn('pick-' + type, ready ? '更换' : '选择文件', ready ? '' : 'up', 'choose', busy ? 'disabled' : '')}
  <input type="file" accept="${k ? '.csv,.json' : '.csv'}" id="${type}" hidden></div>`
}
function upload() {
  const n = p && chats.length ? partition(p, chats) : null
  const dup = n?.repeated.length
  return `<div class="head"><div><h1>导入数据</h1><p>对照聊天记录，逐条核实任务变化。只有确认后才会更新任务表。</p></div>${p?.batches.length ? btn('review', '返回核对', 'back') : ''}</div>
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
const badgeIcon = (field) => `<span class="stamp ${typeIcon(field)}">${icon(typeIcon(field))}</span>`
const avatar = (name, c = '') => `<span class="avatar ${c}">${e(Array.from(name || '?')[0])}</span>`
const isSample = () => sample && p
const mode = () => (cfg.ready && engine === 'server' ? cfg.mode : '浏览器提取')
const itemName = (x) => (x.id ? taskTitle(x.id) : '待归类的消息')
const choose = (x, i) =>
  choice === 'all' ||
  (choice === 'done' ? !openItem(x) : openItem(x) && (choice === 'issues') === !!x.question)
const tool = (act, label, ic) => btn(act, '', ic, 'icon', `aria-label="${label}" title="${label}"`)
function review() {
  const b = p.batches[bi],
    list = entries(b),
    x = list[selected],
    latest = b === current(p),
    done = b.items.filter((i) => i.decision).length
  const cited = new Set(list.flatMap((i) => i.refs))
  const unused = b.chats.filter((m) => !cited.has(m.编号))
  const options = p.batches
    .map(
      (s, i) =>
        `<option value="${i}" ${bi === i ? 'selected' : ''}>第 ${i + 1} 批 · ${e(s.chats[0].编号)} 至 ${e(s.chats.at(-1).编号)}</option>`,
    )
    .join('')
  const groups = [
    list.length,
    b.items.length - done,
    b.issues.filter(openItem).length,
    list.filter((y) => !openItem(y)).length,
  ]
  return `<div class="head">
   <div><h1>变更核对</h1><div class="sub">第 ${bi + 1} 批 <i></i> ${b.chats.length} 条消息 <i></i> ${e(b.model)}${b.ms ? ' · ' + e(b.version) + ' · ' + (b.ms / 1000).toFixed(1) + ' 秒' : ''}</div></div>
   <div class="line">${latest ? btn('add', '补充建议', 'plus', '') : btn('review', '回到最新批次', 'right')}${p.batches.length > 1 ? `<select id="batch" aria-label="选择批次">${options}</select>` : ''}</div>
  </div>
  ${b.alerts.map((s) => '<div class="banner warn">' + e(s) + '</div>').join('')}
  <div class="workspace">
   <aside class="panel">
    <div class="listhead">
      <div class="counts"><h2>核对列表</h2><small>已处理 <b>${groups[3]}</b> / ${list.length}</small></div>
      <progress aria-label="处理进度" max="${list.length || 1}" value="${groups[3]}"></progress>
      <div class="tabs">${['全部', '待确认', '待核实', '已处理'].map((l, i) => btn('filter-' + i, l + ' <span>' + groups[i] + '</span>', '', choice === ['all', 'todo', 'issues', 'done'][i] ? 'active' : '')).join('')}</div>
    </div>
    <div class="queue">${
      list
        .map((y, i) =>
          choose(y, i)
            ? `<button data-act="select-${i}" class="pick ${i === selected ? 'chosen' : ''}" aria-pressed="${i === selected}">
      ${badgeIcon(y.field)}
      <span class="info"><span class="line"><strong>${e(y.field ? y.field + '变更' : '跟进问题')}</strong><small class="${openItem(y) ? (y.question ? 'orange' : '') : 'greenText'}">${label(y)}</small></span>
      <span class="clip">${y.id ? '<b>' + e(y.id) + '</b> · ' : ''}${e(y.id ? taskTitle(y.id) : questionText(y))}</span></span></button>`
            : '',
        )
        .join('') || '<p class="empty">暂无此类记录</p>'
    }</div>
   </aside>
   <article class="details panel">${x ? detail(b, x, latest) : `<div class="empty"><h2>当前列表没有建议</h2><p>查看消息原文，检查是否还有遗漏。</p>${btn('evidence', '查看原文', 'chat')}</div>`}</article>
  </div>
  ${unused.length ? `<details class="unused"><summary>还有 ${unused.length} 条消息未被引用，展开检查遗漏</summary>${unused.map(original).join('')}</details>` : ''}
  <div class="under"><small>${icon('lock')} 只有确认写入的字段才会更新到任务清单</small>${btn('tasks', '查看任务清单 ' + icon('right'), '', 'plain')}</div>
  ${taskTable()}`
}
function detail(b, x, latest) {
  const q = !!x.question,
    active = !q && !x.decision && latest
  const value = (s, c) => `<strong>${x.field === '责任人' ? avatar(s, c) : ''}${e(s) || '空'}</strong>`
  const source = b.chats.filter((c) => x.refs.includes(c.编号))
  return `<div class="detailCore">
  <div class="line identifiers">${badge(x.id || '未关联', 'id')}<span>${e(x.field ? x.field + '变更' : '跟进问题')}</span>${badge(label(x), x.question && !x.answer ? 'amber' : openItem(x) ? 'ongoing' : 'mint')}</div>
  <h2>${e(itemName(x))}</h2>
  ${
    q
      ? `<div class="question">${e(questionText(x))}</div>`
      : `<div class="diff"><div><small>原${e(x.field)}</small>${value(x.old, 'slate')}</div><em>${icon('right')}</em><div><small>${x.manual ? '人工补充' : '建议' + e(x.field)}</small>${value(x.value, 'leaf')}</div></div>
    ${b.mode === '浏览器' && !x.manual ? '' : `<p class="why">${icon(x.manual ? 'edit' : 'ai')}<span>${e(x.reason)}</span></p>`}`
  }
    <div class="subhead"><h3>${icon('chat')} 消息依据</h3>${btn('evidence', '全部原文 ' + icon('chevron'), '', 'plain')}</div>
    <div class="quotes">${source
      .map((c) => {
        const parts = c.来源.split(/\s*·\s*/),
          who = parts.at(-1)
        const pattern = !q && x.value && c.内容.includes(x.value)
        const text = pattern
          ? c.内容
              .split(x.value)
              .map(e)
              .join('<mark>' + e(x.value) + '</mark>')
          : e(c.内容)
        return `<div class="quote"><div class="line">${avatar(who, 'sand')}<b>${e(who)}</b>${parts.length > 1 ? '<small>' + e(parts[0]) + '</small>' : ''}<small>${e(c.时间)}</small><code>${e(c.编号)}</code></div><p>${text}</p></div>`
      })
      .join('')}</div>
    ${active ? `<p class="tip">${icon('info')}${{ 当前安排: '留意进度与验收的区别，核实要求执行的动作是否已完成。', 验收条件: '请核实是否明确修订了验收标准。', 责任人: '确认后仅更新责任人，其他字段保持不变。', 截止日: '请核实新日期是否已获确认，避免把期望时间写成承诺。' }[x.field]}</p>` : ''}</div>
  ${
    active
      ? `<footer>${btn('reject', '否决', 'no', 'red')}<div class="line">${btn('edit', '修改建议', 'edit')}${btn('yes', '确认写入', 'check', 'green')}</div></footer>`
      : q
        ? `<footer><p>${e(x.answer && x.answer === questionText(x) ? '已补充核对意见。' : x.answer || '跟进问题不会直接修改任务。')}</p>${btn('answer', x.answer ? '更新记录' : '记录处理', 'edit')}</footer>`
        : `<div class="saved"><strong>本次保存 · ${e(x.final) || '空'}</strong><p>${e(x.note)}</p></div>`
  }`
}
function extra() {
  const b = p?.batches[bi]
  if (view === 'tasks')
    return `<div class="head"><div><h1>任务清单</h1><p>只显示已经确认的字段。</p></div>${btn('home', sample ? '导入数据' : '导入下一批', 'plus')}</div>${p ? taskTable() : ''}`
  if (view === 'messages')
    return `<div class="head"><div><h1>消息原文</h1><p>按导入顺序查看每批消息。</p></div></div>${(
      p?.batches || []
    )
      .map(
        (s, i) =>
          `<section class="log"><header><h2>第 ${i + 1} 批 ${badge(s.chats.length + ' 条')}</h2>${btn('batch-' + i, '查看核对', 'right', 'plain')}</header>${s.chats.map(original).join('')}</section>`,
      )
      .reverse()
      .join('')}`
  return `<div class="head"><div><h1>批次记录</h1><p>查看各批建议、核对决定与跟进问题。</p></div></div>${p.batches
    .map(
      (s, i) =>
        `<section class="log"><header><h2>第 ${i + 1} 批　${e(s.chats[0].编号)} 至 ${e(s.chats.at(-1).编号)}</h2>${btn('batch-' + i, '查看核对', 'right', 'plain')}</header><div class="source">${e(s.model)} · ${s.chats.length} 条消息 · 已处理 ${entries(s).filter((y) => !openItem(y)).length} / ${entries(s).length}</div></section>`,
    )
    .reverse()
    .join('')}`
}
function render() {
  const has = p?.batches.length || 0
  const tab = (id, txt, k, enabled = true) =>
    btn(
      id,
      txt + (id === 'review' && has && pending(p) ? '<b>' + pending(p) + '</b>' : ''),
      k,
      'navtab ' + (view === id ? 'active' : ''),
      'title="' + txt + '" ' + (!enabled || busy ? 'disabled' : ''),
    )
  const name = isSample() ? '春日市集筹备' : taskName?.replace(/\.(csv|json)$/i, '') || '我的工作区'
  root.innerHTML = `<nav>
   <div class="brand"><img src="./logo.svg" alt="">青禾协作</div>
   <div class="links">
     <small>项目工作区</small>
     ${tab('review', '变更核对', 'layers', has)}
     ${tab('tasks', '任务清单', 'table', p)}
     ${tab('messages', '消息原文', 'chat', has)}
     ${tab('history', '批次记录', 'history', has)}
   </div>
   <div class="art"></div>
   <div class="utility">
     ${btn('settings', '分析设置', 'settings', 'navtab', 'title="分析设置" ' + (busy ? 'disabled' : ''))}
     ${btn('help', '使用说明', 'help', 'navtab', 'title="使用说明"')}
     <div class="engine"><i></i>${simulate ? '模拟故障' : e(mode())}</div>
   </div>
  </nav>
  <div class="body">
    <div class="topbar"><div class="line project">${icon('folder')}<b>${e(name)}</b>${isSample() ? badge('示例项目', 'mint') : ''}</div>
    <div class="line tools"><small>${icon('cloud')}${storageError ? '未能保存' : '本地草稿'}</small>
      ${btn('home', '导入数据', 'up', '', busy ? 'disabled' : '')}
      ${btn('export', '导出结果', 'download', 'green', !p || busy ? 'disabled' : '')}
      ${tool('more', '更多操作', 'more')}</div>
    </div>
    <main>${storageError ? '<div class="banner warn">当前存储空间不足，请导出项目文件。</div>' : ''}
    ${warning ? `<div class="banner warn" role="alert">${e(warning)}</div>` : notice ? `<div class="banner">${e(notice)}</div>` : ''}
    ${view === 'upload' ? upload() : view === 'review' ? review() : extra()}
    </main>
  </div>`
  if (view === 'review' && $('.chosen')) {
    const box = $('.queue'),
      pick = $('.chosen'),
      r = pick.getBoundingClientRect(),
      q = box.getBoundingClientRect()
    if (r.bottom > q.bottom || r.top < q.top) box.scrollTop += r.top - q.top
    if (r.right > q.right || r.left < q.left) box.scrollLeft += r.left - q.left
  }
}
function update() {
  save()
  render()
}
function reviewNow() {
  check(p?.batches.length, '请先分析一批聊天记录。')
  bi = p.batches.length - 1
  view = 'review'
  choice = 'all'
  selected = Math.max(0, entries(current(p)).findIndex(openItem))
  notice = warning = ''
  update()
}
async function loadInput(type, file) {
  if (!file || busy) return
  try {
    if (p && pending(p) && type === 'chats') throw new Error('请先完成上一批审核。')
    check(file.size <= 8 * 1024 * 1024, '文件超过 8 MB，请缩小文件后重试。')
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    if (busy) return
    let action
    if (type === 'tasks') {
      const json = /\.json$/i.test(file.name)
      const next = json ? restore(raw) : project(csvParse(raw, columns))
      const same = !json && p?.batches.length && JSON.stringify(next.tasks) === JSON.stringify(p.tasks)
      action = () => {
        const prev = p
        sample = false
        if (!same) p = next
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
      done()
      modal.close()
      update()
    } catch (err) {
      $('#formError').innerText = err.message
    }
  }
}
function actOn(kind) {
  const b = current(p),
    x = b.items[selected]
  const title = { yes: '确认写入', edit: '修改后确认', reject: '否决建议' }[kind]
  const preset = kind === 'yes' ? '核对 ' + x.refs.join('、') + ' 原文，采纳该字段变更。' : ''
  form(
    title,
    `<p>${e(x.id)} · ${e(x.field)}　${e(x.old)} → ${e(x.value)}</p>` +
      (kind === 'edit' ? area('value', '修改后的内容', x.value) : '') +
      area('note', '处理理由', preset),
    title,
    () => {
      decide(
        p,
        selected,
        kind === 'yes' ? '确认' : kind === 'edit' ? '修改后确认' : '否决',
        $('#note').value,
        $('#value')?.value,
      )
      const idx = entries(b).findIndex(openItem)
      if (idx !== -1) selected = idx
      choice = 'all'
      toast(kind === 'reject' ? '已否决，原值保留' : '已更新任务表')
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
    },
  )
}

function download(kind) {
  const content = { csv: () => csvOut(p.tasks), md: () => summary(p), json: () => JSON.stringify(p, null, 2) }
  const names = { csv: '任务表.csv', md: '变更说明.md', json: '项目.json' }
  const a = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([content[kind]()], {
      type: kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/octet-stream',
    }),
  )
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
  sample = false
  p = null
  chats = []
  chatName = taskName = notice = warning = ''
  simulate = false
  view = 'upload'
  choice = 'all'
  bi = selected = 0
  update()
}
function command(act) {
  const b = p?.batches[bi]
  if (busy && !['abort', 'close'].includes(act)) return
  if (act.startsWith('pick-')) return $('#' + act.slice(5)).click()
  if (act.startsWith('select-')) {
    selected = Number(act.slice(7))
    return render()
  }
  if (act.startsWith('filter-')) {
    choice = ['all', 'todo', 'issues', 'done'][Number(act.slice(7))]
    const i = entries(b).findIndex(choose)
    selected = i === -1 ? entries(b).length : i
    return render()
  }
  if (act.startsWith('batch-')) {
    bi = Number(act.slice(6))
    choice = 'all'
    selected = 0
    view = 'review'
    return update()
  }
  switch (act) {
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
        `<h3>1　准备两份 UTF-8 文件</h3><p>清单 CSV · ${columns.join('、')}<br>聊天 CSV · ${messages.join('、')}<br>单份最多 500 行，长内容可分批处理。</p><h3>2　审核每一个字段</h3><p>分析后核对原文，可以改写、否决，也可以人工补充遗漏。确认后立即更新本机任务表。跟进问题单独记录。</p><h3>3　导出并继续</h3><p>CSV 只有六个业务字段。换设备或重置后请先导入项目 JSON 以恢复处理记录，再上传下一批。重复编号且正文相同会跳过，内容冲突将拦截。</p>`,
      )
    case 'review':
      return reviewNow()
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
        taskName = '已确认的任务表'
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
          x.answer = note
          choice = 'all'
        },
      )
    }
    case 'export':
      return show(
        '导出结果',
        `<p>${p.tasks.length} 项任务 · ${p.batches.length} 个批次。${pending(p) ? '还有 ' + pending(p) + ' 条建议未确认，任务表保留对应原值。' : '所有字段建议均已处理。'}</p>` +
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
    case 'csv':
    case 'json':
    case 'md':
      return download(act)
  }
}
document.addEventListener('click', async (evt) => {
  const target = evt.target.closest('button[data-act]')
  if (target)
    try {
      await command(target.dataset.act)
    } catch (err) {
      toast(err.message)
    }
})
root.addEventListener('change', (ev) => {
  if (ev.target.type === 'file') loadInput(ev.target.id, ev.target.files[0])
  if (ev.target.id === 'batch') {
    bi = Number(ev.target.value)
    choice = 'all'
    selected = 0
    render()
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
