#!/usr/bin/env node
/**
 * Optimises everything in the gallery folder and writes galleryMeta.ts.
 *
 *   npm i -D sharp          (Next.js usually has it already)
 *   ffmpeg + ffprobe must be installed (brew install ffmpeg / apt install ffmpeg)
 *
 *   node scripts/optimize-media.mjs --out src/components/work/galleryMeta.ts
 *
 * Options
 *   --dir     gallery folder            (default public/images/work/gallery)
 *   --out     where galleryMeta.ts goes (default ./galleryMeta.ts) – put it next to Projects.ts
 *   --backup  where originals are kept  (default media-originals/gallery)  – NOT inside public/, so they never deploy
 *   --maxw    max picture width         (default 1800)
 *   --vmaxw   max video width           (default 1280)
 *   --crf     video quality, higher = smaller (default 27)
 *
 * Videos  → H.264, audio stripped (they are muted), +faststart (plays before it has fully downloaded), ≤1280 px wide,
 *           plus name.poster.webp (the still frame the gallery shows while the video loads).
 * Pictures→ ≤1800 px wide, re-encoded only when that makes the file smaller.
 * It is safe to run again: it always encodes from the backed-up original.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : dflt;
};
const DIR = path.resolve(arg("dir", "public/images/work/gallery"));
const OUT = path.resolve(arg("out", "galleryMeta.ts"));
const BACKUP = path.resolve(arg("backup", "media-originals/gallery"));
const MAXW = Number(arg("maxw", 1800));
const VMAXW = Number(arg("vmaxw", 1280));
const CRF = String(arg("crf", 27));

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.error("sharp is missing – run: npm i -D sharp");
  process.exit(1);
}

const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.error || r.status !== 0) throw new Error(`${cmd} failed: ${r.error?.message ?? r.stderr?.toString().slice(-600)}`);
  return r.stdout;
};
const mb = (n) => (n / 1048576).toFixed(2) + " MB";

if (!fs.existsSync(DIR)) {
  console.error(`gallery folder not found: ${DIR}`);
  process.exit(1);
}
fs.mkdirSync(BACKUP, { recursive: true });

const meta = {};
const files = fs.readdirSync(DIR).filter((f) => !f.includes(".poster.") && /\.(webp|png|jpe?g|mp4)$/i.test(f)).sort();
let before = 0;
let after = 0;

for (const f of files) {
  const live = path.join(DIR, f);
  const saved = path.join(BACKUP, f);
  if (!fs.existsSync(saved)) fs.copyFileSync(live, saved); // first run: keep the original
  const input = saved; // always encode from the original
  const inSize = fs.statSync(input).size;
  before += inSize;

  if (/\.mp4$/i.test(f)) {
    const probe = JSON.parse(run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:stream_tags=rotate:stream_side_data=rotation", "-of", "json", input]).toString());
    const st = probe.streams[0];
    let w = st.width;
    let h = st.height;
    const rot = Math.abs(Number(st.side_data_list?.[0]?.rotation ?? st.tags?.rotate ?? 0));
    if (rot === 90 || rot === 270) [w, h] = [h, w];
    const tmp = live + ".tmp.mp4";
    run("ffmpeg", [
      "-y", "-v", "error", "-i", input,
      "-an",
      "-vf", `scale='min(${VMAXW},iw)':-2,fps=30`,
      "-c:v", "libx264", "-preset", "slow", "-crf", CRF, "-profile:v", "high", "-pix_fmt", "yuv420p",
      "-movflags", "+faststart",
      tmp,
    ]);
    fs.renameSync(tmp, live);
    // poster = first good frame, as webp
    const png = run("ffmpeg", ["-v", "error", "-ss", "0.1", "-i", live, "-frames:v", "1", "-f", "image2pipe", "-vcodec", "png", "-"]);
    const poster = path.join(DIR, f.replace(/\.mp4$/i, ".poster.webp"));
    await sharp(png).resize({ width: VMAXW, withoutEnlargement: true }).webp({ quality: 78 }).toFile(poster);
    meta[f] = { ratio: Math.round((w / h) * 10000) / 10000 };
    const outSize = fs.statSync(live).size;
    after += outSize + fs.statSync(poster).size;
    console.log(`video  ${f}: ${mb(inSize)} → ${mb(outSize)}  (+ poster)`);
  } else {
    const img = sharp(input, { failOn: "none" }).rotate();
    const m = await img.metadata();
    const rotated = m.orientation && m.orientation >= 5;
    const w0 = rotated ? m.height : m.width;
    const h0 = rotated ? m.width : m.height;
    const scale = w0 > MAXW ? MAXW / w0 : 1;
    const w = Math.round(w0 * scale);
    const h = Math.round(h0 * scale);
    let pipe = sharp(input, { failOn: "none" }).rotate().resize({ width: w, withoutEnlargement: true });
    if (/\.webp$/i.test(f)) pipe = pipe.webp({ quality: 80, effort: 5 });
    else if (/\.png$/i.test(f)) pipe = pipe.png({ compressionLevel: 9, palette: true });
    else pipe = pipe.jpeg({ quality: 82, mozjpeg: true });
    const buf = await pipe.toBuffer();
    const keep = buf.length < inSize || scale < 1;
    fs.writeFileSync(live, keep ? buf : fs.readFileSync(input));
    meta[f] = { ratio: Math.round((w / h) * 10000) / 10000 };
    after += keep ? buf.length : inSize;
    console.log(`image  ${f}: ${mb(inSize)} → ${mb(keep ? buf.length : inSize)}  (${w}×${h})`);
  }
}

const body = Object.entries(meta)
  .map(([k, v]) => `  ${JSON.stringify(k)}: { ratio: ${v.ratio} },`)
  .join("\n");
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(
  OUT,
  `// Generated by scripts/optimize-media.mjs – do not edit by hand. Re-run the script after adding or changing gallery files.\nexport const GALLERY_META: Record<string, { ratio: number }> = {\n${body}\n};\n`,
);
console.log(`\ntotal ${mb(before)} → ${mb(after)}   meta written to ${OUT}`);