#!/usr/bin/env node
/**
 * Build sharper catalogue stills for Gym4all hosted.
 *
 * Priority:
 *  1) free-exercise-db (Unlicense) photo when the exercise name matches → ~540² WebP
 *  2) otherwise upscale openGym/Gym Visual 180² still → 360² WebP (lanczos + light sharpen)
 *
 * Output: ./still/<id>.webp  (+ ./still-map.json for debugging)
 */
import { createWriteStream, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const OUT = join(here, 'still')
const CAT = join(here, '../openGym/catalogue/exercises')
const SRC_STILL = 'https://raw.githubusercontent.com/DuarteSantos8/openGym/main/catalogue/media/still/'
const FEDB_JSON = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json'
const FEDB_IMG = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/'
const CONCURRENCY = 12
const HD = 540
const UP = 360

mkdirSync(OUT, { recursive: true })

const norm = s => String(s || '')
  .normalize('NFKD').replace(/\p{M}/gu, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()

async function fetchBuf(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'gym4all-media-builder/1' } })
      if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`)
      return Buffer.from(await r.arrayBuffer())
    } catch (e) {
      last = e
      await new Promise(r => setTimeout(r, 250 * (i + 1)))
    }
  }
  throw last
}

function buildFedbIndex(fedb) {
  const byName = new Map()
  for (const e of fedb) {
    if (!e?.images?.[0]) continue
    const keys = [norm(e.name), norm(e.id.replace(/_/g, ' '))]
    for (const k of keys) if (k && !byName.has(k)) byName.set(k, e)
  }
  return byName
}

function matchFedb(name, byName) {
  const n = norm(name)
  if (!n) return null
  if (byName.has(n)) return { e: byName.get(n), how: 'exact' }
  const stripped = n.replace(/\b(male|female|left|right|version|v\d+)\b/g, '').replace(/\s+/g, ' ').trim()
  if (stripped && byName.has(stripped)) return { e: byName.get(stripped), how: 'strip' }
  const toks = new Set(n.split(' ').filter(Boolean))
  if (toks.size < 2) return null
  let best = null, bestSc = 0
  for (const [fn, fe] of byName) {
    const ft = new Set(fn.split(' ').filter(Boolean))
    if (!ft.size) continue
    let inter = 0
    for (const t of toks) if (ft.has(t)) inter++
    const sc = inter / (toks.size + ft.size - inter)
    if (sc > bestSc) { bestSc = sc; best = fe }
  }
  if (best && bestSc >= 0.88) return { e: best, how: 'jaccard' }
  return null
}

async function toHdFromPhoto(buf) {
  return sharp(buf)
    .rotate()
    .resize(HD, HD, { fit: 'cover', position: 'centre', kernel: sharp.kernel.lanczos3 })
    .webp({ quality: 80, effort: 4 })
    .toBuffer()
}

async function toUpFromStill(buf) {
  return sharp(buf)
    .resize(UP, UP, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .sharpen({ sigma: 0.9, m1: 1.0, m2: 0.5 })
    .webp({ quality: 84, effort: 4 })
    .toBuffer()
}

async function mapPool(items, limit, fn) {
  let i = 0, done = 0
  const workers = Array.from({ length: limit }, async () => {
    while (true) {
      const idx = i++
      if (idx >= items.length) return
      await fn(items[idx], idx)
      done++
      if (done % 200 === 0 || done === items.length) {
        process.stdout.write(`\r  ${done}/${items.length}`)
      }
    }
  })
  await Promise.all(workers)
  process.stdout.write('\n')
}

const fedb = await (await fetch(FEDB_JSON)).json()
const byName = buildFedbIndex(fedb)
const ids = readFileSync('/tmp/still-list.txt', 'utf8').trim().split('\n').map(f => f.replace(/\.webp$/, ''))
const names = new Map()
for (const id of ids) {
  const p = join(CAT, `${id}.json`)
  if (!existsSync(p)) continue
  try { names.set(id, JSON.parse(readFileSync(p, 'utf8')).name || '') } catch { /* skip */ }
}

const stats = { hd: 0, up: 0, skip: 0, fail: 0 }
const map = {}

console.log(`Building ${ids.length} stills → ${OUT}`)
await mapPool(ids, CONCURRENCY, async (id) => {
  const dest = join(OUT, `${id}.webp`)
  if (existsSync(dest)) {
    stats.skip++
    return
  }
  const hit = matchFedb(names.get(id), byName)
  try {
    let out, kind
    if (hit) {
      const imgPath = hit.e.images[0]
      const buf = await fetchBuf(FEDB_IMG + imgPath)
      out = await toHdFromPhoto(buf)
      kind = 'fedb'
      stats.hd++
      map[id] = { src: 'fedb', img: imgPath, how: hit.how }
    } else {
      const buf = await fetchBuf(SRC_STILL + id + '.webp')
      out = await toUpFromStill(buf)
      kind = 'up'
      stats.up++
      map[id] = { src: 'up360' }
    }
    writeFileSync(dest, out)
  } catch (e) {
    stats.fail++
    map[id] = { src: 'fail', err: String(e.message || e).slice(0, 120) }
  }
})

writeFileSync(join(here, 'still-map.json'), JSON.stringify(map))
writeFileSync(join(here, 'build-stats.json'), JSON.stringify({ ...stats, total: ids.length, at: new Date().toISOString() }, null, 2))
console.log(stats)
