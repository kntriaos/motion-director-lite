#!/usr/bin/env node
'use strict'
/**
 * sfx.js: builds the Motion Director Lite sound effects library in sounds/.
 *
 * Every sound is synthesized by ffmpeg from formulas (sine waves, noise with a fixed seed).
 * Nothing is downloaded and nothing belongs to a third party: use them in any video, yours or a client's.
 * Files are built once. Run again with --rebuild to recreate them all.
 *
 * Usage:  npm run sounds            (or: node scripts/sfx.js [--rebuild])
 */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const PACK = path.resolve(__dirname, '..')
const FOLDER = path.join(PACK, 'sounds')

// Each sound: file name, what it is for, and the ffmpeg arguments (lavfi inputs + filter).
// Noise uses a fixed seed: the same command always builds the same file.
const SOUNDS = {
  'whoosh.wav': {
    use: 'big scene change, whip, sweep',
    args: ['-f', 'lavfi', '-i', 'anoisesrc=d=0.6:c=pink:a=0.9:r=44100:seed=11',
      '-af', "bandpass=f=900:w=1.4,volume='0.2+1.6*sin(PI*t/0.6)':eval=frame,afade=t=in:d=0.18,afade=t=out:st=0.32:d=0.28"],
  },
  'whoosh-short.wav': {
    use: 'fast element entrance, flash',
    args: ['-f', 'lavfi', '-i', 'anoisesrc=d=0.28:c=white:a=0.6:r=44100:seed=23',
      '-af', 'highpass=f=1800,lowpass=f=9000,afade=t=in:d=0.08,afade=t=out:st=0.1:d=0.18'],
  },
  'impact.wav': {
    use: 'hero moment, key word that hits, stamp',
    args: ['-f', 'lavfi', '-i', "aevalsrc='0.95*sin(2*PI*(110-70*t)*t)*exp(-5*t)':s=44100:d=0.9",
      '-f', 'lavfi', '-i', 'anoisesrc=d=0.25:c=pink:a=0.35:r=44100:seed=5',
      '-filter_complex', '[1:a]afade=t=out:st=0:d=0.25,highpass=f=1500[n];[0:a][n]amix=inputs=2:normalize=0,afade=t=out:st=0.6:d=0.3'],
  },
  'shimmer.wav': {
    use: 'final logo, calm reveal',
    args: ['-f', 'lavfi', '-i', "aevalsrc='0.4*sin(2*PI*1320*t)*exp(-4*t)+0.25*sin(2*PI*1980*t)*exp(-6*t)+0.15*sin(2*PI*2640*t)*exp(-8*t)':s=44100:d=1.2"],
  },
  'bed.wav': {
    use: 'continuous background texture when the video has no music (low, under everything)',
    args: ['-f', 'lavfi', '-i', "aevalsrc='0.10*sin(2*PI*55*t)+0.07*sin(2*PI*82.5*t+0.6*sin(2*PI*0.1*t))+0.04*sin(2*PI*110*t)*(0.6+0.4*sin(2*PI*0.07*t))':s=44100:d=70",
      '-f', 'lavfi', '-i', 'anoisesrc=d=70:c=brown:a=0.05:r=44100:seed=3',
      '-filter_complex', '[1:a]lowpass=f=400[n];[0:a][n]amix=inputs=2:normalize=0'],
  },
}

function generate(rebuild = false) {
  fs.mkdirSync(FOLDER, { recursive: true })
  const built = []
  for (const [name, s] of Object.entries(SOUNDS)) {
    const file = path.join(FOLDER, name)
    if (!rebuild && fs.existsSync(file)) continue
    const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...s.args, '-ac', '2', '-ar', '44100', file], { encoding: 'utf8' })
    if (r.error) throw new Error('ffmpeg not found. Install ffmpeg (see the README) and run again.')
    if (r.status !== 0) throw new Error(`ffmpeg failed on ${name}: ${String(r.stderr).slice(-400)}`)
    built.push(name)
  }
  fs.writeFileSync(path.join(FOLDER, 'README.txt'), 'Sounds synthesized by scripts/sfx.js (Motion Director Lite). Free to use in any video.\n\n' + Object.entries(SOUNDS).map(([n, s]) => `${n}: ${s.use}`).join('\n') + '\n')
  return built
}

module.exports = { generate, SOUNDS, FOLDER }

if (require.main === module) {
  try {
    const built = generate(process.argv.includes('--rebuild'))
    console.log(built.length ? `sounds built: ${built.join(', ')}` : 'sound library already exists')
    console.log(`folder: ${FOLDER}`)
  } catch (e) { console.error('ERROR: ' + e.message); process.exit(1) }
}
