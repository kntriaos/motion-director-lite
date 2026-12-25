#!/usr/bin/env node
'use strict'
/**
 * motion.js: Motion Director Lite. A JSON script becomes an animated vertical video (HyperFrames + GSAP) in your brand.
 *
 * Usage:
 *   node scripts/motion.js --script=FILE.json [--brand=BRAND_FOLDER] [--duration=8..15]
 *        [--music=file.mp3] [--no-sound] [--html-only] [--out=FOLDER]
 *   node scripts/motion.js --sample             (prints a sample script)
 *
 * Scene types ("type" field): hook, list, phrase, signoff.
 * What the engine enforces: each scene type at most twice, never the same type twice in a row, at most 6 scenes,
 * at least 1.8 s per scene.
 */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const { mixAudio } = require('./mix.js')
const { generate: buildSounds } = require('./sfx.js')

const PACK = path.resolve(__dirname, '..')
const HF_CLI = path.join(path.dirname(require.resolve('hyperframes/package.json')), 'bin', 'hyperframes.mjs')
const GSAP = require.resolve('gsap/dist/gsap.min.js')

const arg = (n, p) => { const a = process.argv.find((x) => x === `--${n}` || x.startsWith(`--${n}=`)); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : p }
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const r3 = (n) => Math.round(n * 1000) / 1000
const log = (...a) => console.log(...a)

const SAMPLE = {
  id: 'my-first-motion',
  duration: 15,
  scenes: [
    { type: 'hook', kicker: 'Your niche here', lines: ['One line', 'that stops', 'the scroll.'], accent: 2, sub: 'One short supporting line.' },
    { type: 'list', title: 'The everyday problem', label: 'MANUAL', items: ['First real pain', 'Second real pain', 'Third real pain'] },
    { type: 'phrase', lines: [{ t: 'Before', color: 'muted', strike: true }, { t: 'becomes' }, { t: 'after.', color: 'accent' }] },
    { type: 'signoff', tagline: 'Your brand line', cta: 'Send us a DM', site: 'yoursite.com' },
  ],
}
if (arg('sample')) { console.log(JSON.stringify(SAMPLE, null, 2)); process.exit(0) }

// ---------- format ----------
const [W, H] = [1080, 1920]
const VERT = H > W
// Safe zone: in vertical, text stays between 20% and 74% of the height and away from the right edge (app buttons).
const X0 = VERT ? 80 : 140
const WIDTH = VERT ? W - 80 - 140 : W - 280
const Y0 = VERT ? Math.round(H * 0.2) : Math.round(H * 0.14)
const HEIGHT = VERT ? Math.round(H * 0.54) : Math.round(H * 0.72)
const fit = (text, max, width = WIDTH, factor = 0.54) => Math.round(Math.max(28, Math.min(max, width / (Math.max(1, String(text).length) * factor))))

// ---------- scenes ----------
// Each scene returns { html, css, tl } and animates inside [t0, t0 + D]. Inner times are a fraction of D,
// with a floor and a ceiling in seconds, so the same scene works in 15 s and in 60 s.
const WEIGHT = { hook: 3.2, list: 4.2, phrase: 3.0, signoff: 3.0 }
const sec = (D, f, min = 0.12, max = 9) => Math.max(min, Math.min(max, D * f))

const SCENES = {
  hook(c, id, t0, D) {
    const lines = (c.lines || []).slice(0, 3)
    const size = Math.min(...lines.map((l) => fit(l, VERT ? 164 : 150)))
    const lineH = Math.round(size * 1.16)
    const top = Y0 + 110
    const step = sec(D, 0.1, 0.16, 0.45)
    const html = `${c.kicker ? `<div class="kicker mono"><i></i>${esc(c.kicker)}</div>` : `<div class="kicker"></div>`}` + lines.map((l, i) => `<div class="ln" style="top:${top + i * lineH}px;height:${lineH}px"><span style="font-size:${size}px;line-height:${lineH}px"${i === (c.accent ?? lines.length - 1) ? ' class="dq"' : ''}>${esc(l)}</span></div>`).join('') + (c.sub ? `<div class="sub" style="top:${top + lines.length * lineH + 46}px">${esc(c.sub)}</div>` : '')
    const css = `#${id} .kicker{position:absolute;left:${X0 + 4}px;top:${Y0}px;font-size:30px;color:var(--muted)}#${id} .kicker i{display:inline-block;width:14px;height:14px;border-radius:50%;background:var(--dq);margin-right:18px}#${id} .ln{position:absolute;left:${X0}px;width:${WIDTH + 60}px;overflow:hidden}#${id} .ln span{display:block;font-weight:700;letter-spacing:-.045em;white-space:nowrap}#${id} .dq{color:var(--dq)}#${id} .sub{position:absolute;left:${X0 + 6}px;width:${Math.min(WIDTH, 820)}px;font-size:44px;font-weight:500;color:var(--muted);line-height:1.25}`
    const tl = [`tl.fromTo('#${id} .kicker',{opacity:0,x:-30},{opacity:1,x:0,duration:.4,ease:'power3.out'},${r3(t0)});`]
    lines.forEach((_, i) => tl.push(`tl.fromTo('#${id} .ln:nth-of-type(${i + 2}) span',{yPercent:${i ? 110 : 60},opacity:${i ? 1 : 0.4}},{yPercent:0,opacity:1,duration:${r3(0.5 + i * 0.08)},ease:'expo.out'},${r3(t0 + i * step)});`))
    tl.push(`tl.fromTo('#${id} .dq',{scale:1},{scale:1.05,transformOrigin:'left center',duration:${r3(sec(D, 0.45, 0.6))},ease:'sine.inOut'},${r3(t0 + lines.length * step + 0.5)});`)
    if (c.sub) tl.push(`tl.fromTo('#${id} .sub',{opacity:0,y:24},{opacity:1,y:0,duration:.5,ease:'power2.out'},${r3(t0 + lines.length * step + 0.35)});`)
    return { html, css, tl }
  },

  list(c, id, t0, D) {
    const items = (c.items || []).slice(0, 6)
    const h = Math.min(128, Math.floor((HEIGHT - 110) / items.length) - 20)
    const size = Math.min(44, ...items.map((t) => fit(t, 44, WIDTH - 220 - String(c.label || '').length * 19, 0.52)))
    const tilts = [-3, 2.2, -1.6, 2.8, -2.4, 1.8]
    const enter = sec(D, 0.42, 0.9, 2.2) / items.length
    const html = `<div class="title mono">${esc(c.title || '')}</div>` + items.map((t, i) => `<div class="it" style="top:${Y0 + 90 + i * (h + 20)}px;height:${h}px;font-size:${size}px"><b></b><span>${esc(t)}</span>${c.label ? `<at>${esc(c.label)}</at>` : ''}</div>`).join('')
    const css = `#${id} .title{position:absolute;left:${X0 + 4}px;top:${Y0}px;font-size:30px;color:var(--muted)}#${id} .it{position:absolute;left:${X0 + 20}px;width:${WIDTH - 40}px;border-radius:26px;background:var(--card);border:2px solid var(--line);display:flex;align-items:center;padding:0 36px;font-weight:500;white-space:nowrap;box-shadow:0 18px 44px rgba(0,0,0,.26)}#${id} .it b{flex:none;width:34px;height:34px;border-radius:10px;border:3px solid var(--muted);margin-right:28px}#${id} .it at{margin-left:auto;padding-left:24px;font-style:normal;font-family:var(--mono);font-size:24px;letter-spacing:.1em;color:var(--muted)}`
    const tl = [`tl.fromTo('#${id} .title',{opacity:0},{opacity:1,duration:.3},${r3(t0 + 0.05)});`]
    const tShake = t0 + sec(D, 0.55, 1.1)
    items.forEach((_, i) => {
      const s = `'#${id} .it:nth-of-type(${i + 2})'`
      tl.push(`tl.fromTo(${s},{y:-260,opacity:0,rotation:${tilts[i] * 3},scale:1.08},{y:0,opacity:1,rotation:${tilts[i]},scale:1,duration:.5,ease:'back.out(1.5)'},${r3(t0 + 0.1 + i * enter)});`)
      tl.push(`tl.to(${s},{x:${i % 2 ? 16 : -16},duration:.07,repeat:9,yoyo:true,ease:'sine.inOut'},${r3(tShake + i * 0.03)});`)
    })
    if (c.label) tl.push(`tl.to('#${id} .it at',{color:COLOR.dq,duration:.2},${r3(tShake - 0.05)});`)
    tl.push(`tl.to('#${id} .it',{scale:.88,opacity:.55,duration:.45,ease:'power2.in',stagger:.03},${r3(t0 + D - 0.75)});`)
    return { html, css, tl }
  },

  phrase(c, id, t0, D) {
    const lines = (c.lines || []).slice(0, 4).map((l) => (typeof l === 'string' ? { t: l } : l))
    const size = Math.min(...lines.map((l) => fit(l.t, VERT ? 196 : 180, WIDTH, 0.56)))
    const lineH = Math.round(size * 1.2)
    const top = Y0 + Math.max(60, Math.round((HEIGHT - lines.length * lineH) / 2))
    const color = (l) => (l.color === 'accent' ? 'var(--dq)' : l.color === 'muted' ? 'var(--muted)' : 'var(--text)')
    const html = lines.map((l, i) => `<div class="g" style="top:${top + i * lineH}px;font-size:${size}px;color:${color(l)}">${esc(l.t)}${l.strike ? '<i class="rs"></i>' : ''}</div>`).join('')
    const css = `#${id} .g{position:absolute;left:${X0 - 4}px;font-weight:700;letter-spacing:-.055em;line-height:1;white-space:nowrap}#${id} .rs{position:absolute;left:-8px;right:-28px;top:52%;height:${Math.max(8, Math.round(size * 0.07))}px;background:var(--dq);border-radius:8px;transform-origin:left center}`
    const step = sec(D, 0.2, 0.3, 0.75)
    const tl = []
    lines.forEach((l, i) => {
      const s = `#${id} .g:nth-child(${i + 1})`
      tl.push(`tl.fromTo('${s}',{x:${W + 40}},{x:0,duration:.5,ease:'expo.out'},${r3(t0 + 0.05 + i * step)});`)
      if (l.strike) tl.push(`tl.fromTo('${s} .rs',{scaleX:0},{scaleX:1,duration:.3,ease:'power3.out',immediateRender:true},${r3(t0 + 0.5 + i * step)});`)
    })
    tl.push(`tl.to('#${id} .g:nth-child(${lines.length})',{scale:1.06,transformOrigin:'left center',duration:${r3(Math.max(0.4, D - lines.length * step - 0.9))},ease:'sine.inOut'},${r3(t0 + 0.6 + (lines.length - 1) * step)});`)
    return { html, css, tl }
  },

  signoff(c, id, t0, D, ctx) {
    const lw = VERT ? 700 : 760
    const cy = Math.round(H * 0.36)
    const html = `${ctx.logo ? `<img src="${ctx.logo}" alt="">` : ''}${c.tagline ? `<div class="tagline mono">${esc(c.tagline)}</div>` : ''}${c.cta ? `<div class="cta">${esc(c.cta)}</div>` : ''}${c.site ? `<div class="site mono">${esc(c.site)}</div>` : ''}`
    const css = `#${id} img{position:absolute;left:${(W - lw) / 2}px;top:${cy}px;width:${lw}px;height:260px;object-fit:contain}#${id} .tagline{position:absolute;left:0;width:${W}px;text-align:center;top:${cy + 290}px;font-size:30px;color:var(--muted)}#${id} .cta{position:absolute;left:${(W - 520) / 2}px;top:${cy + 410}px;width:520px;height:116px;border-radius:58px;background:var(--dq);color:var(--background);font-weight:700;font-size:46px;display:flex;align-items:center;justify-content:center}#${id} .site{position:absolute;left:0;width:${W}px;text-align:center;top:${cy + 575}px;font-size:32px;color:var(--text)}`
    const tl = [
      `tl.fromTo('#${id} img',{scale:1.25,opacity:0},{scale:1,opacity:1,duration:.7,ease:'expo.out'},${r3(t0 + 0.05)});`,
      `tl.fromTo('#${id} .tagline',{opacity:0,y:16},{opacity:1,y:0,duration:.4,ease:'power2.out'},${r3(t0 + 0.5)});`,
      `tl.fromTo('#${id} .cta',{scale:0,opacity:0},{scale:1,opacity:1,duration:.5,ease:'back.out(1.8)',immediateRender:true},${r3(t0 + 0.8)});`,
      `tl.fromTo('#${id} .site',{opacity:0},{opacity:1,duration:.4},${r3(t0 + 1.2)});`,
      `tl.to('#${id} .cta',{scale:1.05,duration:.5,repeat:1,yoyo:true,ease:'sine.inOut'},${r3(t0 + Math.min(1.5, D - 1.1))});`,
    ]
    return { html, css, tl }
  },
}

// Scene exits, a different one at each cut (never just a fade). The last scene does not exit.
const EXITS = [
  (id, t) => `tl.to('#${id} .in',{y:-420,opacity:0,filter:'blur(18px)',duration:.36,ease:'power3.in'},${r3(t - 0.36)});`,
  (id, t, k) => `tl.fromTo('#tr${k}',{scaleX:0,transformOrigin:'left center'},{scaleX:1,duration:.34,ease:'expo.in',immediateRender:true},${r3(t - 0.34)});tl.to('#tr${k}',{scaleX:0,transformOrigin:'right center',duration:.4,ease:'expo.out'},${r3(t + 0.02)});`,
  (id, t) => `tl.to('#${id} .in',{scale:1.9,opacity:0,duration:.38,ease:'power3.in'},${r3(t - 0.38)});`,
  (id, t) => `tl.to('#${id} .in',{x:${-W - 120},duration:.4,ease:'power3.in'},${r3(t - 0.4)});`,
  (id, t, k) => `tl.fromTo('#tr${k}',{opacity:0},{opacity:1,duration:.1,ease:'power2.in',immediateRender:true},${r3(t - 0.1)});tl.to('#tr${k}',{opacity:0,duration:.42,ease:'power2.out'},${r3(t + 0.02)});`,
]

// Scene entrances, a different one at each cut and never on the same axis twice in a row
// (up, from the right, grow, down, from the left). With 6 scenes at most, none is used more than twice.
const ENTRANCES = [
  (id, t) => `tl.fromTo('#${id} .in',{y:140},{y:0,duration:.9,ease:'power2.out'},${r3(t)});`,
  (id, t) => `tl.fromTo('#${id} .in',{x:180},{x:0,duration:.8,ease:'expo.out'},${r3(t)});`,
  (id, t) => `tl.fromTo('#${id} .in',{scale:.9},{scale:1,duration:.85,ease:'power3.out'},${r3(t)});`,
  (id, t) => `tl.fromTo('#${id} .in',{y:-140},{y:0,duration:.9,ease:'power2.out'},${r3(t)});`,
  (id, t) => `tl.fromTo('#${id} .in',{x:-180},{x:0,duration:.8,ease:'expo.out'},${r3(t)});`,
]

// Sound of each change, by the scene that enters. The engine picks an unused sound first,
// to stay within the limits (1 effect every 2.5 s, no file more than 3 times, at least 5 different).
const SOUND_BY_SCENE = {
  list: ['whoosh.wav', 'whoosh-short.wav'], phrase: ['impact.wav', 'whoosh.wav'], signoff: ['shimmer.wav'], hook: ['whoosh-short.wav'],
}
const ALL_SOUNDS = ['whoosh.wav', 'impact.wav', 'whoosh-short.wav', 'shimmer.wav']

function planScenes(scenes, dur) {
  const sum = scenes.reduce((a, c) => a + (Number(c.weight) || WEIGHT[c.type]), 0)
  let t = 0
  return scenes.map((c, i) => {
    const D = (Number(c.weight) || WEIGHT[c.type]) * dur / sum
    const start = t
    const end = i === scenes.length - 1 ? dur : t + D
    t = end
    return { c, start, end }
  })
}

function planSounds(plan, dur) {
  const used = {}
  const sounds = []
  plan.forEach(({ c, start }, i) => {
    if (i === 0) return
    const prefs = SOUND_BY_SCENE[c.type] || ALL_SOUNDS
    const free = (s) => (used[s] || 0) < 3
    const sound = prefs.find((s) => !used[s]) || ALL_SOUNDS.find((s) => !used[s]) || prefs.find(free) || ALL_SOUNDS.find(free)
    if (!sound) return
    used[sound] = (used[sound] || 0) + 1
    const t = c.type === 'signoff' ? start + 0.1 : Math.max(0, start - 0.12)
    sounds.push({ t: r3(t), sound, vol: sound === 'impact.wav' ? 0.9 : sound === 'shimmer.wav' ? 0.8 : 0.7, scene: c.type })
  })
  // limit of 1 effect every 2.5 s: drop the middle ones first, never the sign-off
  const max = Math.max(1, Math.floor(dur / 2.5))
  while (sounds.length > max) {
    const idx = sounds.findIndex((s, k) => k > 0 && s.scene !== 'signoff')
    sounds.splice(idx > 0 ? idx : 0, 1)
  }
  return sounds.map(({ t, sound, vol }) => ({ t, sound, vol }))
}

function build(script, brand, dur, assets) {
  const plan = planScenes(script.scenes, dur)
  const html = [], css = [], tl = []
  plan.forEach(({ c, start: t, end }, i) => {
    const id = `c${i + 1}`
    const r = SCENES[c.type](c, id, t, end - t, assets)
    html.push(`<section id="${id}" class="clip scene" data-start="${r3(t)}" data-duration="${r3(end - t)}"><div class="in">${r.html}</div></section>`)
    css.push(r.css)
    tl.push(`// scene ${i + 1}: ${c.type} (${r3(t)} to ${r3(end)} s)`, ...r.tl)
    if (i > 0) tl.push(ENTRANCES[(i - 1) % ENTRANCES.length](id, t))
    if (i < plan.length - 1) {
      const k = i % EXITS.length
      if (k === 1 || k === 4) html.push(`<div id="tr${i}" class="clip tr ${k === 1 ? 'wipe' : 'flash'}" data-start="${r3(end - 0.4)}" data-duration="0.9"></div>`)
      tl.push(EXITS[k](id, end, i))
    }
  })
  const fonts = assets.fonts.map((f) => `@font-face{font-family:'${f.family}';font-weight:${f.weight};src:url('assets/fonts/${f.file}') format('${f.format}')}`).join('\n')
  return `<!doctype html>
<html lang="en-US">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}" />
<script src="assets/gsap.min.js"></script>
<style>
${fonts}
:root{--dq:${brand.accentColor};--text:${brand.textColor};--muted:${brand.mutedColor};--background:${brand.bgColor};--card:${brand.cardColor};--line:${brand.lineColor};--sans:'${assets.sans}',sans-serif;--mono:'${assets.mono}',monospace}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--background)}
#root{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:var(--background);font-family:var(--sans);color:var(--text)}
.clip{position:absolute;inset:0}
.scene .in{position:absolute;inset:0}
.grid{position:absolute;left:-120px;top:-120px;width:${W + 240}px;height:${H + 240}px;opacity:.16;background-image:radial-gradient(circle,${brand.textColor} 1.6px,rgba(0,0,0,0) 2.2px);background-size:56px 56px}
.halo{position:absolute;left:${-W * 0.18}px;top:${H * 0.22}px;width:${W * 1.36}px;height:${H * 0.58}px;background:radial-gradient(ellipse at 50% 50%,${brand.halo} 0%,rgba(0,0,0,0) 70%)}
.mono{font-family:var(--mono);font-weight:500;letter-spacing:.14em;text-transform:uppercase}
.tr.wipe{background:var(--dq)}
.tr.flash{background:#fff}
${css.join('\n')}
</style>
</head>
<body>
<div id="root" data-composition-id="motion" data-start="0" data-duration="${dur}" data-width="${W}" data-height="${H}" data-fps="30">
<div id="background" class="clip" data-start="0" data-duration="${dur}"><div class="grid"></div></div>
<div id="halo" class="clip" data-start="0" data-duration="${dur}"><div class="halo"></div></div>
${html.join('\n')}
</div>
<script>
const COLOR = { dq: '${brand.accentColor}' };
const tl = gsap.timeline({ paused: true });
// living background: dot grid with a slow diagonal drift and a halo with a slow push (all a function of time)
tl.fromTo('.grid', { x: 0, y: 0 }, { x: -56, y: -112, duration: ${dur}, ease: 'none' }, 0);
tl.fromTo('.halo', { scale: 0.9 }, { scale: 1.15, duration: ${dur}, ease: 'none' }, 0);
${tl.join('\n')}
window.__timelines = window.__timelines || {};
window.__timelines.motion = tl;
</script>
</body>
</html>
`
}

// ---------- brand ----------
const HEX = /^#[0-9a-fA-F]{6}$/
function hexRgb(h) { const x = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)) }
function mix(a, b, f) { const A = hexRgb(a), B = hexRgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * f).toString(16).padStart(2, '0')).join('') }
function readBrand(folder) {
  const file = path.join(folder, 'brand.json')
  if (!fs.existsSync(file)) throw new Error(`could not find ${file}. Copy example/brand/brand.json to the brand/ folder and put your own colors and logo in it.`)
  const j = JSON.parse(fs.readFileSync(file, 'utf8'))
  const c = j.colors || {}
  for (const k of ['background', 'text', 'accent']) if (!HEX.test(String(c[k] || ''))) throw new Error(`brand.json: "colors.${k}" must be a 6-digit HEX, e.g. "#1A1A1A" (got: ${c[k]})`)
  const m = { name: j.name || '', bgColor: c.background, textColor: c.text, accentColor: c.accent }
  m.mutedColor = HEX.test(String(c.muted || '')) ? c.muted : mix(m.textColor, m.bgColor, 0.4)
  m.cardColor = mix(m.bgColor, m.textColor, 0.06)
  m.lineColor = mix(m.bgColor, m.textColor, 0.14)
  const [dr, dg, db] = hexRgb(m.accentColor)
  m.halo = `rgba(${dr},${dg},${db},.26)`
  m.logo = j.logo ? path.resolve(folder, j.logo) : null
  if (m.logo && !fs.existsSync(m.logo)) throw new Error(`brand.json points to the logo ${m.logo}, but that file does not exist`)
  m.icon = j.icon ? path.resolve(folder, j.icon) : null
  m.folder = folder
  return m
}

function validateScript(script, dur) {
  const errors = []
  const scenes = script.scenes
  if (!scenes.length) errors.push('the script has no scenes')
  if (scenes.length > 6) errors.push(`${scenes.length} scenes: the maximum is 6`)
  const count = {}
  scenes.forEach((c, i) => {
    if (!SCENES[c.type]) errors.push(`scene ${i + 1}: unknown type "${c.type}". Valid types: ${Object.keys(SCENES).join(', ')}`)
    count[c.type] = (count[c.type] || 0) + 1
    if (i > 0 && scenes[i - 1].type === c.type) errors.push(`scenes ${i} and ${i + 1} have the same type (${c.type}): two scenes in a row never enter the same way`)
  })
  for (const [t, n] of Object.entries(count)) if (n > (t === 'signoff' ? 1 : 2)) errors.push(`type "${t}" used ${n} times: the limit is ${t === 'signoff' ? 1 : 2} per video`)
  const perScene = dur / Math.max(1, scenes.length)
  if (perScene < 1.8) errors.push(`${scenes.length} scenes in ${dur} s is ${perScene.toFixed(1)} s per scene: cut scenes or make the video longer (minimum 1.8 s per scene)`)
  if (errors.length) throw new Error('SCRIPT REJECTED:\n  - ' + errors.join('\n  - '))
}

function brandFonts(folder, dest) {
  const fonts = []
  let sans = null, mono = null
  const fdir = path.join(folder, 'fonts')
  const ext = { '.ttf': 'truetype', '.otf': 'opentype', '.woff': 'woff', '.woff2': 'woff2' }
  if (fs.existsSync(fdir)) {
    for (const f of fs.readdirSync(fdir).filter((x) => ext[path.extname(x).toLowerCase()])) {
      const isMono = /mono/i.test(f)
      const family = 'Brand' + (isMono ? 'Mono' : 'Sans')
      const weight = /black/i.test(f) ? 900 : /extra ?bold/i.test(f) ? 800 : /bold/i.test(f) && !/semi/i.test(f) ? 700 : /semi/i.test(f) ? 600 : /medium/i.test(f) ? 500 : /light/i.test(f) ? 300 : /variable|\[/i.test(f) ? '100 900' : 400
      const name = f.replace(/[^a-zA-Z0-9.-]/g, '')
      fs.copyFileSync(path.join(fdir, f), path.join(dest, name))
      fonts.push({ family, weight, file: name, format: ext[path.extname(f).toLowerCase()] })
      if (isMono) mono = family; else sans = family
    }
  }
  // no brand font: Inter and JetBrains Mono (OFL license, installed by npm install)
  if (!sans) {
    const dir = path.join(path.dirname(require.resolve('@fontsource/inter/package.json')), 'files')
    for (const p of [400, 500, 700, 800]) {
      const name = `inter-latin-${p}-normal.woff2`
      fs.copyFileSync(path.join(dir, name), path.join(dest, name))
      fonts.push({ family: 'Inter', weight: p, file: name, format: 'woff2' })
    }
    sans = 'Inter'
  }
  if (!mono) {
    const dir = path.join(path.dirname(require.resolve('@fontsource/jetbrains-mono/package.json')), 'files')
    const name = 'jetbrains-mono-latin-500-normal.woff2'
    fs.copyFileSync(path.join(dir, name), path.join(dest, name))
    fonts.push({ family: 'JetBrains Mono', weight: 500, file: name, format: 'woff2' })
    mono = 'JetBrains Mono'
  }
  return { fonts, sans, mono }
}

function hf(args, show = true) {
  const r = spawnSync(process.execPath, [HF_CLI, ...args], { cwd: PACK, encoding: 'utf8', env: { ...process.env, HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1' }, maxBuffer: 1 << 26 })
  if (show) process.stdout.write(String(r.stdout || '').split('\n').filter((l) => !/Render:trace/.test(l)).join('\n'))
  return r
}

// ---------- main ----------
;(async () => {
  const scriptFile = arg('script')
  if (!scriptFile || scriptFile === true) { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0].split('\n').slice(3).map((l) => l.replace(/^ \* ?/, '')).join('\n')); process.exit(1) }
  const script = JSON.parse(fs.readFileSync(path.resolve(scriptFile), 'utf8'))
  const dur = Number(arg('duration', script.duration || 15))
  if (!(dur >= 8 && dur <= 15)) throw new Error('duration out of range (8 to 15 s in the Lite version)')
  script.scenes = script.scenes || []
  validateScript(script, dur)
  const brand = readBrand(path.resolve(String(arg('brand', path.join(PACK, 'brand')))))
  const id = String(script.id || path.basename(scriptFile, '.json')).normalize('NFD').replace(/[^\x00-\x7f]/g, '').replace(/[^a-z0-9-]+/gi, '-').toLowerCase()
  const fmt = `${W}x${H}`
  const proj = path.join(path.resolve(String(arg('out', path.join(PACK, 'videos')))), `${new Date().toLocaleDateString('sv-SE')}_${id}-${dur}s-${fmt}`)
  fs.mkdirSync(path.join(proj, 'assets', 'fonts'), { recursive: true })
  fs.mkdirSync(path.join(proj, 'output'), { recursive: true })
  fs.copyFileSync(GSAP, path.join(proj, 'assets', 'gsap.min.js'))

  const assets = { ...brandFonts(brand.folder, path.join(proj, 'assets', 'fonts')), logo: null, icon: null }
  const copy = (src, name) => { const dest = name + path.extname(src).toLowerCase(); fs.copyFileSync(src, path.join(proj, 'assets', dest)); return 'assets/' + dest }
  if (brand.logo) assets.logo = copy(brand.logo, 'logo')
  if (brand.icon && fs.existsSync(brand.icon)) assets.icon = copy(brand.icon, 'icon')
  else assets.icon = assets.logo
  if (!assets.logo) log('WARNING: this brand has no logo, so the sign-off comes without an image. Always use the real logo.')

  fs.writeFileSync(path.join(proj, 'index.html'), build(script, brand, dur, assets))
  fs.writeFileSync(path.join(proj, 'script.json'), JSON.stringify({ ...script, duration: dur }, null, 2))
  log(`composition: ${path.join(proj, 'index.html')}  (${script.scenes.length} scenes, ${dur} s, ${fmt})`)

  const lint = hf(['lint', proj])
  if (lint.status !== 0 || /\b[1-9]\d* errors?\b/.test(String(lint.stdout))) { console.error('LINT FAILED. Fix it before rendering.'); process.exit(1) }
  // review frames: near the end of each scene (when everything has entered)
  const plan = planScenes(script.scenes, dur)
  const times = plan.map(({ start, end }) => r3(Math.min(dur - 0.3, start + (end - start) * 0.72)))
  fs.rmSync(path.join(proj, 'snapshots'), { recursive: true, force: true })
  hf(['snapshot', proj, '--at', times.join(','), '--no-end', '--describe', 'false'], false)
  log(`review frames: ${path.join(proj, 'snapshots')}`)
  if (arg('html-only')) return

  const silent = path.join(proj, 'output', 'video-no-audio.mp4')
  const t0 = Date.now()
  log('rendering (one video at a time, takes 1 to 5 minutes)...')
  const rr = hf(['render', proj, '--output', silent, '--fps', '30', '--crf', '18', '--workers', '1', '--quiet'], false)
  if (rr.status !== 0 || !fs.existsSync(silent)) { console.error('RENDER FAILED\n' + String(rr.stderr || rr.stdout).slice(-800)); process.exit(1) }
  log(`render: ${((Date.now() - t0) / 1000).toFixed(0)} s`)

  const final = path.join(proj, 'output', `${id}-${dur}s-${fmt}.mp4`)
  const music = typeof arg('music') === 'string' ? path.resolve(arg('music')) : null
  const sounds = arg('no-sound') ? [] : planSounds(plan, dur)
  fs.writeFileSync(path.join(proj, 'sounds.json'), JSON.stringify({ music, bed: !arg('no-sound'), sounds }, null, 2))
  if (arg('no-sound')) fs.copyFileSync(silent, final)
  else {
    buildSounds()
    const { counts } = mixAudio({ video: silent, out: final, dur, sounds, music, musicStart: Number(arg('music-start', 0)), bed: true, videoFolder: proj })
    log(`sound: ${sounds.length} effects (${Object.entries(counts).map(([s, n]) => `${s} x${n}`).join(', ')})${music ? ' + music' : ' + ambient bed'}`)
  }
  fs.writeFileSync(path.join(proj, 'credits.md'), `# Credits\n\n${music ? `- Music: ${path.basename(music)} (check the license of the track and credit the author if it asks for it).\n` : '- No music: ambient bed and effects synthesized by Motion Director Lite (free to use).\n'}- Engine: HyperFrames (HTML + GSAP), rendered locally with Motion Director Lite.\n`)
  const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,duration', '-of', 'csv=p=0', final], { encoding: 'utf8' })
  log(`done: ${final}\n${String(pr.stdout).trim()}`)
})().catch((e) => { console.error('ERROR: ' + e.message); process.exit(1) })
