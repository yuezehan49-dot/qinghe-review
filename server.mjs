import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'
import { validate, columns, messages, check } from './web/core.mjs'
import { analyze, config } from './model.mjs'
const env = {
  ...parseEnv(await readFile(new URL('.env', import.meta.url), 'utf8').catch(() => '')),
  ...process.env,
}
const preview = process.argv.includes('--static')
const port = Number(env.PORT || (preview ? 4180 : 4177))
const types = {
  '/hills.svg': 'image/svg+xml',
  '/extract.mjs': 'text/javascript',
  '/risk.mjs': 'text/javascript',
  '/values.mjs': 'text/javascript',
  '/draft.mjs': 'text/javascript',
  '/retractions.mjs': 'text/javascript',
  '/demo.mjs': 'text/javascript',
  '/': 'text/html',
  '/style.css': 'text/css',
  '/app.mjs': 'text/javascript',
  '/core.mjs': 'text/javascript',
  '/logo.svg': 'image/svg+xml',
}
let busy = false
http
  .createServer(async (req, res) => {
    const send = (n, obj, type = 'application/json') => {
      res.writeHead(n, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      })
      res.end(type === 'application/json' ? JSON.stringify(obj) : obj)
    }
    try {
      if (!['localhost:' + port, '127.0.0.1:' + port].includes(req.headers.host))
        return send(403, { error: '仅允许本机使用。' })
      if (req.method === 'GET' && Object.hasOwn(types, req.url)) {
        const data = await readFile(
          new URL('./web' + (req.url === '/' ? '/index.html' : req.url), import.meta.url),
        )
        const content =
          req.url === '/' && !preview
            ? data.toString().replace('<head>', '<head><meta name="local-app" content="yes">')
            : data
        return send(200, content, types[req.url])
      }
      if (preview) return send(404, { error: '浏览器模式不访问服务端模型。' })
      if (req.method === 'GET' && req.url === '/config') return send(200, config)
      if (req.method !== 'POST' || req.url !== '/api/analyze') return send(404, { error: '地址不存在。' })
      if (
        req.headers.origin !== 'http://' + req.headers.host ||
        req.headers['content-type'] !== 'application/json'
      )
        return send(403, { error: '仅允许从本机网页发起分析。' })
      const chunks = []
      let size = 0
      for await (const c of req) {
        size += c.length
        check(size <= 900000, '文件过大，请拆分。')
        chunks.push(c)
      }
      const input = JSON.parse(Buffer.concat(chunks))
      const tasks = validate(input.tasks, columns),
        chats = validate(input.chats, messages)
      if (busy) return send(429, { error: '已有分析正在进行，请稍后重试。' })
      busy = true
      const abort = new AbortController()
      res.on('close', () => abort.abort())
      try {
        const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(180000)])
        const result = await analyze(
          { tasks, chats, version: input.version },
          input.failureTest === true,
          signal,
        )
        send(200, result)
      } finally {
        busy = false
      }
    } catch (e) {
      if (!res.destroyed)
        send(400, {
          error: /^[\u4e00-\u9fff]|^APIex |^CSV /.test(e.message)
            ? e.message
            : e.name === 'TimeoutError'
              ? '分析超时，请拆分后重试。'
              : '调用失败，请检查连接或本地模型配置后重试。',
        })
    }
  })
  .listen(port, '127.0.0.1', () =>
    console.log(
      `青禾协作 http://127.0.0.1:${port} · ${preview ? '静态预览' : config.mode + ' · ' + config.model}`,
    ),
  )
