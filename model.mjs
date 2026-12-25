import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { parseEnv } from 'node:util'
import { fields } from './web/core.mjs'
const file = (name) => readFile(new URL(name, import.meta.url), 'utf8')
const env = { ...parseEnv(await file('.env').catch(() => '')), ...process.env }
export const local = env.MODE === 'local'
const remote = 'https://apiex.cc/gateway/v1'
const endpoint = env.APIEX_BASE_URL || remote
export const config = {
  model: local ? 'Qwen3-4B-Instruct-2507 · Q4_K_M' : 'glm-5.3-flash',
  mode: local ? '本地推理' : 'APIex',
  ready: !!(local ? env.MODEL_PATH : env.APIEX_KEY),
}
const str = { type: 'string' },
  refs = { type: 'array', items: str, minItems: 1 }
const schema = {
  type: 'object',
  properties: {
    changes: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: str, field: { enum: fields }, value: str, refs, reason: str },
      },
    },
    issues: { type: 'array', items: { type: 'object', properties: { id: str, question: str, refs } } },
  },
}
let engine
async function loadLocal() {
  const pkg = env.RUNTIME_DIR
    ? pathToFileURL(createRequire(resolve(env.RUNTIME_DIR, 'index.cjs')).resolve('node-llama-cpp')).href
    : 'node-llama-cpp'
  const { getLlama, LlamaChatSession } = await import(pkg)
  const llama = await getLlama({ build: 'never', logLevel: 'error' })
  const model = await llama.loadModel({ modelPath: resolve(env.MODEL_PATH) })
  const grammar = await llama.createGrammarForJsonSchema(schema)
  return { model, grammar, LlamaChatSession }
}
async function inferLocal(system, data, signal) {
  engine ??= loadLocal().catch((e) => {
    engine = null
    throw e
  })
  const { model, grammar, LlamaChatSession } = await engine
  const ctx = await model.createContext({ contextSize: 8192 })
  try {
    if (model.tokenize(system + data).length > 5400) throw new Error('本批过长，请拆分聊天后重试。')
    const session = new LlamaChatSession({
      contextSequence: ctx.getSequence(),
      systemPrompt: system,
      autoDisposeSequence: true,
    })
    return await session.prompt(data, { grammar, maxTokens: 2400, temperature: 0.15, signal })
  } finally {
    await ctx.dispose()
  }
}
async function inferRemote(system, data, signal, failureTest) {
  const base = failureTest ? 'http://127.0.0.1:1' : endpoint.replace(/\/+$/, '')
  if (!failureTest && base !== remote) throw new Error('请核对 APIex 地址。')
  if (!env.APIEX_KEY && !failureTest) throw new Error('请先在服务端 .env 配置 APIEX_KEY 并重启。')
  const response = await fetch(base + '/chat/completions', {
    method: 'POST',
    redirect: 'error',
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...(!failureTest ? { Authorization: 'Bearer ' + env.APIEX_KEY } : {}),
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.15,
      max_tokens: 3000,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: data },
      ],
    }),
  })
  if (!response.ok)
    throw new Error(
      'APIex 返回 ' +
        response.status +
        ({ 401: '，请检查密钥是否已失效。', 429: '，请稍后重试或检查额度。' }[response.status] ||
          '，请检查接口配置。'),
    )
  return (await response.json()).choices?.[0]?.message?.content
}
export async function analyze(
  { version, tasks, chats },
  failureTest = false,
  signal = AbortSignal.timeout(180000),
) {
  if (!['v1', 'v2', 'v3', 'v4'].includes(version)) throw new Error('请选择提示词版本。')
  const system =
    (await file('prompts/' + version + '.txt')) +
    (version === 'v4' ? '' : '\n' + (await file('prompts/format.txt')))
  const data = JSON.stringify({ 当前任务表: tasks, 本批消息: chats })
  const start = Date.now()
  const raw =
    local && !failureTest
      ? await inferLocal(system, data, signal)
      : await inferRemote(system, data, signal, failureTest)
  if (typeof raw !== 'string' || !raw.trim()) throw new Error('模型未返回内容。')
  const clean = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
  let result
  try {
    result = JSON.parse(clean)
  } catch {
    throw new Error('模型输出不是有效 JSON，请重试或缩小批次。')
  }
  return { model: config.model, mode: config.mode, version, ms: Date.now() - start, raw, result }
}
