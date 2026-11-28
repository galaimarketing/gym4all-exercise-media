#!/usr/bin/env node
/**
 * Batch LocalSR Illustration Best (ESRGAN HFA2k ×4) over openGym 180² stills.
 * Writes 720² WebP into ./still/<id>.webp (resume-safe).
 *
 * Requires: ../tools/local-upscale/.venv with localsr + models in
 *           ../tools/local-upscale-trial/models
 *
 * Usage:
 *   node batch-localsr-hfa2k.mjs
 *   node batch-localsr-hfa2k.mjs --limit 50
 *   node batch-localsr-hfa2k.mjs --chunk 80
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const ROOT = join(here, '..')
const SRC = join(ROOT, 'openGym/catalogue/media/still')
const STILL = join(here, 'still')
const WORK = join(here, '_localsr_work')
const PNG = join(WORK, 'png')
const OUT_CHUNK = join(WORK, 'out')
const LSR = join(ROOT, 'tools/local-upscale/.venv/bin/localsr')
const MODEL_DIR = join(ROOT, 'tools/local-upscale-trial/models')
const MODEL = 'esrgan_hfa2k_x4'
const OUT_PX = 720
const CHUNK = process.argv.includes('--chunk')
  ? Number(process.argv[process.argv.indexOf('--chunk') + 1])
  : 60
const LIMIT = process.argv.includes('--limit')
  ? Number(process.argv[process.argv.indexOf('--limit') + 1])
  : 0

if (!existsSync(LSR)) {
  console.error('Missing localsr at', LSR)
  process.exit(1)
}
if (!existsSync(join(MODEL_DIR, '4xHFA2k.pth'))) {
  console.error('Missing HFA2k weights in', MODEL_DIR)
  process.exit(1)
}

for (const d of [STILL, PNG, OUT_CHUNK]) mkdirSync(d, { recursive: true })

const ids = readdirSync(SRC)
  .filter(f => f.endsWith('.webp'))
  .map(f => f.replace(/\.webp$/, ''))
  .sort()
const todo = []
for (const id of (LIMIT > 0 ? ids.slice(0, LIMIT) : ids)) {
  const dest = join(STILL, `${id}.webp`)
  if (existsSync(dest)) {
    try {
      const m = await sharp(dest).metadata()
      if ((m.width || 0) >= OUT_PX && (m.height || 0) >= OUT_PX) continue
    } catch { /* redo */ }
  }
  todo.push(id)
}

console.log(`HFA2k ×4 → ${OUT_PX}² WebP | todo ${todo.length}/${ids.length} | chunk ${CHUNK}`)
const t0 = Date.now()
let done = 0
let failed = 0
const failures = []

for (let i = 0; i < todo.length; i += CHUNK) {
  const batch = todo.slice(i, i + CHUNK)
  // Fresh chunk dirs
  for (const f of readdirSync(PNG)) unlinkSync(join(PNG, f))
  for (const f of readdirSync(OUT_CHUNK)) unlinkSync(join(OUT_CHUNK, f))

  const pngs = []
  for (const id of batch) {
    const png = join(PNG, `${id}.png`)
    await sharp(join(SRC, `${id}.webp`)).png().toFile(png)
    pngs.push(png)
  }

  const env = { ...process.env, LOCALSR_MODEL_DIR: MODEL_DIR }
  const r = spawnSync(
    LSR,
    ['process', ...pngs, '--output', OUT_CHUNK, '--model', MODEL, '--device', 'auto', '--scale', '4', '--format', 'webp', '--json'],
    { env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  )
  if (r.status !== 0) {
    console.error(`\nchunk ${i / CHUNK + 1} localsr exit ${r.status}`)
    console.error((r.stderr || r.stdout || '').slice(-2000))
  }

  for (const id of batch) {
    const produced = join(OUT_CHUNK, `${id}_localsr_4x.webp`)
    const dest = join(STILL, `${id}.webp`)
    if (!existsSync(produced)) {
      failed++
      failures.push(id)
      continue
    }
    // Re-encode slightly for size; keep full 720
    await sharp(produced)
      .webp({ quality: 88, effort: 4 })
      .toFile(dest + '.tmp')
    renameSync(dest + '.tmp', dest)
    done++
  }

  const elapsed = (Date.now() - t0) / 1000
  const rate = done / Math.max(elapsed, 1)
  const left = todo.length - done - failed
  const eta = rate > 0 ? left / rate : 0
  process.stdout.write(
    `\r  ${done + failed}/${todo.length} done=${done} fail=${failed} ${rate.toFixed(2)}/s eta=${(eta / 60).toFixed(1)}m   `,
  )
}

writeFileSync(
  join(here, 'localsr-hfa2k-stats.json'),
  JSON.stringify({
    model: MODEL,
    outPx: OUT_PX,
    total: ids.length,
    processed: done,
    failed,
    failures: failures.slice(0, 200),
    seconds: (Date.now() - t0) / 1000,
  }, null, 2),
)
console.log(`\nFinished processed=${done} failed=${failed} in ${((Date.now() - t0) / 60000).toFixed(1)}m`)
if (failed) process.exit(2)
