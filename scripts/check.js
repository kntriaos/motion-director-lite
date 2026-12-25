#!/usr/bin/env node
'use strict'
// check.js: confirms this computer can render (Node 22+, ffmpeg, ffprobe, packages, HyperFrames browser).
const { spawnSync } = require('child_process')
const path = require('path')

let ok = true
const line = (good, txt, hint) => { console.log(`${good ? '[ok]   ' : '[MISSING]'} ${txt}${!good && hint ? `\n        ${hint}` : ''}`); if (!good) ok = false }

const major = Number(process.versions.node.split('.')[0])
line(major >= 22, `Node.js ${process.versions.node} (needs 22 or newer)`, 'Install the LTS version from https://nodejs.org and open a new terminal.')
for (const bin of ['ffmpeg', 'ffprobe']) {
  const r = spawnSync(bin, ['-version'], { encoding: 'utf8' })
  line(!r.error && r.status === 0, `${bin} ${r.stdout ? String(r.stdout).split('\n')[0].split(' ')[2] : ''}`, 'Install ffmpeg (Windows: winget install Gyan.FFmpeg | Mac: brew install ffmpeg) and open a new terminal.')
}
for (const p of ['hyperframes', 'gsap', '@fontsource/inter', '@fontsource/jetbrains-mono']) {
  let found = true
  try { require.resolve(p + '/package.json') } catch { found = false }
  line(found, `package ${p}`, 'Run "npm install" inside the Motion Director Lite folder.')
}
if (ok) {
  const hf = path.join(path.dirname(require.resolve('hyperframes/package.json')), 'bin', 'hyperframes.mjs')
  const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1' }
  console.log('\nChecking the render browser (the first time, it downloads the HyperFrames Chrome, about 270 MB)...')
  const b = spawnSync(process.execPath, [hf, 'browser', 'ensure'], { encoding: 'utf8', env, maxBuffer: 1 << 26 })
  line(b.status === 0, 'HyperFrames render browser', 'Could not download the HyperFrames Chrome. Check your connection and run "npm run check" again.')
  if (b.status !== 0) console.log(String(b.stderr || b.stdout).replace(/\x1b\[[0-9;]*m/g, '').trim().slice(-600))
}
console.log(ok ? '\nAll set. Try it with: npm run example' : '\nFix the [MISSING] items and run "npm run check" again.')
process.exit(ok ? 0 : 1)
