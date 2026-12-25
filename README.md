# Motion Director Lite: motion graphics with Claude Code, from a short script

Write a short JSON script, or ask Claude Code to write it, and get an animated vertical video as MP4. A free, open source motion graphics skill and engine for Reels, Shorts, TikTok and simple video ads. It renders on your own computer with HyperFrames, GSAP and ffmpeg: no After Effects, no video model, no upload.

[![The example video made by this repository](docs/example.gif)](docs/example.mp4)

The video above came from [`example/script.json`](example/script.json), a 10 line text file. Pedal & Pine is a fictional shop. [Watch it with sound](docs/example.mp4).

We are kntrIA, the authors of this project. We also sell the full version, [Motion Director](https://motion-director.pages.dev/?ref=github), and the table below shows the difference. This repository works on its own, with no account, watermark or time limit.

## Try it

You need [Node.js 22 or newer](https://nodejs.org) and ffmpeg (Windows: `winget install Gyan.FFmpeg`, Mac: `brew install ffmpeg`).

```
git clone https://github.com/kntriaos/motion-director-lite.git
cd motion-director-lite
npm install
npm run check
npm run example
```

The first `npm run check` downloads the render browser, about 270 MB. The video lands in `videos/`, in a folder with the date and the name of the script, under `output/`.

Tested on Windows 10. **We have not tested it on a Mac or on Linux yet.** If you try, an issue telling us what happened helps.

## Make your own

1. Copy `example/brand/brand.json` to `brand/` and change the name, the colors and the logo file.
2. Print a sample script, save it as `my-script.json` and edit the words:
   ```
   node scripts/motion.js --sample
   ```
3. Look at the frames before you render, then render:
   ```
   node scripts/motion.js --script=my-script.json --html-only
   node scripts/motion.js --script=my-script.json
   ```

Or open [Claude Code](https://code.claude.com/docs/en/setup) in this folder and ask in plain words: `make a 12 s video announcing our Tuesday deal`. The skill in `.claude/skills/quick-motion` tells Claude how to write the script, check the frames and render. Claude Code needs its own plan or API key. The engine runs without it.

To use the skill from any folder, install it as a plugin inside Claude Code:

```
/plugin install motion-director-lite --marketplace kntriaos/motion-director-lite
```

That command needs Claude Code 2.1.275 or newer. The other way is `npx skills add kntriaos/motion-director-lite`. Either way, the first time you ask for a video Claude offers to download the engine.

### Scene types

| Type | Fields | What it does |
|---|---|---|
| `hook` | `kicker`, `lines` (up to 3), `accent`, `sub` | Big lines that rise one by one, one of them in your accent color |
| `list` | `title`, `items` (up to 6), `label` | Cards that drop, shake and get stamped with the label |
| `phrase` | `lines` (up to 4, each with `t`, `color`, `strike`) | Words that slide in, with an optional strike through |
| `signoff` | `tagline`, `cta`, `site` | Your logo, the call to action and the address |

The engine rejects a script that uses the same type back to back, any type more than twice, or scenes shorter than 1.8 s. Each cut gets a different exit and entrance.

### Options

`--duration=8..15`, `--brand=FOLDER`, `--music=file.mp3`, `--no-sound`, `--html-only`, `--out=FOLDER`.

## Lite and full version

| | Lite (this repository) | [Motion Director](https://motion-director.pages.dev/?ref=github), $19 |
|---|---|---|
| Scene types in quick mode | 4 | 9 |
| Formats | Vertical 1080 x 1920 | Vertical, portrait 1080 x 1350 and horizontal 1920 x 1080 |
| Length | 8 to 15 s | 6 to 120 s |
| Sound effects | 4, plus an ambient bed | 10, plus an ambient bed |
| Videos designed from zero by Claude | No | Yes, with a written method, 42 techniques and 12 visual languages |
| License | MIT | Personal license, client work allowed, no resale of the kit |

[Watch the example videos](https://motion-director.pages.dev/examples?ref=github).

## Common questions

**Is it a Remotion alternative?** For short typographic videos, it can be. You write scenes and words in JSON and no React code. For anything beyond the four scene types, use [HyperFrames](https://github.com/heygen-com/hyperframes) or Remotion directly.

**Does it generate footage?** No. It animates text, shapes and your logo. There is no AI video model and no credit per video.

**Can I use the videos commercially?** Yes. The code is MIT and the sounds are synthesized here. Check the license of any music you add.

## Licenses

The code in this repository is MIT. No third-party code is bundled: `npm install` downloads HyperFrames (Apache 2.0), GSAP ([Webflow's standard no-charge license](https://gsap.com/standard-license), which does not allow its use in visual, no-code animation builders that compete with Webflow), and the Inter and JetBrains Mono fonts (SIL Open Font License 1.1). Read those licenses if you plan to build a product on top of this.

The sound effects are synthesized by `scripts/sfx.js` with ffmpeg formulas, so nothing in them belongs to a third party.

Not affiliated with Anthropic, HeyGen or Webflow. Claude and Claude Code are trademarks of Anthropic.
