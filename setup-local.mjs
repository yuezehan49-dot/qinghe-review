import { mkdir, writeFile, rename } from 'node:fs/promises'
import { existsSync, createReadStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const name = 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf'
const target = '.models/' + name
const verify = async (path) => {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(path)) hash.update(bytes)
  if (hash.digest('hex') !== '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597')
    throw Error('文件完整性校验未通过，请核对下载的模型。')
}
await mkdir('.models', { recursive: true })
const npm = [
  'install',
  '--prefix',
  '.models',
  '--no-audit',
  '--no-fund',
  '--ignore-scripts',
  'node-llama-cpp@3.22.5',
]
if (process.env.npm_execpath)
  execFileSync(process.execPath, [process.env.npm_execpath, ...npm], { stdio: 'inherit' })
else execFileSync('npm', npm, { stdio: 'inherit' })
if (!existsSync(target)) {
  console.log('正在下载公开模型，约 2.5 GB。')
  execFileSync(
    'curl',
    [
      '-fL',
      '--retry',
      '2',
      '--proto',
      '=https',
      '--proto-redir',
      '=https',
      'https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/' + name,
      '-o',
      target + '.part',
    ],
    { stdio: 'inherit' },
  )
  await verify(target + '.part')
  await rename(target + '.part', target)
} else await verify(target)
const config = 'MODE=local\nRUNTIME_DIR=./.models\nMODEL_PATH=./' + target + '\n'
if (existsSync('.env'))
  console.log('原 .env 已保留，如需切换为本地模式，请把以下三项写入该文件，随后重启服务。\n' + config)
else await writeFile('.env', config, { flag: 'wx', mode: 0o600 })
console.log('本地模型校验通过。使用 npm start 启动。')
