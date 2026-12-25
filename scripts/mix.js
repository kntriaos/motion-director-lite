'use strict'
/**
 * mix.js: adds sound to the video (effects + music or ambient bed) and enforces the sound limits.
 *
 * Limits (the same effect and the same sound all the way through makes a video feel like spam):
 *   - at most 1 effect every 2.5 s on average (15 s = up to 6 effects, 30 s = up to 12);
 *   - no sound file more than 3 times in one video;
 *   - at least 5 different effects (or all different, when the video has fewer than 5);
 * A word landing on screen does NOT get a sound. Sound is for hero moments, big scene changes and the final logo.
 *
 */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const PACK = path.resolve(__dirname, '..')
const SOUNDS = path.join(PACK, 'sounds')
const r3 = (n) => Math.round(n * 1000) / 1000

function validateSounds(list, dur) {
  const errors = []
  const max = Math.max(1, Math.floor(dur / 2.5))
  if (list.length > max) errors.push(`${list.length} effects in ${dur} s: the limit is ${max} (1 every 2.5 s on average). Cut the ones on words that just land.`)
  const count = {}
  for (const s of list) count[s.sound] = (count[s.sound] || 0) + 1
  for (const [sound, n] of Object.entries(count)) if (n > 3) errors.push(`"${sound}" is used ${n} times: the limit is 3 per video.`)
  const minDifferent = Math.min(5, list.length)
  if (Object.keys(count).length < minDifferent) errors.push(`different effects: ${Object.keys(count).length}, and the minimum here is ${minDifferent}. Vary the sounds.`)
  for (const s of list) if (!(s.t >= 0 && s.t < dur)) errors.push(`effect "${s.sound}" at ${s.t} s is outside the video (0 to ${dur} s).`)
  return { ok: errors.length === 0, errors, counts: count }
}

function resolveSound(sound, videoFolder) {
  const candidates = [path.join(SOUNDS, sound), path.resolve(videoFolder || PACK, sound)]
  const found = candidates.find((c) => fs.existsSync(c))
  if (!found) throw new Error(`effect "${sound}" not found (looked in sounds/ and in the video folder). Run "npm run sounds".`)
  return found
}

function duration(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' })
  return Number(String(r.stdout).trim()) || 0
}

/**
 * mixAudio({ video, out, dur, sounds, music, musicStart, bed, videoFolder })
 * video: MP4 without audio. Returns { counts } or throws with the list of what went over the limit.
 */
function mixAudio(o) {
  const dur = o.dur || duration(o.video)
  const list = (o.sounds || []).map((s) => ({ t: Number(s.t), sound: String(s.sound), vol: s.vol == null ? 0.8 : Number(s.vol) }))
  const v = validateSounds(list, dur)
  if (!v.ok) throw new Error('SOUND REJECTED:\n  - ' + v.errors.join('\n  - '))
  const ins = ['-i', o.video]
  const fc = []
  const labels = []
  let k = 1
  if (o.music) {
    if (!fs.existsSync(o.music)) throw new Error(`music file not found: ${o.music}`)
    ins.push('-ss', String(o.musicStart || 0), '-t', String(dur), '-i', o.music)
    fc.push(`[${k}:a]aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:d=0.3,afade=t=out:st=${r3(Math.max(0, dur - 1.4))}:d=1.4,loudnorm=I=-20:TP=-3,volume=${list.length ? 0.7 : 1}[m]`)
    labels.push('[m]'); k++
  } else if (o.bed !== false && fs.existsSync(path.join(SOUNDS, 'bed.wav'))) {
    ins.push('-t', String(dur), '-i', path.join(SOUNDS, 'bed.wav'))
    fc.push(`[${k}:a]aformat=sample_rates=44100:channel_layouts=stereo,afade=t=in:d=0.6,afade=t=out:st=${r3(Math.max(0, dur - 1.2))}:d=1.2,volume=0.8[m]`)
    labels.push('[m]'); k++
  }
  list.forEach((s, i) => {
    ins.push('-i', resolveSound(s.sound, o.videoFolder))
    const ms = Math.max(0, Math.round(s.t * 1000))
    fc.push(`[${k}:a]aformat=sample_rates=44100:channel_layouts=stereo,adelay=${ms}|${ms},volume=${s.vol}[s${i}]`)
    labels.push(`[s${i}]`); k++
  })
  if (!labels.length) { fs.copyFileSync(o.video, o.out); return { counts: {} } }
  fc.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:duration=longest,atrim=0:${r3(dur)},alimiter=limit=0.89[a]`)
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...ins, '-filter_complex', fc.join(';'), '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(dur), '-movflags', '+faststart', o.out], { encoding: 'utf8', maxBuffer: 1 << 26 })
  if (r.status !== 0) throw new Error('mix failed: ' + String(r.stderr).slice(-600))
  return { counts: v.counts }
}

module.exports = { validateSounds, mixAudio, duration, SOUNDS }
