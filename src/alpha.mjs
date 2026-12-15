// Transparent effect assets (render --alpha): the film's page drawn on nothing, captured as RGBA
// PNGs, cropped to what was drawn, then a PNG sequence, sprite sheets, WebM (VP9 alpha), MOV
// (ProRes 4444), a GIF preview and a contact sheet over a dark and a checkerboard background.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** Largest sprite sheet side most GPUs (and every mobile one in use) accept. */
export const SHEET_MAX = 4096;
/** Background of the contact sheet's dark half: a typical game HUD. */
const DARK = "0x1f2129";

/** Union of ffmpeg bbox lines ("x1:10 x2:20 y1:5 y2:9"); frames with nothing drawn print none. */
export function unionBox(log) {
  let box = null;
  for (const m of String(log).matchAll(/x1:(-?\d+)\s+x2:(-?\d+)\s+y1:(-?\d+)\s+y2:(-?\d+)/g)) {
    const [x1, x2, y1, y2] = m.slice(1).map(Number);
    if (x2 < x1 || y2 < y1) continue;
    box = box ? { x1: Math.min(box.x1, x1), y1: Math.min(box.y1, y1), x2: Math.max(box.x2, x2), y2: Math.max(box.y2, y2) } : { x1, y1, x2, y2 };
  }
  return box;
}

/** The drawn box grown by pad, kept inside w × h, with even sides (VP9 alpha and yuv need them). */
export function trimBox(box, { pad = 8, w, h }) {
  let x = Math.max(0, box.x1 - pad),
    y = Math.max(0, box.y1 - pad),
    cw = Math.min(w, box.x2 + 1 + pad) - x,
    ch = Math.min(h, box.y2 + 1 + pad) - y;
  if (cw % 2) cw + x < w ? cw++ : x > 0 ? (x--, cw++) : cw--;
  if (ch % 2) ch + y < h ? ch++ : y > 0 ? (y--, ch++) : ch--;
  return { x, y, w: cw, h: ch };
}

/** A canvas point in frame pixels after crop and scale, and as a 0–1 pivot from the top left. */
export function anchorIn([x, y], crop, size) {
  const fx = ((x - crop.x) * size.w) / crop.w,
    fy = ((y - crop.y) * size.h) / crop.h;
  return { x: +fx.toFixed(1), y: +fy.toFixed(1), pivot: [+(fx / size.w).toFixed(4), +(fy / size.h).toFixed(4)] };
}

/** Largest scale (two decimals) at which count frames of w × h fit on one sheet. */
export function fitScale(count, w, h, max = SHEET_MAX) {
  for (let s = 1; s > 0.05; s = Math.round((s - 0.01) * 100) / 100) {
    const z = scaledSize(w, h, s);
    const l = sheetLayout(count, z.w, z.h, max);
    if (l && l.sheets === 1) return s;
  }
  return 0.05;
}

/** Output frame size after --scale: even sides, at least 2 px. */
export function scaledSize(w, h, scale = 1) {
  const even = (v) => Math.max(2, Math.round((v * scale) / 2) * 2);
  return scale === 1 ? { w, h } : { w: even(w), h: even(h) };
}

/**
 * Grid for count frames of fw × fh on sheets no larger than max × max: close to square, as many
 * frames per sheet as fit, more sheets when they don't. null when a single frame is too big.
 */
export function sheetLayout(count, fw, fh, max = SHEET_MAX) {
  const maxCols = Math.floor(max / fw),
    maxRows = Math.floor(max / fh);
  if (!maxCols || !maxRows || !count) return null;
  const per = Math.min(count, maxCols * maxRows);
  let cols = Math.min(maxCols, Math.max(1, Math.ceil(Math.sqrt((per * fh) / fw)))),
    rows = Math.ceil(per / cols);
  if (rows > maxRows) ((rows = maxRows), (cols = Math.ceil(per / rows)));
  return { cols, rows, sheets: Math.ceil(count / (cols * rows)), width: cols * fw, height: rows * fh };
}

function ffmpeg(args) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", ...args], { encoding: "utf8", maxBuffer: 256 << 20 });
  if (r.error) throw new Error(r.error.code === "ENOENT" ? "ffmpeg not found" : r.error.message);
  if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr.trim().split("\n").slice(-6).join("\n"));
  return r.stderr;
}

/**
 * The box anything was drawn in (alpha ≥ 4 of 255) across all frames, and the lowest alpha seen
 * in any frame (255 = every pixel opaque: the drawing painted a background).
 */
export function measureAlpha(pattern, fps) {
  const log = ffmpeg(["-v", "info", "-framerate", String(fps), "-i", pattern, "-vf", "alphaextract,bbox=min_val=4,signalstats,metadata=mode=print:key=lavfi.signalstats.YMIN,metadata=mode=print:key=lavfi.signalstats.YAVG", "-f", "null", "-"]);
  const perFrame = frameStats(log);
  const mins = perFrame.map((f) => f.min).filter((v) => v !== null);
  return { box: unionBox(log), minAlpha: mins.length ? Math.min(...mins) : null, frames: perFrame.length, perFrame };
}

/** Per frame from an ffmpeg log: its drawn box (or null), lowest alpha and mean alpha (coverage). */
export function frameStats(log) {
  const frames = [];
  let cur = null;
  for (const line of String(log).split("\n")) {
    const b = /\bn:\s*(\d+).*?x1:(-?\d+)\s+x2:(-?\d+)\s+y1:(-?\d+)\s+y2:(-?\d+)/.exec(line);
    if (b) {
      const [n, x1, x2, y1, y2] = b.slice(1).map(Number);
      frames[n] ??= { n, box: null, min: null, mean: 0 };
      if (x2 >= x1 && y2 >= y1) frames[n].box = { x1, y1, x2, y2 };
      continue;
    }
    const f = /\bframe:(\d+)\s+pts:/.exec(line);
    if (f) {
      cur = Number(f[1]);
      frames[cur] ??= { n: cur, box: null, min: null, mean: 0 };
      continue;
    }
    const m = /lavfi\.signalstats\.(YMIN|YAVG)=([\d.]+)/.exec(line);
    if (m && cur !== null) frames[cur][m[1] === "YMIN" ? "min" : "mean"] = Number(m[2]);
  }
  return Array.from({ length: frames.length }, (_, i) => frames[i] ?? { n: i, box: null, min: null, mean: 0 });
}

/** Frames whose drawing reaches each canvas edge: {left: [3, 4], top: [0, 1, 2]}. */
export function edgeFrames(perFrame, w, h) {
  const out = {};
  for (const f of perFrame) {
    if (!f.box) continue;
    const hit = [f.box.x1 <= 0 && "left", f.box.y1 <= 0 && "top", f.box.x2 >= w - 1 && "right", f.box.y2 >= h - 1 && "bottom"].filter(Boolean);
    for (const e of hit) (out[e] ??= []).push(f.n);
  }
  return out;
}

/** "0–2, 7" from [0, 1, 2, 7]. */
export function ranges(ns) {
  const out = [];
  for (const n of ns) {
    const last = out.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else out.push([n, n]);
  }
  return out.map(([a, b]) => (a === b ? String(a) : a + "–" + b)).join(", ");
}

/** count frames to show: evenly spaced, and the fullest frame (the peak of an effect) always in. */
export function previewPick(perFrame, n) {
  const count = perFrame.length;
  if (n >= count) return perFrame.map((f) => f.n);
  const pick = new Set(Array.from({ length: n }, (_, i) => Math.round((i * (count - 1)) / Math.max(1, n - 1))));
  const peak = perFrame.reduce((a, b) => (b.mean > a.mean ? b : a), perFrame[0]).n;
  if (!pick.has(peak)) {
    const near = [...pick].reduce((a, b) => (Math.abs(b - peak) < Math.abs(a - peak) ? b : a));
    pick.delete(near);
    pick.add(peak);
  }
  return [...pick].sort((a, b) => a - b);
}

/** Crop and scale filter for straight-alpha RGBA: scaled premultiplied, so glow keeps no dark fringe. */
export function frameFilter({ crop, scale, out }) {
  const f = [];
  if (crop) f.push("crop=" + crop.w + ":" + crop.h + ":" + crop.x + ":" + crop.y);
  if (scale !== 1) f.push("format=rgba", "premultiply=inplace=1", "scale=" + out.w + ":" + out.h + ":flags=lanczos", "unpremultiply=inplace=1");
  f.push("format=rgba");
  return f.join(",");
}

/** One RGBA still shown twice side by side: over the dark UI colour and over a checkerboard. */
export function backdrop(src, out, { w, h }) {
  const checker = "nullsrc=s=" + w + "x" + h + ",geq=lum='if(mod(floor(X/16)+floor(Y/16),2),205,160)':cb=128:cr=128,format=rgb24";
  ffmpeg(["-v", "error", "-y", "-i", src, "-f", "lavfi", "-i", "color=c=" + DARK + ":s=" + w + "x" + h + ",format=rgb24", "-f", "lavfi", "-i", checker, "-filter_complex", "[0:v]format=rgba,split[a][b];[1:v][a]overlay=format=rgb[d];[2:v][b]overlay=format=rgb[k];[d][k]hstack", "-frames:v", "1", "-update", "1", out]);
  return out;
}

/**
 * Turn captured frames (frame_000001.png …) into the asset set in dir. Returns the manifest.
 * crop: false keeps the whole canvas; scale shrinks every frame (0 < scale ≤ 1).
 */
export const OUTPUTS = ["frames", "sheet", "webm", "mov", "gif"];
export function exportAlpha({ captured, dir, name, fps, width, height, trim = true, scale = 1, pad = 8, anchor = null, previewFrames = 12, outputs = OUTPUTS, sheetMax = SHEET_MAX }) {
  const src = path.join(captured, "frame_%06d.png");
  const measured = measureAlpha(src, fps);
  if (!measured.frames) throw new Error("no frames were captured");
  if (!measured.box) throw new Error("every frame is empty: drawFrame drew nothing visible");
  if (measured.minAlpha === 255)
    throw new Error("every pixel of every frame is opaque: drawFrame paints a background (M.paper, fillRect over the canvas …); an alpha asset draws only the effect");
  const crop = trim ? trimBox(measured.box, { pad, w: width, h: height }) : null;
  const notes = [];
  const edges = edgeFrames(measured.perFrame, width, height);
  for (const [e, ns] of Object.entries(edges))
    notes.push("the effect touches the canvas " + e + " edge in frames " + ranges(ns) + ": anything beyond it is cut off (glow ends in a hard line); draw it smaller or further in, or use a bigger canvas (a custom format such as \"1600x2000\")");
  const base = crop ?? { x: 0, y: 0, w: width, h: height };
  // scale "fit": the largest scale that puts every frame on one sheet.
  if (scale === "fit") scale = Math.min(1, fitScale(measured.frames, base.w, base.h, sheetMax));
  const size = scaledSize(base.w, base.h, scale);
  const vf = frameFilter({ crop, scale, out: size });

  const framesDir = path.join(dir, "frames");
  fs.mkdirSync(framesDir, { recursive: true });
  const seq = path.join(framesDir, name + "_%04d.png");
  ffmpeg(["-v", "error", "-y", "-framerate", String(fps), "-i", src, "-vf", vf, "-start_number", "0", seq]);
  const count = fs.readdirSync(framesDir).filter((f) => f.endsWith(".png")).length;
  const files = { frames: path.relative(dir, framesDir) };

  // Sprite sheets: unused cells stay transparent.
  const layout = outputs.includes("sheet") ? sheetLayout(count, size.w, size.h, sheetMax) : null;
  let sheet = null;
  if (layout) {
    const pattern = path.join(dir, name + "-sheet" + (layout.sheets > 1 ? "-%d" : "") + ".png");
    ffmpeg(["-v", "error", "-y", "-framerate", String(fps), "-start_number", "0", "-i", seq, "-vf", "tile=" + layout.cols + "x" + layout.rows + ":color=0x00000000,format=rgba", ...(layout.sheets > 1 ? ["-start_number", "1"] : ["-frames:v", "1", "-update", "1"]), pattern]);
    const images = layout.sheets > 1 ? Array.from({ length: layout.sheets }, (_, i) => name + "-sheet-" + (i + 1) + ".png") : [name + "-sheet.png"];
    sheet = { images, columns: layout.cols, rows: layout.rows, frameWidth: size.w, frameHeight: size.h, framesPerSheet: layout.cols * layout.rows, order: "left to right, then top to bottom" };
    files.sheets = images;
    if (layout.sheets > 1) notes.push(layout.sheets + " sprite sheets: --scale " + fitScale(count, base.w, base.h, sheetMax) + " (or --scale fit) puts every frame on one " + sheetMax + " px sheet");
  } else if (outputs.includes("sheet")) notes.push("no sprite sheet: one frame is larger than " + sheetMax + " px; pass --scale fit");

  // Video with alpha: VP9 in WebM for the web and most engines, ProRes 4444 in MOV for editors.
  const webm = name + ".webm",
    mov = name + ".mov",
    gif = name + ".gif";
  if (outputs.includes("webm")) ffmpeg(["-v", "error", "-y", "-framerate", String(fps), "-start_number", "0", "-i", seq, "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "20", "-auto-alt-ref", "0", "-row-mt", "1", "-an", path.join(dir, webm)]);
  if (outputs.includes("mov")) ffmpeg(["-v", "error", "-y", "-framerate", String(fps), "-start_number", "0", "-i", seq, "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0", "-an", path.join(dir, mov)]);
  // GIF has one bit of alpha: soft glow turns into a hard edge. A preview, not the asset.
  if (outputs.includes("gif")) ffmpeg(["-v", "error", "-y", "-framerate", String(fps), "-start_number", "0", "-i", seq, "-filter_complex", "split[a][b];[a]palettegen=reserve_transparent=1:stats_mode=full[p];[b][p]paletteuse=alpha_threshold=128", "-loop", "0", path.join(dir, gif)]);
  for (const [k, f] of Object.entries({ webm, mov, gif })) if (outputs.includes(k)) files[k] = f;

  // Contact sheet: every few frames over a dark HUD colour and over a checkerboard.
  const picked = previewPick(measured.perFrame.slice(0, count), Math.max(1, previewFrames)),
    shown = picked.length,
    cols = Math.min(5, shown),
    rows = Math.ceil(shown / cols),
    cell = Math.min(1, 480 / (2 * size.w));
  const checker = "nullsrc=s=" + size.w + "x" + size.h + ":r=" + fps + ",geq=lum='if(mod(floor(X/16)+floor(Y/16),2),205,160)':cb=128:cr=128,format=rgb24";
  const preview = "preview.png";
  ffmpeg([
    "-v", "error", "-y", "-framerate", String(fps), "-start_number", "0", "-i", seq,
    "-f", "lavfi", "-i", "color=c=" + DARK + ":s=" + size.w + "x" + size.h + ":r=" + fps + ",format=rgb24",
    "-f", "lavfi", "-i", checker,
    "-filter_complex",
    "[0:v]setpts=N/" + fps + "/TB,split[a][b];[1:v][a]overlay=shortest=1:format=rgb[d];[2:v][b]overlay=shortest=1:format=rgb[k];[d][k]hstack,select='" + picked.map((n) => "eq(n\\," + n + ")").join("+") + "',scale=" + Math.max(2, Math.round(2 * size.w * cell)) + ":-2,tile=" + cols + "x" + rows + ":padding=6:color=black",
    "-frames:v", "1", "-update", "1", path.join(dir, preview),
  ]);
  files.preview = preview;

  const manifest = {
    kind: "alpha-asset",
    name,
    fps,
    frames: count,
    duration: count / fps,
    frameWidth: size.w,
    frameHeight: size.h,
    // Where the frames sit on the film's canvas, so a trimmed effect can be placed where it was drawn.
    source: { width, height, crop: base, scale },
    alpha: "straight (not premultiplied)",
    // The film's anchor (a point on its canvas, e.g. where the bolt lands) in frame pixels and as a 0–1 pivot.
    anchor: anchor ? anchorIn(anchor, base, size) : null,
    webm: "VP9 with alpha: ffprobe reports yuv420p plus alpha_mode=1; decode with libvpx-vp9 to see the alpha",
    previewFrames: picked,
    files,
    sheet,
    notes,
  };
  fs.writeFileSync(path.join(dir, name + ".json"), JSON.stringify(manifest, null, 2) + "\n");
  return manifest;
}
