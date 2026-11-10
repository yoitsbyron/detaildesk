// Downloads the source files of a Vercel deployment into a NEW folder.
// It only reads from Vercel. It never changes the deployment or this repo.
//
// Usage (PowerShell, from the detaildesk folder):
//   $env:VERCEL_TOKEN = "your-token"
//   node scripts\recover-vercel-source.mjs
//
// Optional arguments: node scripts\recover-vercel-source.mjs <deployment-url-or-id> <output-folder>

import { mkdir, writeFile, readdir } from 'node:fs/promises'
import path from 'node:path'

const API    = process.env.VERCEL_API || 'https://api.vercel.com'
const TOKEN  = process.env.VERCEL_TOKEN
const TARGET = process.argv[2] || 'detailer-ej85jn4dc-yoitsbyrons-projects.vercel.app'
const OUT    = path.resolve(process.argv[3] || path.join('..', 'detaildesk-live'))

if (!TOKEN) {
  console.error('Set the VERCEL_TOKEN environment variable first. See the usage notes at the top of this file.')
  process.exit(1)
}

async function api(pathname, { raw = false } = {}) {
  const res = await fetch(API + pathname, { headers: { Authorization: `Bearer ${TOKEN}` } })
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    const err = new Error(`${res.status} ${res.statusText} for ${pathname} ${body.slice(0, 200)}`)
    err.status = res.status
    throw err
  }
  return raw ? Buffer.from(await res.arrayBuffer()) : res.json()
}

// The API documents a JSON body with base64 data. Some versions return the raw
// file instead, so accept both.
function decode(buf) {
  try {
    const parsed = JSON.parse(buf.toString('utf8'))
    if (parsed && typeof parsed === 'object' && typeof parsed.data === 'string') {
      return Buffer.from(parsed.data, 'base64')
    }
  } catch { /* not JSON, so it is the raw file */ }
  return buf
}

async function fetchFile(id, uid, q) {
  let lastErr
  for (const version of ['v8', 'v7']) {
    try {
      return decode(await api(`/${version}/deployments/${id}/files/${uid}${q}`, { raw: true }))
    } catch (err) {
      lastErr = err
      if (err.status === 401 || err.status === 403) break
    }
  }
  throw lastErr
}

function flatten(nodes, prefix, files, skipped) {
  for (const node of nodes ?? []) {
    // Never let a file name climb out of the output folder.
    const safeName = String(node.name).replace(/[\\/]/g, '_')
    if (safeName === '..' || safeName === '.') continue
    const rel = prefix ? `${prefix}/${safeName}` : safeName
    if (node.type === 'directory') flatten(node.children, rel, files, skipped)
    else if (node.type === 'file' && node.uid) files.push({ rel, uid: node.uid })
    else skipped.push(`${rel} (${node.type})`)
  }
}

async function main() {
  try {
    const existing = await readdir(OUT)
    if (existing.length > 0) {
      console.error(`Output folder already has files in it: ${OUT}\nDelete it or pass a different folder, then run again.`)
      process.exit(1)
    }
  } catch { /* folder does not exist yet, which is what we want */ }

  console.log(`Looking up deployment ${TARGET} ...`)
  const dep = await api(`/v13/deployments/${encodeURIComponent(TARGET)}`)
  const id = dep.id || dep.uid
  const teamId = dep.team?.id || (String(dep.ownerId || '').startsWith('team_') ? dep.ownerId : null)
  const q = teamId ? `?teamId=${encodeURIComponent(teamId)}` : ''
  const created = dep.createdAt ? new Date(dep.createdAt).toISOString().slice(0, 10) : 'unknown date'
  console.log(`Found ${id} (created ${created}, source: ${dep.source || 'unknown'})`)

  const tree = await api(`/v6/deployments/${id}/files${q}`)
  const files = [], skipped = []
  flatten(tree, '', files, skipped)
  console.log(`${files.length} files to download into ${OUT}`)

  const failed = []
  let done = 0, next = 0
  async function worker() {
    while (next < files.length) {
      const file = files[next++]
      try {
        const data = await fetchFile(id, file.uid, q)
        const dest = path.join(OUT, ...file.rel.split('/'))
        await mkdir(path.dirname(dest), { recursive: true })
        await writeFile(dest, data)
      } catch (err) {
        failed.push(`${file.rel}: ${err.message}`)
      }
      done++
      if (done % 20 === 0 || done === files.length) console.log(`  ${done}/${files.length}`)
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker))

  console.log(`\nSaved ${files.length - failed.length} of ${files.length} files to ${OUT}`)
  if (skipped.length) console.log(`Skipped ${skipped.length} non-file entries:\n  ${skipped.join('\n  ')}`)
  if (failed.length) {
    console.log(`FAILED ${failed.length} files:\n  ${failed.join('\n  ')}`)
    process.exit(2)
  }
}

main().catch(err => { console.error('Recovery failed:', err.message); process.exit(1) })
