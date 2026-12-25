---
name: quick-motion
description: Turns a request into a short animated vertical video (8 to 15 s MP4) by writing a JSON script and running the Motion Director Lite engine. Use when someone in this folder asks for a motion video, an animated Reel or a short video ad.
---

# Quick motion (Motion Director Lite)

1. **Brand.** Read `brand/brand.json`. If it is missing, ask for the name, the HEX colors (background, text, accent) and the real logo file, then save them in the same format as `example/brand/brand.json`. Never draw or invent a logo.
2. **Script.** Write `videos/NAME.json` in the format of `node scripts/motion.js --sample`. Four scene types: `hook`, `list`, `phrase`, `signoff`. Start with a hook that names a real situation, end with the sign-off, never repeat a type back to back.
3. **Copy.** Few words per line. Never invent a number, price, testimonial or client: use only what the person gave you.
4. **Review.** Run `node scripts/motion.js --script=videos/NAME.json --html-only`, open the images in the `snapshots` folder it prints, and fix cut or crowded text by shortening the copy.
5. **Render.** Run the same command without `--html-only` and give the person the path of the MP4.

One render at a time. Do not run `npm audit fix --force`: the versions in `package.json` are the tested ones.
