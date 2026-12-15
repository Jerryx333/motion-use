import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { unionBox, trimBox, scaledSize, sheetLayout, frameFilter, exportAlpha, fitScale, anchorIn, frameStats, edgeFrames, ranges, previewPick } from "../src/alpha.mjs";
import { filmFormatSize } from "../src/film.mjs";

test("frameStats reads per-frame boxes and alpha; edgeFrames and ranges name the frames at an edge", () => {
  const log = [
    "[Parsed_bbox_1 @ 0x1] n:0 pts:0 pts_time:0 x1:0 x2:50 y1:10 y2:20 w:51",
    "frame:0    pts:0       pts_time:0", "lavfi.signalstats.YMIN=0", "lavfi.signalstats.YAVG=2.5",
    "[Parsed_bbox_1 @ 0x1] n:1 pts:1 pts_time:0.03 x1:0 x2:60 y1:10 y2:99 w:61",
    "frame:1    pts:1       pts_time:0.03", "lavfi.signalstats.YMIN=0", "lavfi.signalstats.YAVG=9",
    "frame:2    pts:2       pts_time:0.06", "lavfi.signalstats.YMIN=0", "lavfi.signalstats.YAVG=0",
  ].join("\n");
  const f = frameStats(log);
  assert.equal(f.length, 3);
  assert.deepEqual(f[1].box, { x1: 0, y1: 10, x2: 60, y2: 99 });
  assert.equal(f[2].box, null);
  assert.equal(f[1].mean, 9);
  assert.deepEqual(edgeFrames(f, 100, 100), { left: [0, 1], bottom: [1] });
  assert.equal(ranges([0, 1, 2, 7, 9, 10]), "0–2, 7, 9–10");
});

test("previewPick spreads frames evenly and always includes the fullest", () => {
  const perFrame = Array.from({ length: 45 }, (_, n) => ({ n, mean: n === 7 ? 50 : 1 }));
  const p = previewPick(perFrame, 12);
  assert.equal(p.length, 12);
  assert.ok(p.includes(7));
  assert.equal(p[0], 0);
  assert.equal(p.at(-1), 44);
  assert.deepEqual(previewPick(perFrame.slice(0, 3), 12), [0, 1, 2]);
});

test("film formats accept a custom WxH canvas", () => {
  assert.deepEqual(filmFormatSize("vertical"), [1080, 1920]);
  assert.deepEqual(filmFormatSize("1600x2000"), [1600, 2000]);
  assert.equal(filmFormatSize("1601x2000"), null);
  assert.equal(filmFormatSize("32x32"), null);
  assert.equal(filmFormatSize("wide"), null);
});

test("fitScale finds a scale that puts every frame on one sheet", () => {
  const s = fitScale(45, 866, 1776);
  const z = scaledSize(866, 1776, s);
  assert.equal(sheetLayout(45, z.w, z.h).sheets, 1);
  assert.ok(sheetLayout(45, ...Object.values(scaledSize(866, 1776, Math.min(1, s + 0.01)))).sheets > 1 || s === 1);
});

test("fitScale honours a larger or smaller sheet limit", () => {
  const big = fitScale(45, 866, 1776, 8192), small = fitScale(45, 866, 1776, 2048);
  assert.ok(big > fitScale(45, 866, 1776) && small < fitScale(45, 866, 1776));
  const z = scaledSize(866, 1776, big);
  assert.equal(sheetLayout(45, z.w, z.h, 8192).sheets, 1);
});

test("anchorIn maps a canvas point through crop and scale", () => {
  assert.deepEqual(anchorIn([540, 1480], { x: 100, y: 0, w: 880, h: 1776 }, { w: 440, h: 888 }), { x: 220, y: 740, pivot: [0.5, 0.8333] });
});

test("unionBox joins the drawn boxes of every frame and skips empty ones", () => {
  const log = "[bbox] n:0 x1:40 x2:60 y1:10 y2:20 w:21\n[bbox] n:1 x1:30 x2:50 y1:15 y2:90\n[bbox] n:2 x1:5 x2:2 y1:9 y2:3";
  assert.deepEqual(unionBox(log), { x1: 30, y1: 10, x2: 60, y2: 90 });
  assert.equal(unionBox("nothing drawn"), null);
});

test("trimBox pads, stays inside the canvas and keeps even sides", () => {
  assert.deepEqual(trimBox({ x1: 30, y1: 10, x2: 60, y2: 90 }, { pad: 8, w: 200, h: 100 }), { x: 22, y: 2, w: 48, h: 98 });
  const edge = trimBox({ x1: 0, y1: 0, x2: 198, y2: 98 }, { pad: 8, w: 199, h: 99 });
  assert.equal(edge.w % 2, 0);
  assert.equal(edge.h % 2, 0);
  assert.ok(edge.x + edge.w <= 199 && edge.y + edge.h <= 99);
});

test("scaledSize rounds to even sides", () => {
  assert.deepEqual(scaledSize(866, 1776, 0.5), { w: 434, h: 888 });
  assert.deepEqual(scaledSize(3, 3, 0.1), { w: 2, h: 2 });
  assert.deepEqual(scaledSize(101, 57, 1), { w: 101, h: 57 });
});

test("sheetLayout keeps sheets within the size limit and pages when needed", () => {
  assert.deepEqual(sheetLayout(30, 434, 888), { cols: 8, rows: 4, sheets: 1, width: 3472, height: 3552 });
  const many = sheetLayout(120, 512, 512);
  assert.ok(many.width <= 4096 && many.height <= 4096);
  assert.equal(many.sheets, Math.ceil(120 / (many.cols * many.rows)));
  assert.equal(sheetLayout(10, 5000, 100), null);
  assert.deepEqual(sheetLayout(1, 100, 100), { cols: 1, rows: 1, sheets: 1, width: 100, height: 100 });
});

test("frameFilter scales premultiplied so glow keeps no dark fringe", () => {
  assert.equal(frameFilter({ crop: null, scale: 1, out: { w: 10, h: 10 } }), "format=rgba");
  const f = frameFilter({ crop: { x: 1, y: 2, w: 4, h: 6 }, scale: 0.5, out: { w: 2, h: 4 } });
  assert.match(f, /^crop=4:6:1:2,.*premultiply=inplace=1,scale=2:4.*unpremultiply=inplace=1/);
});

const ffmpegOk = (() => {
  try {
    execFileSync("ffmpeg", ["-hide_banner", "-encoders"], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
})();

/** n RGBA frames of w × h: a half-transparent square moving right on nothing (or on black). */
function frames(dir, { n = 6, w = 160, h = 120, opaque = false } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const bg = opaque ? "black" : "black@0.0";
  execFileSync("ffmpeg", [
    "-v", "error", "-y",
    "-f", "lavfi", "-i", `color=c=${bg}:s=${w}x${h}:r=10:d=${n / 10},format=rgba`,
    "-f", "lavfi", "-i", "color=c=0x66ccff@0.6:s=20x20:r=10,format=rgba",
    "-filter_complex", "[0][1]overlay=x='40+t*100':y=50:shortest=1,format=rgba",
    "-frames:v", String(n), "-start_number", "1", path.join(dir, "frame_%06d.png"),
  ]);
}

test("exportAlpha writes cropped frames, a transparent sheet, alpha video and a manifest", { skip: !ffmpegOk }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "alpha-"));
  const captured = path.join(root, "cap");
  frames(captured);
  const dir = path.join(root, "asset");
  const m = exportAlpha({ captured, dir, name: "fx", fps: 10, width: 160, height: 120 });
  assert.equal(m.frames, 6);
  assert.ok(m.frameWidth < 160 && m.frameHeight < 120, "cropped to what was drawn");
  assert.equal(m.frameWidth % 2, 0);
  assert.equal(fs.readdirSync(path.join(dir, "frames")).filter((f) => f.endsWith(".png")).length, 6);
  for (const f of ["fx-sheet.png", "fx.webm", "fx.mov", "fx.gif", "preview.png", "fx.json"]) assert.ok(fs.existsSync(path.join(dir, f)), f);
  const probe = (args) => execFileSync("ffprobe", ["-v", "error", ...args], { encoding: "utf8" });
  assert.match(probe(["-show_entries", "stream_tags=alpha_mode", "-of", "compact", path.join(dir, "fx.webm")]), /alpha_mode=1/);
  assert.match(probe(["-show_entries", "stream=pix_fmt", "-of", "compact", path.join(dir, "fx.mov")]), /yuva444/);
  // 6 frames on a 3 × 2 grid … whatever the grid, an unused cell must stay transparent.
  const { cols, rows } = m.sheet;
  if (cols * rows > 6) {
    const k = cols * rows - 1,
      x = (k % cols) * m.frameWidth,
      y = Math.floor(k / cols) * m.frameHeight;
    const max = execFileSync("ffmpeg", ["-v", "error", "-i", path.join(dir, "fx-sheet.png"), "-vf", `crop=${m.frameWidth}:${m.frameHeight}:${x}:${y},alphaextract,signalstats,metadata=mode=print:key=lavfi.signalstats.YMAX:file=-`, "-f", "null", "-"], { encoding: "utf8" });
    assert.match(max, /YMAX=0\b/);
  }
  fs.rmSync(root, { recursive: true, force: true });
});

test("exportAlpha refuses frames that paint an opaque background", { skip: !ffmpegOk }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "alpha-"));
  frames(path.join(root, "cap"), { opaque: true });
  assert.throws(() => exportAlpha({ captured: path.join(root, "cap"), dir: path.join(root, "asset"), name: "fx", fps: 10, width: 160, height: 120 }), /paints a background/);
  fs.rmSync(root, { recursive: true, force: true });
});
