# Authored films

`film.json` fixes output timing and assets; `composition/draw.js` owns the entire picture. `DIRECTOR.md` records the directing choices and review. How to plan, pace and review a film: [directing.md](directing.md). Explainer looks: [grammars.md](grammars.md). Rendering preserves exact shot times: there is no implicit title entrance, crossfade, cover hold or narration stretch.

```json
{
  "version": 1, "kind": "film", "name": "my-film",
  "duration": 12, "fps": 60,
  "languages": ["zh", "en"], "formats": ["landscape", "vertical"],
  "composition": "composition/draw.js",
  "look": {"style": "Warm paper, flat shapes, one line weight", "palette": "paper", "character": "none"},
  "music": {"score": "composition/score.js"}, "motionBlur": {"samples": 4, "shutter": 0.5},
  "copy": {"zh": {"headline": "变化发生。"}, "en": {"headline": "A change happens."}},
  "shots": [
    {"id": "action", "start": 0, "end": 6, "camera": "push", "purpose": "Show the cause", "action": "A small dot swells into a message and flies across the gap"},
    {"id": "result", "start": 6, "end": 12, "camera": "slam", "purpose": "Show the consequence", "action": "The message hits the receiver, which writes the name onto itself"}
  ]
}
```

Formats: `landscape` 1920×1080, `vertical` 1080×1920, `square` 1440×1440. Frame rates: 24/25/30/60. Duration: 1–3600 seconds. Shots cover the whole duration without gaps or overlap. Optional `cut: true` documents a deliberate cut (the motion check treats it as a transition); optional `hold` and `holdReason` document stillness; optional `camera` (`hold`, `push`, `pull`, `pan`, `slam`, `whip`, `follow`, `cut`, `drift`) and `text` (planned on-screen words, a string or language map) let validation check the plan. Shots annotate your code; they do not generate or impose visual scenes. Optional `loop: true` marks a film that repeats: `render` (and `verify --loop`) compares the last frame with the first and warns when the seam jumps further than an ordinary frame step.

Optional `cover: {"at": 6.6}` selects the film second for the rendered PNG cover and the cover copied into `--release` masters. `at` must be a finite number with `0 <= at < duration`; validation reports invalid values at `$.cover.at`. Without it, the cover uses frame 0. If that frame has almost no content, `render` warns and recommends setting `cover.at`; this does not fail delivery. The check reuses the motion check's grayscale Sobel statistics at width 320: fewer than 0.2% of pixels with gradient magnitude above 24 counts as nearly empty, including uniform bright frames. The warning appears in the terminal, verification report and JSON output.

Optional `brief` holds what a user changes first, as fields: `subject`, `purpose` (where it plays, what the viewer does next), `audience`, `tone`, `length` (target seconds) and `reference` (a folder from `motion-use reference`). `init --subject … --purpose … --audience … --tone … --palette … --length …` fills them; validation warns while a field still starts with `TODO` and when `length` differs from the shots' `duration`. Also `setting` (`feed-short` default, `launch`, `meeting-explainer`, `tech-review`, `course`: where the film is heard, which sets the opening rules in `script lint` and `script review`; see [narration-writing.md](narration-writing.md)), `speaker` (who is talking), `facts` and `platforms` (for `script review`) and `sources` (source files whose excerpts the fact review may check against). Read the brief before planning shots; it is not rendered.

`motion-use reference <url>` saves a published piece for study in `references/<slug>/` (git-ignored): `REFERENCE.md` with the creator, original post and gallery link, the prompt or the skill behind it, `video.mp4` and `breakdown/`. Supported: prompt-motion.com entries; other pages work when they carry a schema.org `VideoObject` or `og:video`. The prompt belongs to its creator: paraphrase what you learn into your own brief, credit borrowed techniques in DIRECTOR.md, and never paste it into a deliverable or commit it.

`look` locks one `style`, a `palette` (a name from the kit or 3–6 hex colors) and the `character` approach. A blue-purple palette color is an error unless `look.allowBluePurple` gives the reason; `look.allowStatic` records why a deliberately still film may pass the motion check. Validation warns about presentation verbs in `action`, text-led opening/closing shots, shots over 8 s without `holdReason`, three identical camera moves in a row and a plan with no fast move; see [directing.md](directing.md).

## Drawing contract

```js
window.drawFrame = function (ctx, seconds, film, view, motion) {
  const {width, height, vertical} = view;
  ctx.fillStyle = "#f4f2ec";
  ctx.fillRect(0, 0, width, height);
  const progress = motion.ramp(seconds, 0, 1);
  motion.text(ctx, film.copy.headline, width/2, height/2 + (1-progress)*100,
    vertical ? 70 : 110, "#172c2a", 800, "center", width-160);
};
```

Paint an opaque background every frame. The caller resets transforms and restores context state. All pose values must derive from the supplied time, not the last rendered frame. The renderer seeks backward and splits capture among workers; `still` redraws its first frame after the others and warns (`pure: false`) when the picture changed. Avoid clocks, unseeded random numbers, animation loops and network sourcing.

`film.copy` is already selected for the current language; `film.look` is passed through. `view` supplies width, height, format, vertical and `safe`: the box platform UI leaves visible (portrait 6–86 % × 10–76 %, otherwise 5 % margins). Keep text, subtitles and the key action inside it; `still --guides` tints the rest. `motion` provides `mix`, `clamp`, `ease` (smoothstep), `progress`, `ramp`, analytic `spring`, deterministic `hash`, `beat`, `round`, `line` and font-aware `text`. `text` shrinks a line to an explicit maximum width; `paragraph` wraps. Neither enforces platform safe areas. Design the portrait composition rather than cropping landscape.

The drawing kit adds, all pure functions of time or a seed:

| helper | |
|---|---|
| `easings.{smooth, sineInOut, cubicIn/Out/InOut, quartOut, quintOut/InOut, expoIn/Out/InOut, backOut(p, s), elasticOut, appleOut, emphasized, k75, easyEase, longTail}`, `bezier(x1, y1, x2, y2)` | easing curves |
| `tween(t, start, dur, ease)` | eased progress; `ease` is a name or function (default `cubicInOut`) |
| `springZeta(t, zeta, hz)` | spring by damping ratio, progress 0 → 1 at `t` seconds after the start (below) |
| `springHz(t, start, f, d)`, `settle(t, start, amp, f, d)`, `thereAndBack(p)`, `lagged(i, n, p, r)` | overshoot, decaying wobble, out-and-back, staggered progress |
| `follow(t, [[at, value], …], {f, d})` | a value (number or array) that changes target many times: one closed-form spring step per change, summed, so it stays a pure function of `t`; two edges on different `f` stretch a moving shape |
| `step(t, fps = 12)` | hold poses for whole steps (pass `t - at`) |
| `camera(t, events, base)`, `applyCamera(c, cam)`, `toScreen(cam, x, y)`, `zlerp`, `pulse` | pulse camera: `push` (k, x, y), `pan`, `to` (x, y, z), `slam`, `shake`, `cut`; durations default to 0.28 / 0.30 / 0.17 s |
| `slam(t, at, {dur, from, under})` | element scale 1.55 → 0.94 → 1.0 (0 before `at`) |
| `count(t, at, dur, from, to, decimals)` | a rolling number string with thousands separators |
| `rng(seed)`, `noise(x, y)`, `fbm(x, y, octaves)` | seeded randomness and Perlin noise |
| `pathLength`, `resample`, `drawOn(c, pts, progress, style)` | draw a polyline by arc length; returns the pen tip |
| `rough(c, pts, {amp, seed, boil, t, progress, color, width, close})` | hand-drawn line; `boil: 12` re-jitters it at 12 fps |
| `write(c, text, x, y, progress, style)`, `pen(c, x, y, style)` | whiteboard handwriting and the marker |
| `wrap(c, text, maxWidth)`, `paragraph(c, text, x, y, options)` | CJK-aware wrapping; shrinks to `maxLines` |
| `palettes`, `palette(nameOrColors?)` | `{bg, surface, ink, sub, accent, accent2}`; defaults to `film.look.palette` |
| `paper(c, key, {base, amount, grain})`, `texture(key, options)` | a static paper texture painted once and reused |

`springZeta(t, zeta = 0.7, hz = 2)` is a damped spring written by its damping ratio, solved in closed form so any frame renders on its own (`t` is seconds since the move began; `t ≤ 0` gives 0). Pick the band by feel: `1` arrives with no bounce (overdamped above 1 arrives slower still); `0.7–0.85` lands with a settle you feel more than see (overshoot 5% → under 1%), the premium default; `0.4–0.6` bounces (16% at 0.5), playful; under `0.3` wobbles, cartoon. `hz` sets how quick: 2 is a firm UI move, 1 a heavy object, 4 a snap. Springs move position, scale and rotation; opacity and colour never bounce (ease them, or clamp a spring to 1). The runtime's `spring(time, start, speed, damping)` is unchanged.

Composed helpers build on these: `shoot`, `card`, `pill`, `ripple`, `stroke`, `node`, `signature`, `caption`/`captions`, `words`, `counter`, `chart`, `callout`, `stamp`, `spotlight`, `cursor`, `cover`, `video`, `grade`, `grain`, `vignette`, plus `unit`, `lerp2`, `add`, `ring`. Their signatures and a worked example are in [kit.md](kit.md). New helpers never replace an existing `motion` name, so older drawing code renders identically.

## Data, footage and subtitles

`data` holds named values and series (≤ 100 KB) passed to the page as `film.data`; `chart`, `counter` and friends read them by key, and labels may be language maps. Changing a number in `film.json` changes that number in every language and format.

`videos` declares footage: `{"name": {"file": "footage/demo.mp4", "at": 4, "from": 12.5, "rate": 1, "length": 6, "volume": 0}}`. `at` is the film second where the clip starts, `from` the source second, `rate` 0.25–4, and `length` is film seconds (consumes `length × rate` source seconds). The build extracts exactly the frames that window needs (film fps ÷ rate, ≤ 7,200 per film) as JPEGs, and the page loads the frames a seek needs before drawing, so footage stays deterministic and seekable. `motion.video(name, t)` returns the current frame (or `null` outside the clip) for `cover` or `drawImage`. Footage sound plays when `volume > 0`, only at rate 1. Validation rejects clips that run past their source or the film. A long recording sped up by its motion (`motion-use footage speed`) adds `speedMap`; narration lines can then anchor to its moments (see [Speeding up long recordings](#speeding-up-long-recordings-by-their-motion)).

`film.captions` is `[{text, start, end, estimated?}]` for the narration placed in the current language: sentence cues timed by edge-tts when the clip still matches its script, otherwise sentences timed by character share and marked `estimated`. `motion.captions(c, t)` draws them in a safe lower slot. Word-level timing is not available; pass explicit `times` to `words` for word-accurate emphasis.

`render --from A --to B` renders a silent draft of that window into `out/preview/` with motion lights but no delivery checks. `still --shot id` captures the first settled frame, the middle and the last frame of a shot. `still --onion 1.2-2` (`:12` for twelve frames) stacks evenly spaced frames of that range into one PNG, later frames a little stronger: evenly spaced ghosts mean constant speed (robotic for anything that should land); ghosts that bunch up towards a key mean the easing works; one wide gap is a jump. Judge spacing there before rendering.

Declare local PNG/JPG/WebP/SVG images under `assets`, e.g. `{"logo":"images/logo.png"}`. They are decoded before rendering and available as `window.filmAssets.logo`; draw with `ctx.drawImage`. Only named files are copied. Paths must remain inside the project, including symlink targets. Fonts ship as local subset WOFF2s with their licenses; visible copy and drawing-source characters enter the subset. Missing glyphs in `copy` fail validation.

Declare any other local file a library or an external engine loads under `files`: `{"alice": "models/alice.vrm", "studio": "env/studio.hdr", "draco": "vendor/draco_decoder.wasm"}` (glb, gltf, bin, vrm, vrma, hdr, exr, ktx2, json, wasm, ttf… — the extension is not checked). The same path rules as `assets` apply; a missing file fails validation. Each is copied to `assets/files/<name><ext>` and the page gets `window.filmFiles.<name>` (also `film.files.<name>`): a relative URL to `fetch` or hand to a loader, e.g. `new GLTFLoader().loadAsync(window.filmFiles.alice)` in `setupFilm`. With `files` declared the page may fetch its own folder (`connect-src 'self'`) and compile WebAssembly, and the lint lets `fetch`/`XMLHttpRequest` through; other hosts stay blocked. A `.gltf` finds its `.bin` only when the bin's copied name matches the URI inside the gltf, so prefer `.glb`. More than 200 MB in total warns (files are copied into every language/format build; snapshots keep files over 200 MB by hash only).

Optional `libraries: ["vendor/library.js"]` loads explicit local classic browser bundles before the drawing code. Bundle ES modules into a browser file first. The film directory is not recursively copied. Optional `window.setupFilm(film, view, motion)` can return a promise to prepare geometry/renderers after fonts and images load; the engine waits for it. A WebGL renderer can draw into its own offscreen canvas and composite it into `ctx` during `drawFrame`. This is an authoring capability, not a built-in 3D scene generator. motion-render draws WebGL 1/2 itself (ANGLE on the GPU), so a three.js film renders natively; `--gpu` (Chrome on the GPU) is only for comparison or a feature motion-render lacks.

`motionBlur` samples 1/2/4/8 subframes over a 0–1 frame backward shutter and averages the rendered canvases. The sampling order is deterministic. Default: one sample, no blur. Tune exposure for readable movement; blur does not rescue an unclear layout.

## Renderers

Two renderers draw the same built page (`index.html`, runtime, kit, fonts) and deliver the same film:

- **native** — `motion-render` (`native/`, Skia on the CPU, the drawing code in V8, WebGL on ANGLE). Frames go as raw RGBA through a pipe into one ffmpeg; the sound is mixed by ffmpeg from film.json; the text check runs the same probe in its V8. About twice as fast end to end for 2D (ocs-film draft 12 s vs 26 s), byte-identical between runs on one machine. `install.sh` installs it for macOS and Linux (arm64, x64); in a checkout, `cargo build --release --manifest-path native/Cargo.toml`. `MOTION_RENDER=<path>` picks a binary, `MOTION_RENDER=0` turns it off.
- **chrome** — HyperFrames in Chrome: the reference and the fallback.

**WebGL in motion-render.** `getContext("webgl2" | "webgl")` is ANGLE in WebGL-compatibility mode — the same GLES implementation, shader translator and validation Chrome uses — on Metal (macOS) or Vulkan (Linux), else SwiftShader on the CPU. The libraries (`libEGL`, `libGLESv2`, SwiftShader) ship next to the binary; `motion-render --capabilities` says `"webgl": true` and which backend it found. `--gl <auto|gpu|metal|vulkan|swiftshader|off>` (or `MOTION_RENDER_GL`) picks one: `swiftshader` gives the same pixels as Chrome's software GL and is reproducible across machines; the GPU is reproducible on one machine. three.js examples match Chrome to SSIM ≥ 0.98 (mostly ≥ 0.998). Not drawn: WebGPU, video textures, WebGL 1 extensions with methods (VAO, instancing), `toDataURL`.

`--renderer auto` (default; film.json `"renderer"` pins one) uses native when motion-render is installed, and for WebGL drawings (`getContext("webgl")`, a three.js bundle in `libraries`) when its capabilities report WebGL; a context it cannot create at render time also falls back to Chrome with a note. `--gpu` is Chrome's GPU path. `--workers n` caps motion-render's workers (default: cores, at most 8). It starts at the performance cores (Apple silicon's big cores; elsewhere half the logical CPUs), takes one more worker while the frame rate rises by 5 %, retires the one that did not pay, and remembers the count per film page and renderer version in `~/.cache/motion-render/workers.json` (only from renders of 300 frames or more; delete the file to measure again); `MOTION_RENDER_ADAPT=0` uses exactly n. Workers take the next frame when free, so mixed big and small cores do not hold each other up. With WebGL on the GPU the workers are processes, one ANGLE display each (threads of one process share the GPU badly); 2D and SwiftShader use threads (`MOTION_RENDER_PROCESSES=0|1` forces either). Frames are the same bytes for any worker count. `native` in `--json` results reports `workers`, `workers_max`, `processes` and `ms_per_frame`. Reports, JSON results and release manifests say which renderer made the file (`renderer`). Pixels match Chrome to SSIM ≥ 0.99 on the 2D examples (whiteboard's scaled paper texture 0.98); the mix to ±0.5 dB.

## External engines

The browser canvas is the default engine (`"engine": {"type": "browser"}` or no `engine`). A scene that belongs in Blender, Unity, Godot or a native renderer can draw the picture instead, while motion-use keeps everything around it:

```json
"engine": {"type": "command", "command": ["blender", "-b", "-P", "scene.py", "--"], "cwd": ".", "env": {"SCENE_QUALITY": "final"}, "stream": false, "parallel": false}
```

`command` is an argv array (no shell). Arguments that name a file in the film folder (`scene.py`, `shot.blend`) are passed as absolute paths; `cwd` (default: the film folder) and `env` are optional. The command runs arbitrary local code, so `still` and `render` need `--allow-code`, and validation says so. `composition` becomes optional: without it the picture is the engine's alone.

For each language and format, motion-use writes a job file and runs the command with `--job <job.json>` appended and `MOTION_USE_JOB=<job.json>` in its environment:

```json
{
  "version": 1,
  "film": {"name": "…", "dir": "/abs/film", "duration": 12, "fps": 30, "bpm": 100, "lang": "zh", "format": "vertical",
           "copy": {"…": "this language's copy"}, "data": {}, "look": {}, "shots": [], "captions": [{"text": "…", "start": 1.2, "end": 3.4}],
           "files": {"alice": "/abs/film/models/alice.vrm"}, "assets": {"logo": "/abs/film/images/logo.png"}},
  "lang": "zh", "format": "vertical", "width": 1080, "height": 1920, "fps": 30, "duration": 12,
  "frames": {"from": 0, "to": 359},
  "out": "/abs/film/out/.build/<id>-engine/frames", "pattern": "%05d.png",
  "safe": {"x": 64.8, "y": 192, "w": 864, "h": 1267.2}
}
```

- Write every frame `k` from `frames.from` to `frames.to` (inclusive) as `out/<pattern>`: `00000.png` is film time 0, frame `k` shows time `k / fps`. Indices stay film frames in a range: `render --from 1 --to 2` at 30 fps asks for `{from: 30, to: 59}` → `00030.png…00059.png`.
- PNG, RGB or RGBA, exactly `width × height`; alpha is flattened on black. Exit 0 when done. A missing frame, another size or a non-zero exit fails the render with the frame name, the size found or the command's last output lines.
- **Determinism**: draw frame N from time N/fps only — no state carried from the previous frame, no clocks, no unseeded noise. motion-use may split a range among processes (`--workers 4`: four contiguous chunks, four processes at once; default 1) and `still` asks for single frames (`{from: k, to: k}`, time `t` → frame ⌊t·fps⌋).
- `safe` is `view.safe` in pixels: keep text and the key action inside it in portrait. `captions` are the narration cues `M.captions` would draw. `film.videos` lists the footage frames motion-use extracted for this cut (absolute folders).
- **Raw stream** (`"stream": true` in `engine`): the job also carries `"formats": ["png", "rgba-stream"]` and `"stream": "<fifo path>"`. Write every frame in order, `width × height × 4` bytes of straight RGBA, into that FIFO instead of PNGs; motion-use encodes them as they arrive (one process, no PNG sequence on disk). Fewer frames than asked fails the render. Not on Windows.
- **Parallel** (`"parallel": true`): one process gets the whole range and `"workers": n` (motion-use's `--workers`, default the cores up to 8) instead of n processes on chunks, so threads are not multiplied by processes. `motion-render` as the command gets both automatically and treats n as a cap (see Renderers).
- **motion-render as the engine.** A frame-engine page (`window.setupEngine(job)` / `window.renderFrame(t)` drawing into its first `<canvas>`, WebGL included) renders natively with `"engine": {"type": "command", "command": ["motion-render", "composition/engine.html"]}`; a bare `motion-render` is the binary motion-use found (no PATH needed), and it streams and runs in parallel. A drawing `.js` instead of the page runs as a film drawing (`drawFrame`).

motion-use then encodes the sequence at the film's fps and continues unchanged: music, sound effects and narration mixed and normalized, decode/duration/loudness checks, motion lights, contact sheet, cover, snapshot, `--release` masters and manifest, `verify`. The mix is made by ffmpeg from film.json (the same placement, volumes, ducking and fades as a browser film); nothing is captured in Chrome when there is no composition. The command gets `MOTION_USE_ROOT` (this motion-use's folder) in its environment.

**Overlay.** With both `engine` (command) and `composition`, the composition is drawn as a transparent layer over the engine frames, by motion-render when it is installed (straight into the encode) or as a transparent capture in Chrome: `drawFrame` gets a cleared canvas and must not paint a background (motion blur is off for the layer). Subtitles, labels and callouts over a 3D picture belong there: the text check measures them as for any film (contrast is judged against the transparent layer, not the engine picture underneath). Without a composition the report says `text_check: {skipped: "external engine"}`: text the engine draws is pixels.

**Snapshot.** film.json, and with it the command line, is in every snapshot; files the command names inside the project and every declared `files` entry are stored like drawing code. A file the engine reads that is neither (a module `scene.py` imports, a texture folder) is not: pass it as an argument or declare it under `files`, which the job lists with absolute paths.

## Narration

Narration is optional: a film with no `narration` anywhere and no voiceover track is silent. Once any language is narrated, every language of the film must be.

Add `narration` to each narrated shot as a language map, e.g. `{"zh":"发一条消息。","en":"Send a message."}`. A root `narration` map instead makes one continuous track. Optional `voiceover` settings accept `dir`, `engine` (`azure`/`edge`/`command`), `voices`, `rate` and `volume`; with ElevenLabs also `stability`, `similarity`, `delivery` and `take: "one"`, and `maxPause` for any engine. A shot's `delivery` (`"[curious]"`) is spoken before its narration and never captioned (eleven_v4, eleven_v4_turbo, eleven_v3; see [voice-casting.md](voice-casting.md)). Defaults: `voiceover/`, configured Azure or the Edge preview provider, and the bundled Chinese/English voice choices. These defaults are a legacy preview path, not a quality ranking. Choose the narrator with [voice-casting.md](voice-casting.md); other languages need an explicit appropriate voice. `command` additionally takes an argv `command`, explicit `model` and optional `instructions`, requires `--allow-code`, and never falls back to Edge after failure.

`voiceover.say` is an optional string-to-string map, for example `{"有数": "有树"}`: narration “抬头就有数” is sent to TTS as “抬头就有树”, while captions keep “抬头就有数”. Use it when a polyphonic character or tone sandhi is read incorrectly and you want to keep the original subtitles. Keys must be non-empty and values must be strings; replacements run in descending key-length order. The cache and voice manifest use the resulting spoken text, so changing its pronunciation regenerates audio, while unchanged spoken text reuses it. When substitutions change the script, captions use the original text with estimated timing rather than the provider’s substituted cue text.

`motion-use voiceover <project>` supports films and caches one audio file per language/shot. `render` automatically generates missing or outdated narration before frame capture. Generation uses the voice provider's network service; the frame renderer stays local. Imported `audio` tracks with `role: "voiceover"` take precedence. Optional `lang` selects one language; omit it for an intentionally shared track. User recordings are preserved. When trimming silence from imported or own recordings, trim only the end; preserve the opening silence and quiet onset. Trimming the start cut the E from “ESP” (recognized as “PSP”); even leaving 60 ms at both ends cut the nasal m from “Mac” (recognized as “Nike”). For recordings placed in a shot’s narration window, estimate an event’s alignment as `shot start + 0.08 s + opening silence + pause position` within the spoken line; explicitly imported tracks instead use their authored `start` and `offset`.

Before locking narration or rendering, audition 3–5 voices on the same, most emotional line, then choose the voice and rate.
In a temporary project copy, use a fresh `voiceover.dir`, keep `narration` on one shot only, omit root `narration` and imported voiceover tracks, and change `voiceover.voices.zh` between runs of `motion-use voiceover <project> --lang zh`.
Save each candidate clip before the next run replaces it; tune `voiceover.rate` after choosing the voice, then apply both settings to the full project.
Listen by ear: emphatic lines can sound hoarse or crack; ASR checks words, not vocal quality. Confirm authorization for preview online TTS voices before public release.

Each shot's spoken window starts 80 ms after its start and ends 80 ms before its end. Whole-film narration has 100 ms at each edge. Audio that does not fit fails: shorten the script or retime the authored shots and drawing; words are never trimmed to fit. `voiceover:false` opts into a deliberately unnarrated film, not an automatic fallback after a provider failure.

Final delivery verifies that the voice-only reference actually appears in the MP4's mix, using per-window waveform correlation and non-silence checks. This checks presence and alignment of the expected signal, not speech recognition or listening quality. A music-only MP4 cannot pass required narration, and a failed candidate never replaces the last delivered video. Generated audio and voice manifests are excluded from release packages. Narrated film filenames end in `-VO.mp4`, making them distinct from older unnarrated exports.

## Sound and narration

Set `music.duck` to false to keep music at its authored level under narration. True uses the default ducking settings.

`music` accepts `{"score":"composition/score.js","volume":0.6}` (the film's own music, written for it: [music.md](music.md)), `{"file":"audio/song.wav","volume":0.6,"bpm":120,"from":1.3}`, `"none"`, or a built-in bed `{"builtin":"pulse","why":"…","volume":0.6,"hits":[4.6,9.2]}`. A built-in bed sounds the same in every film of its mood: without `why` validation warns, and so does `--release` (with `--gate` it refuses); the same for an unchanged starter score. Each release's music is recorded in `~/.local/share/motion-use/music-index.json`, and one that matches an earlier film (same bed, song, or the same instruments, key and tempo) is reported. Built-in moods: `promo`, `explainer`, `pulse` (plucked strings, soft downbeat), `chiptune`, `pentatonic` (plucked D minor pentatonic) and `ambient`; `hits` adds a thump and a plucked accent at those seconds. Root `bpm` wins over the music's BPM; a built-in mood otherwise sets the tempo. Built-in music uses that same tempo, so `motion.beat(seconds)` lines up with it. For imported music, `motion-use beats song.wav` measures the tempo, the first downbeat, per-bar loudness and the drop (4/4 assumed) and prints `{"file", "bpm", "from"}`: `from` is the song second that plays at film second 0, so starting on the downbeat makes `motion.beat(t)` count the song's beats. `still --beats 1` (or `4` for one per bar) renders a frame on every beat of the grid.


`motion-use beats song.wav --drop-at 5.5` places the detected drop at film second 5.5 and prints the aligned `music` line: `from = drop.start - dropAt`, rounded to three decimal places. A negative offset fails with the latest possible film second (`drop.start`); no detected drop also fails. Human output lists bar lines on the film timeline; `--json` includes `film_bars`, an array of seconds at or after film second 0, ending before the song ends, capped at 64 lines (including the final partial bar). With `--from`/`--to`, detection is limited to that range and bar lines stop at the analysed end; `drop.start` and `music.from` remain absolute song seconds. Alignment can start between downbeats, so the film's zero-based `motion.beat(t)` grid need not match these bar lines.

```json
"audio": [
  {"file":"audio/narration.wav","role":"voiceover","start":1.2,"offset":0,"length":4.5,"volume":1},
  {"file":"audio/click.wav","role":"sfx","start":3.6,"volume":0.5}
]
```

Times refer to the output timeline. Omitted `length` uses the remaining source duration. Validation rejects a source overrun or a clip running past the film; trim it explicitly or extend the authored picture. Voiceover windows duck the music with short ramps by default. Use `"duck": false` when music should stay at `music.volume` throughout the film; the final fade and master loudness normalization still apply. HyperFrames owns media playback and the final mix; the drawing code does not play audio. `render` normalizes the final track without re-encoding the video. Imported audio must already have suitable authorization.

For bundled licensed sounds, use `{"effect":"click","role":"sfx","start":3.38,"volume":0.6}` instead of a file. Effects: `click`, `switch`, `whoosh`, `ding`, `stamp`, `thud`, `paper`, `explosion`, `train`, `map-pin`, `page-turn`, `low-boom`, and short UI sounds `type` (a key tap), `delete` (a duller backspace tick), `select` (a click-blip), `pop`, `tick` and `rise` (a 0.8 s riser); sources/licenses are in ASSETS.md. `start` is the beginning of the file, not its loudest transient. Add `"align": "peak"` to any clip and validation measures where it peaks and moves it so that moment lands on `start` (trimming the head when the clip would begin before 0).

`"pitch"` (0.5–2, default 1) plays any clip at that playback rate, as a sampler does: pitch and length change together (1.12 is about two semitones higher and lasts 1/1.12 as long; `length` and `offset` stay in source seconds, and the cut-off check uses `length / pitch`). `align:"peak"` still lands the hit on `start`. A run of picks or bullets that climbs a little with each element: `{"effect":"select","start":2.0,"pitch":1}`, `{"effect":"select","start":2.25,"pitch":1.06}`, `{"effect":"select","start":2.5,"pitch":1.12}`, … ; one `type` per typed character (and `delete` per erased one) under typed text, with small pitch variations (0.96–1.04) so a run does not sound like a loop.

## Delivery review

`render` writes a technical report and contact sheet from the delivered MP4. It checks full-file decoding, measured dimensions/FPS/duration, audio presence, integrated loudness, true peak and per-shot RMS. Black intervals and freeze starts over 0.8 seconds are signals to inspect. Review times include the opening, shot midpoints, the final frame, and both sides of shot boundaries.

`motion` in the report holds the motion lights measured on the MP4: fast movement inside shots, empty mid-film frames, blue-purple share and flashes (WCAG 2.3.1: more than three general flashes in any one second is red, with the window in `flash_windows`) (thresholds and calibration in [directing.md](directing.md)). Red lights are warnings in the report; with `--gate` a red light fails the render; `--allow-static "why"` / `--allow-blue-purple "why"` (or the matching `look` fields) downgrade it to yellow and are recorded under `motion.allowed`. Films shorter than 20 s get yellow instead of red for pacing. `independent_reviews` lists `reviews/*.md` notes written by someone who watched only the MP4. `motion.demo_similarity` is the share of frames that follow the starter or a bundled example: runs of at least three consecutive frames whose layout matches one demo (edges and brightness, polarity ignored, so a re-coloured copy still counts) while advancing through it in order. A single look-alike frame does not count. A warning at 0.3; never a gate. `render --json` prints a compact summary; add `--verbose` for every narration segment and motion light.

`narration_check`: before capture, render transcribes every generated narration clip (faster-whisper through `uv`, model `small` unless `--asr-model`; transcripts cached in `voiceover/.motion-use-asr.json` by clip hash) and compares it with its script. Flagged: an acronym or Latin word heard differently ("AI" spoken "A-A-I" — spell it "A I" in the script, subtitles may keep "AI"), a homophone that forms a dictionary word with a many-reading neighbour (重试 heard 重视: the voice read 重 as zhòng — use 再试), a different-sounding word, missing or extra words, or a line under 80 % similar. Plain ASR spelling (它 → 他) is listed but not flagged. Without `uv` or the model the check is skipped with a note. `motion-use voiceover check <dir>` runs it alone; `--no-asr` skips it. With `voiceover.say`, the comparison uses the substituted spoken text.

Chinese comparisons use tone-bearing dictionary readings when the cached ASR result includes them: different tones are flagged, while same-tone homophone spelling differences do not lower similarity. Old caches fall back to toneless comparison; run `motion-use voiceover check <dir> --force` to refresh them. These readings describe ASR’s spelling, not measured audio pitch: “有数” read as shǔ may still transcribe as “有数” and pass, and the third-tone sandhi of “板” becoming bán in “小板子” needs listening or pitch review. Conversely, correctly spoken “下一班” may be transcribed as “下一半” and flagged for tone review. Listen to confirm polyphones, names, consecutive third tones and suspected ASR errors. If the reading is wrong, use `voiceover.say` to substitute a homophone without changing subtitles; both tone comparison and exact listening-review records use that substituted spoken text (see Reading and motion diagnostics).

`canvas_check`: before capture, still and render (including range previews) call the composition at every output frame time across the whole film, in Chrome or motion-render. Too few Canvas arguments, NaN/Infinity numeric arguments or properties, and drawFrame exceptions fail even without `--gate` or with `--no-text-check`; errors list the first time (two decimal seconds), zero-based frame index and affected frame count, grouped into at most 15 entries in terminal and JSON output. `--no-canvas-check` temporarily skips this check for false positives.

`text_check`: render and still draw the film every 0.1 s on a private canvas and measure each `fillText`/`strokeText` box through the current transform. Text partly off the frame for 0.3 s or more is reported with its string and time (a whip through an edge is not); in portrait, text outside `view.safe` likewise. It also reports two different strings drawn over each other while both are at least 25% opaque (a cross-fade that puts the new line where the old one is still fading, a footnote under a translucent subtitle plate): wherever the visible strings change between samples it re-draws every frame, so a 0.08 s overlap is found. An opaque fill drawn between the two (a solid plate) hides the lower one and does not count. It also reports, as warnings only: a line gone before it can be read (0.3 s per word + 0.15 s per CJK character + 0.5 s; a line counts from when its first word or letter appeared, digits are ignored so a rolling counter is one line, and a line still up at the end is not judged), and filled text under WCAG contrast against the median pixel under its box while fully shown for 0.3 s or more (4.5:1; 3:1 for large text, 24 px or more, or 18.66 px at weight 700+, in frame pixels, which most film titles are), and large text (at least 5% of the frame's short side: a hook title) over a busy picture for 0.2 s or more: the picture under the title just before its first draw, on a 64-cell-wide grey grid, with 6% or more of neighbouring cells differing by over 40 of 255 (`kind: "busy"`, `edges`, `at`). Footage that already shows words where the title goes (a hook cut whose shot read "全选。" under the title) measures 16% and up; gradients, grain and ordinary photos stay under 6%. Pick another shot, move the title, or put a plate or dark band under it; a halo or outline drawn first is part of the title and does not count. The colour is the fill style of the draw call; gradients, patterns and outlines are not judged. For decorative text use `M.texture(c, ctx => { /* text as texture */ })`; the callback is excluded from all text checks. Text drawn into your own offscreen canvas is also not seen, nor text an external engine draws (an overlay composition is measured; see External engines). `--gate` makes a flagged narration line, off-frame text or a collision fail the render; `--no-text-check` skips it.

`snapshot`: each full render stores its inputs (film.json, drawing code, voiceover clips and their manifest, footage, images, `files`, an external engine's script files, music; files over 200 MB by hash only) under `out/.snapshots/`, deduplicated by sha256. `render --snapshot <id or release-manifest.json>` restores them and renders into `out/snapshot-<id>/` — the same cut after the narration or film changed (with the same motion-use version, bit-identical).

`render --release`: renders at high quality with near-lossless CRF 10, then encodes the platform masters into `out/release/`: `<name>-<lang>-<format>.mp4` (x264 veryslow, CRF 16, yuv420p, faststart, AAC 192 kbps 48 kHz), a two-pass `-x.mp4` under 45 MB for X when a landscape master is larger, and the cover. `release-manifest.json` lists every file with sha256, size, duration, fps, bitrate, dimensions, its voiceover hashes, the snapshot and the motion-use version. `motion-use verify --manifest <manifest> [file]` passes only for a file that is byte-for-byte a listed master; a same-named file with other bytes is reported as a stale or edited cut. `--max-size`/`--target github` are for README copies, never for release.

`visual_review: "pending"` is intentional: neither a successful encode nor a numeric report proves the film looks good. Canvas typography is invisible to DOM text audits. Read the frames and watch the MP4; record the outcome and remaining concerns in `DIRECTOR.md`. Review files are written only into directories owned by motion-use. Concurrent renders/stills targeting the same output are unsupported.

## Existing briefs

`brief.json` and `--style` / `--story` keep their previous scene behavior. Use `--mode template` explicitly when creating information-card videos. `--allow-code` authorizes film code; `--allow-custom-html` remains the separate opt-in for template HTML scenes. Validation never executes the authored script. Static lint checks are not a security boundary for arbitrary code.


## Preview before rendering

```bash
motion-use preview <dir|film.json> --lang en --format vertical
motion-use preview examples/kinetic --no-open --port 0
```

`preview` opens a local browser review for a film's composition: inspect picture, pacing and narration before making a video. It builds HTML and a single premixed WAV with the same `proj.mix` description and ffmpeg mixer as formal rendering (music, effects, narration, volumes, ducking and fades). It does not apply delivery loudness normalization. Existing narration recordings are used; preview never generates speech or accesses a voice service. Generate missing narration with `voiceover` first.

The server listens only on `127.0.0.1` and prints its URL. The default port (or `--port 0`) is random; `--port N` fixes it. macOS uses `open`, Linux uses `xdg-open`; `--no-open` only prints the URL. Stop with Ctrl+C. Select one language and format at a time; the default is the first declared language and format.

Play/pause with Space, drag the timeline, step one film frame with the arrow keys, or click a shot to jump to its start. The storyboard lists each shot's id, time window, action, text and narration in the selected language. A premixed audio element supplies the clock; silent films use `requestAnimationFrame`. Portrait formats include an optional platform occlusion overlay: it tints the area outside `safeBox` from `src/film.mjs`, matching `view.safe` and `still --guides` (6–86% across, 10–76% down). These are approximate feed UI margins, not platform specifications.

Refresh after editing: requests for the review page or built index check film.json, the composition directory, declared assets/libraries and audio source mtimes. Changed inputs rebuild under `out/.build/preview-<name>-<lang>-<format>/`; only changes to the audio mix or its sources remix the WAV. No MP4 or finished film frame capture is made. `videos` footage is supported: normal `buildFilm` processing extracts source JPEG frames for exact seeking. `brief.json` and external command engines are rejected; command engines require rendering film frames, which preview does not perform.

Preview is for human review before rendering, not delivery verification, and does not replace `render`, its technical checks or review of the delivered MP4. Only preview authored code you wrote or trust: the composition runs in your browser. Do not run concurrent build commands against the same preview directory.
## Direction cards and production records

`motion-use catalog [styles|shots] [id] [--json]` reads original motion-use cards with intended use, timing parameters, pitfalls and implementation location. `catalog --out <fresh-dir>` writes a self-contained HTML gallery with live studies, pause/scrub and reduced-motion support. `study <id> <fresh-dir>` writes the same drawing mechanism into a renderable six-second film. The gallery uses illustrative objects and data, and its studies demonstrate mechanisms rather than finished film quality. Use landscape studies as references; recompose for portrait safe areas.

[production.md](production.md) specifies three-direction previews, required-feature/source/shot mapping, measured timing, review evidence and editable delivery. Keep film.json as the execution timeline; project-local direction and review records explain the choices.

## Imported subtitles, keyword events and subtitle appearance

```json
"captions": {
  "zh": [{"text":"信号抵达。", "start":2.1, "end":3.5, "estimated":false}]
},
"cues": {
  "zh": {"arrival":{"time":2.4,"estimated":false}}
},
"captionStyle": {"plate":"rgba(0,0,0,0.9)", "y":0.86, "size":52}
```

Explicit `captions.<lang>` replace generated sentence cues for that language. An empty list intentionally disables automatic subtitles for that language. Entries must be ordered and non-overlapping inside the film. `estimated` should remain true for interpolated/manual estimates. Keywords require an explicit estimated boolean; timestamps do not become measured merely by entering this JSON.

`M.cue('arrival')` returns the current language's event time, and throws if missing; `M.hasCue('arrival')` tests availability. Use the same timestamp for picture and SFX placement. No event silently falls back to zero. Service sentence timestamps and character-share estimates remain the default when explicit captions are absent.

`captionStyle` supports `plate`, `color`, `x`, `y`, `size`, `maxWidth`, `weight`, `lines`. x/y are fractions of the current frame; sizes are output pixels. Default subtitle plate opacity is 0.78. A translucent plate may still leave underlying labels visible; use an opaque plate or keep the subtitle area clear when the picture needs it. `M.captions` call options override this style. Titles drawn with `M.caption` remain independent.

## Narration measurements and retiming

Generated narration is MP3 (`voiceover/<lang>/<shot-id>.mp3`, Azure: 24 kHz, 96 kbps mono). Imported `.wav`, `.m4a`, `.aac` and `.ogg` recordings are supported and take precedence. Read `voiceover --json` for actual file path, format, duration, window and `fits`; never infer the file extension. Oversized speech is retained and reported, not trimmed.

For per-shot timing, mark shots `"duration":"narration","tail":0.4` while retaining provisional numeric start/end. Generate narration first, then run `motion-use retime <film> --out <new-json-beside-film>`. It uses the longest measured clip across languages, adds the 0.08 s lead, 0.08 s end margin and requested tail, and rounds to whole frames. Other shots keep their frame-rounded durations. The proposal defaults to `film.retimed.json`; the source file and `brief.length` target are preserved. Review the difference before rendering the proposal. A target mismatch remains visible as a warning.

Retime before placing external subtitles/cues or absolute-time audio/footage; shot-anchored audio/footage can follow the retimed windows. Root continuous narration cannot set per-shot lengths. Films up to 3600 seconds can use a single timeline and soundtrack. Music hit times and drawing choreography still need to follow the new shot windows.

For measured word timing, `voiceover --engine azure --word-timing` uses Azure Speech SDK 1.52.0 in an optional uv-managed Python environment. Credentials remain in the environment; audio and service word boundaries are cached together. No call to this service happens in catalog, handoff or retime. The normal Azure REST route remains audio-only. SDK unavailable or no returned boundaries means an explicit failure, not invented timing. [Azure event documentation](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-speech-synthesis#subscribe-to-synthesizer-events).

`M.at('phrase', {shot:'shot-id', occurrence:0})` reads only service boundaries whose audio hash and script still match. `shot` is optional; multiple matches require it or an explicit zero-based occurrence. No measured match throws. Matches must start and end on service word boundaries inside the same shot; whitespace between words is ignored. A substring inside a service word has no measured onset and is rejected. Manual/imported sources can use named `cues` instead. Do not treat this as forced alignment of arbitrary recordings.

## Custom font families

```json
"fonts": {"Title":{"file":"fonts/title.ttf", "license":"fonts/title-license.txt"}}
```

Family names use letters, numbers and hyphens, starting with a letter. Each family needs an existing local TTF/OTF/WOFF/WOFF2 and licence file inside the project. Fonts are subset to film text and drawing-source characters, copied as `assets/fonts/brand-Title.woff2`, and declared under `font-family:"Title"`. In your drawing, use `ctx.font = '700 72px "Title", "Film Sans"'`; bundled fonts remain available as fallback. Validation checks aggregate glyph coverage and rejects unreadable fonts. It does not prove every explicitly selected family covers every string; inspect the actual render for unwanted fallback. Snapshots and handoff include the declared fonts and licence files.

## Diagrams and chapters

For technical design walkthroughs (`init --mode tech-review`, `brief.setting: "tech-review"`; spoken rules in [narration-writing.md](narration-writing.md#technical-design-walkthrough-tech-review-init---mode-tech-review)) the design document's own diagrams are the picture and animation fills in what a still diagram cannot show.

`motion-use diagram boxes <file.svg>` reads a diagram exported as SVG (Feishu/Lark whiteboard, draw.io, Figma, Excalidraw) and prints `{width, height, boxes: {id: {x, y, w, h, label}}, paths: {id: [[x, y], …]}}` in image pixels (the viewBox mapped onto width/height, transforms applied). Shapes are rect, circle, ellipse, image, foreignObject, polygon and closed paths; a shape without an `id` takes the text drawn inside it (「游戏服务」), a group's `id` names its largest shape, duplicates get `-2`. Open paths, lines and polylines that carry an `id` become `paths`. `--into film.json --name arch` writes `data.diagrams.arch` and `assets.arch`; `--out boxes.json` writes a fresh file. A PNG export has no geometry: export SVG, or write the boxes by hand.

Shots may carry `chapter: {n, title}` and `chapterStart: true` on the shot that opens the chapter; a chapter can span several shots. Validation warns when a chapter's first shot lacks `chapterStart`, when a later shot restarts it, and when chapters go backwards.

Drawing helpers (coordinates are diagram pixels; boxes are `[x, y, w, h]`, `{x, y, w, h}`, an id, or `"name:id"`):

- `map = M.diagram(c, image, view?, {rect, alpha})` draws the diagram with `view = [cx, cy, w, h?]` (centre and visible width; `h` defaults to the rect's aspect) fitted by width and height together inside `rect` (default `M.tutorialLayout()`, above the subtitles). Only the visible source region is drawn (nine-argument `drawImage`). `map.p(point|box)` and `map.box(box)` give canvas positions.
- `M.viewAt(t, [[t0, view], [t1, view], …], {dur: 0.7})` eases the camera between views, e.g. walking a sequence diagram stage by stage.
- `M.token(c, map, points, k, label?, {hold})` moves a label along a polyline (points or box ids) with the travelled path highlighted; `k` is progress 0–1.
- `M.glow(c, map, box, k)` outlines a box; `M.dim(c, map, box, k)` greys one out (not used by this design).
- `M.chapters(c, t, {card: 1.5})` plays a full-frame card (big number, title) for the first `card` seconds of a `chapterStart` shot and pins `3 · 一局怎么走` top-left for every shot of the chapter. Call it before `M.captions`.
- `M.when(phrase, {shot, off})` is when a phrase of the shot's narration is said (absolute seconds): measured word timing when the voice service gave it, otherwise its position in the text over the voiced part of the shot. A phrase the narration no longer says returns `Infinity`, so the action never appears rather than appearing at a wrong time.

The tech-review template drives these from `film.data.walk[shotId] = {diagram, views: [[phrase, view]], glow: [[phrase, box]], dim: [box], tokens: [[phrase, path | [boxes], label, seconds]]}`; replace the placeholder `assets/architecture.svg` with the document's diagram.

## Maps and geographic drawing

```bash
motion-use geo world --out world-map.json --width 1600 --height 900
motion-use geo china-provinces --out provinces.json
motion-use geo boundaries.geojson --out local-map.json --projection equirectangular --simplify 0.6
motion-use geo boundaries.topojson --object provinces --id-field name --out local-map.json
```

Input is local Polygon/MultiPolygon GeoJSON or TopoJSON. The compiler fits Mercator (default) or equirectangular projection into the requested canvas with a 16 px margin; simplification tolerance is in output pixels. An explicit `--id-field` selects that properties field, overriding feature.id; missing/empty selected values fail. Without it, IDs use a nonempty feature.id, then properties.name, then the feature index. Duplicate IDs fail. Interior rings remain holes. Projection parameters are saved so `M.geoPoint` places longitude/latitude into the same drawing coordinates. Split antimeridian-crossing rings upstream. The compiler does not perform union, repair invalid polygons, reconstruct historical borders or prove topology after simplification; inspect the output at your selected tolerance.

`world` uses bundled Natural Earth 1:110m admin-0 geometry, public domain, with source/transform information in assets/geo/SOURCES.md. These are present-day illustrative boundaries, not historical or authoritative borders. `china-provinces` provides geoBoundaries gbOpen CHN ADM1: 34 units representing 2019, under CC BY 4.0 distribution terms. It preserves source shapeID values and names; output metadata includes the year and required attribution. Credit **geoBoundaries — www.geoboundaries.org — CC BY 4.0** in the film/product and record changes. Licence text and pinned provenance are bundled beside the data. This is illustrative source geometry; use suitable checked material for historical or authoritative claims.

Load compiled JSON through a declared `files` entry, before declaring readiness. Draw it inside the camera/world transform:

```js
M.map(c, t, geo, {fills:[{at:2, ids:['region-id'], color:'#c55238', duration:0.3, stagger:0.1}]});
const a = M.geoPoint(geo, 116.4, 39.9), b = M.geoPoint(geo, 121.5, 31.2);
M.arrow(c, t, [a,b], {at:2.4,dur:1.2}); // preprojected points; use more points for a curve
M.pin(c, t, b, {at:3.6,text:'Destination'});
```

M.route draws an arc-length reveal; M.arrow adds a head, M.pin adds a landing mark. Region fill events use hex colours for interpolated blends. `M.list(c,t,[[0,['A','B']],[4,['A','C']]],{x:80,y:160,gap:56})` provides a non-overlapping old-text exit/new-text entrance. Items may be `{id,text,color}`; shared items are drawn once. Keep item rows stable for continuity. Set the update event after the last staggered region changes, not when the first one starts.

Camera events and `base` accept `anchor:[screenX,screenY]`: the event's world point lands there rather than at frame centre. `M.toScreen` uses the same anchor. Existing camera calls retain the centred default; to use an anchor with the compact `shoot` API, provide object events rather than tuple events.

## Editing variants and handoff

`render --no-captions` suppresses M.captions (including explicit lists); `--no-bgm` omits root background music and audio tracks labelled role music. Other source drawing, unlabelled audio, narration and SFX remain. Both flags also apply to still. Authored films only. Output/build IDs include the flags, so variants cannot overwrite each other. Snapshots remember the variant switches for exact replay.

`motion-use handoff <film> --out <fresh-dir>` exports explicitly declared sources, separate audio, editable SRT, shot frame boundaries, captions/keywords with timing flags, material declarations and file hashes. Built-in music is generated as a separate source. It does not render a clean picture, create a normalized final mix or write an editor's native draft. No unrelated folder files are copied. The package README describes import and audio-doubling limits.

Declare known provenance in film.json:

```json
"provenance": {"media/photo.jpg":{"sourceUrl":"https://example.org/source", "license":"CC-BY-4.0", "useBasis":"Use under the source page's attribution terms; credit recorded in DIRECTOR.md"}}
```

Use null when a source/permission is unknown, rather than guessing. Hashes are computed from the actual copied files. `handoff --check --out <package>` checks those exported bytes. Neither that check nor a declared licence string proves legal permission, current-source freshness or editor compatibility. A new source edit needs a new export; publish masters still go through release manifests.

## Transparent effect assets (`render --alpha`)

`motion-use render <film> --alpha --allow-code` turns a film into a silent, transparent effect asset for a game, an app or an editor: a hit spark, a lightning strike, a level-up burst. The page has no background (`html, body` transparent) and `drawFrame` must paint none: no `M.paper`, no full-canvas `fillRect`. Draw only the effect. If every pixel of every frame comes out opaque, the render fails and says so. Chrome captures RGBA PNGs (the native renderer has no transparent output yet). Motion blur is off, because the running average assumes an opaque background. Sound (music, narration, effects) is left out.

Everything goes in `out/alpha/<id>/`:

| File | What it is |
| --- | --- |
| `frames/<name>_0000.png …` | Straight-alpha RGBA PNG sequence, numbered from 0 |
| `<name>-sheet.png` (or `-sheet-1.png`, `-sheet-2.png` …) | Sprite sheet, left to right then top to bottom; unused cells transparent; at most 4096 px a side, extra frames on more sheets |
| `<name>.webm` | VP9 with alpha (`yuva420p`): web pages and engines that play video |
| `<name>.mov` | ProRes 4444 with alpha: After Effects, Premiere, Final Cut, DaVinci |
| `<name>.gif` | Preview only: GIF alpha is one bit, so soft glow gets a hard edge |
| `preview.png` | Contact sheet: every few frames over a dark UI colour and over a checkerboard |
| `<name>.json` | fps, frame count and size, sheet grid, where the frames sat on the film canvas (`source.crop`), the scale, the anchor and which frames the preview shows |

By default frames are cropped to the union of everything drawn across all frames (alpha ≥ 4/255) plus 8 px, with even sides. `--no-trim` keeps the whole canvas, for example when several assets have to share one anchor. `--scale 0.5` shrinks every frame; `--scale fit` picks the largest scale that puts every frame on one sheet (`--sheet-max 8192` raises the 4096 px limit). Scaling runs on premultiplied pixels, so glow keeps no dark fringe. `--outputs sheet,webm` writes only those besides the frames and preview (any of frames, sheet, webm, mov, gif). `--preview-frames 16` sets how many frames the contact sheet shows; the fullest frame (the peak) is always one of them.

The canvas is the film's format: `landscape`, `vertical`, `square`, or a custom `"WxH"` in `formats` (even sides, 64–4096), e.g. `["1600x2000"]` for an explosion wider than 1080. The report names the frames in which the drawing reaches a canvas edge (it is cut off there); `still --alpha` warns the same per still, and shows each still over the dark colour and a checkerboard. Capture runs on several Chrome workers (`--workers` to change; `--gpu` is faster still, with frames that may differ by invisible noise between runs).

Root `anchor: [x, y]` (canvas pixels, e.g. where a bolt lands) is reported in the manifest in frame pixels and as a 0–1 `pivot`, so an engine can place the trimmed frames. Set `duration` and `fps` to what the engine plays (a 1 s hit at 30 fps is 30 frames). `--release`, `--max-size`, `--target`, `--from/--to`, `--snapshot`, `--no-captions` and `--no-bgm` don't apply. An external-engine film is refused, because its frames are opaque.

Glow composited with normal alpha blending on a dark game scene looks a little weaker than in the dark half of `preview.png`. In the engine, an additive blend restores it.

## Long films assembled from parts

A single authored film can run up to 3600 seconds. Native rendering streams frames into one encoder and mixes the full soundtrack once, so there is no 180-second split or music restart. Use separate parts when you want independent production/review units; a joined master can be longer. Render all parts at identical size and frame rate, then write:

```json
{"name":"history","lang":"zh","format":"landscape","parts":[
  {"file":"part-a/out/release/a.mp4","manifest":"part-a/out/release/release-manifest.json","from":0,"to":150},
  {"file":"part-b/out/release/b.mp4","manifest":"part-b/out/release/release-manifest.json"}
]}
```

`motion-use concat parts.json --out joined --release` validates any supplied part manifest against the full source file before trimming. It records source SHA256, snapshot ID (when supplied), source range and placement. Ranges are frame-rounded; mixed resolution/fps is rejected. Silent parts receive a silent audio span only when another part has audio.

The complete soundtrack is normalized once, and the actual joined file is decoded/measured. Each seam gets a three-second freeze scan and before/after mean-level measurements; reported static spans and level jumps require review. These signals do not establish whether a hold is useful or the music transition sounds natural. Watch and listen across every join, trimming deliberate per-part head/tail holds in parts.json. No crossfade is invented.

A successful --release writes release/<name>.mp4 and release-manifest.json with the part chain; existing `verify --manifest` works on the joined master. Failed candidates remain in preview with no release manifest. Source parts are recorded by hash, not bundled; retain their projects and snapshots to rebuild. No generated narration/script correspondence is inferred for an arbitrary input MP4.

## Draft and still evidence

Draft renders are retained under out/preview/*-draft.mp4 even when delivery measurements are red; review reports retain the failed measurements. High/release candidates still cannot replace approved outputs on failure. An explicit --gate remains a request to stop on text/narration failures.

Each still invocation writes to a unique out/stills/<id>/<selection>-<run>/ directory, with full-resolution frames, sheet.png and frames.json (time, shot ID, full frame path). --shot captures the first settled, middle and final stable frame, approximately 0.3 s before the end. Use --at to examine an exit or exact boundary. Failed attempts cannot return an earlier run's sheet as current evidence. Existing old sheets are preserved as history. Output ownership lives in out/.motion-use-outputs.json, keyed by relative path and file hash; it is portable when copied with the output directory.

## Render on another machine

Use an isolated remote project directory and the same motion-use version/renderer for reproducibility. Sync the declared inputs and licence files; do not sync .env, private credentials, node_modules or live build folders. Configure voice-service credentials separately on the render machine, or sync only the authorized pre-generated voice clips and their manifest.

Example (replace the explicit host and paths):

```bash
rsync -a --exclude out/ --exclude node_modules/ --exclude '.env*' ./my-film/ render-host:~/renders/my-film/
ssh render-host 'motion-use render ~/renders/my-film --allow-code --release --json'
# Pull into a new local result directory; never overwrite another live render's build/still folders.
rsync -a render-host:~/renders/my-film/out/release/ ./remote-result/release/
rsync -a render-host:~/renders/my-film/out/review/ ./remote-result/review/
rsync -a render-host:~/renders/my-film/out/.snapshots/ ./remote-result/.snapshots/
motion-use verify --manifest ./remote-result/release/release-manifest.json ./remote-result/release/<master>.mp4
# Local review/stills use another --out; do not share an active build folder.
motion-use still ./my-film --allow-code --out ./local-review
```

This is an explicit synchronization workflow, not a --remote renderer. Quoted paths/host commands must be adjusted for the actual machine. Omit --delete; do not share a folder between simultaneous jobs. A verified downloaded hash proves transport/file identity, not visual acceptance on the target platform.

## Reading and motion diagnostics

Chinese narration comparisons use tone-bearing readings when the cached transcript has them. Same-sound spelling differences and equivalent Chinese/Arabic numerals do not lower similarity; different tones, near consonants and ambiguous polyphones remain review signals. ASR cannot prove a name's intended pronunciation. Old caches remain compatible with the earlier toneless comparison; explicitly run `motion-use voiceover check <film> --force` to refresh them. This flag applies to that check; render --force retains its output-overwrite meaning.

The text probe decodes native output as a UTF-8 stream and deduplicates the same string's coincident stroke/fill passes for reading-time analysis. A label carried fully outside the frame is distinguished from text disappearing in place. Contrast still uses a coincident stroke as backing when available; these checks do not assess every decorative/offscreen-canvas treatment.

Motion reports retain the grayscale fast_ratio measurement and add colour-region events (at least 5% of a 160 px analysis frame changes a channel by at least 24). Recolouring a region can therefore count as an event even when its luminance barely changes. Low fast_ratio with frequent region events gets a specific note; a red delivery light is not silently waived. Review the cut and record a deliberate allow-static reason when its measured motion is appropriate to the subject.

Tone-bearing transcript text is still ASR's spelling, not a measurement of spoken tone; names may produce more conservative flags. After actually listening, a reviewer can record an exact exception under `narrationReviews["zh/shot-id"]`: `{sha256, script, heard, reason}`. Use the check report's audio_sha256 and exact script/heard strings. It applies only while all three still match, preserves comparison_flagged and the underlying changes, and records reviewed.reason. Changed audio, script or transcript invalidates it automatically. This is a review record, not an authentication mechanism; never fabricate one to pass a gate.

### Frame boundaries and concurrent jobs

Shot windows are half-open: `[start, end)`. Author boundaries as integer frames
(e.g. `4310 / 60`). `view.frame` is the integer output frame on the original film
timeline, including range offsets; `view.sampleTime` is the current blur sample's
seconds. `M.activeShot(t)` selects a shot using frame-rounded start/end boundaries.
Motion-blur samples stop at the active shot's start, so its first frame cannot
contain a held frame from the previous shot. Keep using sample time `t` for smooth
motion within the shot. Native stills pass full-precision timestamps.

`still` and `render` acquire `<out>/.motion-use.lock` before modifying build files.
Use a separate `--out` for simultaneous jobs. A crash leaves the PID, host and run
ID for inspection; locks are never stolen automatically. Only remove an abandoned
lock after verifying its owner has stopped (including any renderer/encoder children).
On a requested batch cancellation, the supervisor records locks created by its
own built-in children and removes only matching PID/host/run locks after their
whole process group has exited. Forced SIGKILL, crashes, external executables
and unknown owners retain their locks for inspection; cancellation stays cancelled.

`render --json --progress json` writes one final result to stdout and newline-delimited
progress events to stderr (`--progress text` is human-readable; default `none`).
Events include phase, start/finish/error, elapsed seconds and language/format when
available. Native capture/encoding reports completed/total frames from ffmpeg;
Chrome and external engines currently report phases. Decode, motion analysis and
release encoding have separate phases. No ETA is guessed; phase events describe
operations, not an assurance that a process is making progress between events.

`retime` requires a matching narration manifest entry for every narration-timed
clip: current script, configured voice/rate/engine and audio SHA-256. Untracked
recordings remain usable as imported audio with explicit timing; they cannot be
automatically retimed without provenance. Generation errors preserve prior audio,
mark it stale and include errors in the JSON result. HTTP 429 receives two retries
with 1s/2s backoff; service URLs are redacted from errors.

### Project locations

`motion-use init demo` creates `~/motion-use/demo/`; configure the root with
`MOTION_USE_PROJECTS`. This is separate from `MOTION_USE_HOME`, which installs the
CLI and renderer. `init ./demo`, `init .` and absolute paths remain explicit paths.
Without an argument, init uses `film` (or `--name`). New authored projects include
SCRIPT.md and reviews/ for the script-first production process in production.md.
Bare names such as `validate demo` or `render demo` resolve in the project root when no local project/path with that name exists; `demo/film.json` and `demo/brief.json` work too. Existing local paths take priority; `./demo` is always explicit.
`motion-use list --json` lists direct child projects with name, duration and the
standard `out/release/release-manifest.json`'s master path/time. Missing masters
are marked; custom output folders and projects outside this root are not scanned.

### Speech copy and subtitle grouping

Narration can remain a string per language, or use distinct spoken/displayed copy:

```json
"narration": {"zh": {"say": "这是玛哟伊，十八兆。", "text": "这是 Mayoi，18 MB。"}}
```

TTS, ASR, cache freshness and narration retime use `say`; subtitles use `text`.
Both are required for an object. Display-only edits do not regenerate audio.
When the two texts differ, subtitle times are estimated over the actual spoken
window; word timestamps are not exposed as measured display-word timing. Declare
explicit captions/cues if that distinction matters for choreography.

`captionStyle.split` is `sentence` (default), `shot` or `cue`. Sentence mode joins
service fragments until a sentence-ending 。！？.!?; commas and 、 do not split
sentences. Shot mode displays the shot's full display copy from its first cue to
its last. Cue mode keeps service segmentation. Existing explicit `captions`
retain their authored text/windows. Long sentences may need shot mode, shorter
copy or explicit captions after checking composition and reading time.

### Image sequences, clip holds and shot anchors

`videos.length` is **film time**, not source time: `length × rate` seconds of the
source are consumed from `from`. For a 4.80s source from zero at rate 1.16, the
maximum length is 4.80 / 1.16 = 4.138s, also limited by the film/attached shot.
Errors report the declared length, rate, consumed source, duration and maximum.

```json
"videos": {
  "ui": {"frames": "capture/type/%05d.png", "fps": 30, "shot": "typing", "offset": 0.2, "hold": "last"},
  "clip": {"file": "footage/demo.mp4", "shot": "demo", "offset": 0, "from": 0.27, "rate": 0.88}
},
"audio": [{"effect": "click", "shot": "typing", "delay": 0.4}]
```

A sequence uses one `%d` or zero-padded `%05d` pattern, source `fps` (>0, ≤240),
and optional `startNumber` (default 0). Supported images: PNG/JPEG/WebP. Frames
must be contiguous, same size, and inside the project (including symlink targets).
A sequence has no sound. It is copied losslessly at source frame rate: each needed
source frame once, without intermediate MP4 or JPEG conversion. `from` and `rate`
work in source seconds as for videos. Snapshots and handoff include source frames.
Budget: 21,600 source frames in a sequence; at most 7,200 built footage frames per
film. High-resolution images can still use substantial memory/storage.

For `videos`, `shot` + `offset` replaces `at`; offset is a non-negative delay
inside that shot. For `audio`, `shot` + `delay` replaces `start`; audio `offset`
continues to mean the source seek. Absolute fields cannot accompany anchors.
No anchor means existing absolute placement. Attached video defaults to the
remaining shot window or source duration, whichever is shorter.

`hold:"last"` retains the final decoded frame after playback until the containing
shot ends or another declared clip starts, whichever comes first. It also permits
`length` to exceed available source duration without slowing `rate`. The held
part is silent. `hold:"first"` holds the first frame before `at` back to the
containing shot's start, then plays normally; it does not extend the end. Without
hold, M.video returns null outside the declared playback window.

Retime accepts shot-anchored videos/audio and recomputes their placement when
validating the proposal. It still refuses absolute audio/video, external cues and continuous root narration.
For explicit captions, use `retime --keep-captions`: each cue must fit wholly inside
one original shot; it shifts with that shot and must still fit its new window.
Cross-shot or overflowing cues fail without writing a proposal. Explicit lengths must fit the new windows;
retime reports a conflict instead of silently truncating content. Code event times,
score hits and any unanchored choreography remain the author's responsibility.

### Scoped still checks and shot motion diagnostics

`still --shot id` probes only that shot plus 0.3s on each side; `still --at t`
probes ±0.5s around each selected time. Overlapping windows merge, and refinement
does not fill gaps between selections. Reading checks cut off by a selection edge
are omitted to avoid false short-duration warnings. The result names its scope
and sample count. Default still review and full render retain whole-film checking.

`motion.shots` in verification reports contains each shot's fast_ratio, fast_frames,
compared_frames, longest_still_s and diagnostic red/yellow/green light. It reuses
the existing 12fps analysis; transitions and pairs straddling a shot boundary do
not count as movement within that shot. Short shots may have no samples (`unknown`).
These lights locate weak motion; they do not add release gates calibrated on long
films. Range drafts return the same statistics in output.motion with times relative
to the exported range, plus original `from`/`to`, and save a preview report.


### Retiming choreography and speech pace

Set `pace: 1.25` in film.json for faster speech, regenerate voiceover, then retime.
Pace accepts 0.5–2, multiplies the configured speech rate through TTS (no pitch
shift), divides narration tails, and scales fixed-shot lengths. Existing audio
with old settings fails freshness checks. Imported recordings need deliberate editing.

Use `const lt = M.shotTime(t, "shot-id")` for events authored in shot-local seconds.
`retime --scale-timing` records each shot's original `authoredDuration`; a film
with `pace` does this automatically. Future retimes preserve that original value.
`M.shotTime` maps the new actual window to this authored duration, and `S.at` /
`S.end` scale their offsets in the opposite direction, keeping picture and music
hits together. Omit `authoredDuration` to keep actual local seconds. Film time `t`,
caption times, measured `M.at` word cues and media playback stay in real seconds.
Existing drawings using `t - shot.start` must opt into `M.shotTime`; arbitrary
JavaScript event constants cannot be inferred or rewritten safely.

### Text textures and colour highlights

Use `M.texture(c, ctx => { ... })` for labels used as grain, 3D surfaces or
background patterns. Its synchronous callback still draws normally but the
probe excludes those strings from collisions, clipping, reading and contrast.
Nested scopes and exceptions restore the previous state. Keep informative text
outside this scope. OffscreenCanvas followed by drawImage is another supported
way to build a text texture.

A substring repainted in another colour is recognized when font, baseline,
transform and measured horizontal prefix offset agree (within one output pixel).
Only the highlight pass is ignored for collision/reading identity; the full line
is still checked. Displaced or differently sized text can still collide. For
complex text alignment, draw prefix / highlight / suffix separately instead.

URLs written for display in draw.js strings or comments pass lint. Real network
calls, dynamic imports, remote image src and resource URLs still fail; use local
assets/files for loading. This check is lint, not a JavaScript sandbox.

PNG assets with C2PA `caBX` chunks decode natively. The decoder omits the manifest
only from its in-memory decode copy; source files, snapshots and colour metadata
remain intact. This does not verify a content credential or establish asset rights.

### Speeding up long recordings by their motion

A long screen recording rarely wants one speed: a flat 2× rushes the animations, a flat 1.5× runs long. `motion-use footage speed` cuts the recording into still and moving spans with ffmpeg `freezedetect` and speeds each span by its kind:

```bash
motion-use footage speed capture/demo.mov --out footage/demo-fast.mp4 \
  --still 3 --motion 2 --span 226-240:1.2 --min-segment 1.5 --mark domino=226
```

- `--still` / `--motion`: speed of still and moving spans (0.25–16; defaults 3 and 2).
- `--span from-to:speed`: a span that keeps its own speed, e.g. the part the viewer should watch calmly (repeatable, source seconds, no overlaps). Manual ranges are never merged away.
- `--min-segment`: auto spans shorter than this (default 1.5 s) join their longer neighbour, so the speed does not jump back and forth.
- `--noise` / `--freeze`: freezedetect noise level (default `-60dB`) and the shortest still span it reports (default 0.5 s).
- `--mark name=second`: names a source second for narration anchors (repeatable); `videos.<name>.marks` can add more.

Sound follows each span with an `atempo` chain (3× = 2 × 1.5), so pitch stays the same; a recording without sound gets a silent track. Each span is encoded on its own with a whole number of frames, then joined without re-encoding. The source recording is never changed. Beside the MP4, `demo-fast.speed.json` holds the segments and the "source second → output second" map; declare it with the footage:

```json
"videos": {"demo": {"file": "footage/demo-fast.mp4", "speedMap": "footage/demo-fast.speed.json", "shot": "walkthrough", "marks": {"settings": 412}}}
```

Validation refuses a map whose recorded byte size differs from the MP4 (run `footage speed` again after replacing either). Renders store the map in snapshots. A film can use up to 7,200 built footage frames in total (4 minutes at 30 fps). For longer results, lower the film fps or split the film into parts (`concat`).

### Narration anchored to footage moments

For one long recording narrated by many lines, root `narration` can be a list of lines instead of per-shot narration:

```json
"narration": [
  {"id": "l05", "text": {"zh": "先打开设置。"}, "at": {"footage": "demo", "mark": "settings"}},
  {"id": "l06", "text": {"zh": "多米诺这页一出来……"}, "at": {"footage": "demo", "t": 226}},
  {"id": "l07", "text": {"zh": "转场之前先说。"}, "at": {"footage": "demo", "mark": "domino", "offset": -2.5}, "gap": 0.2},
  {"id": "l08", "text": {"zh": "最后一句。"}, "at": 61.5}
]
```

- `at` is a film second, or a footage moment: `footage` names a `videos` clip, `t` is a second of the **original** recording (through `speedMap` when the clip has one) or `mark` names one, `offset` moves it earlier (negative) or later. The clip's `at`/`shot`/`offset`, `from` and `rate` are applied; a moment outside the played part of the clip is an error.
- Lines are spoken in list order. Each starts at max(anchor, previous line's end + `gap`) (`gap` default 0.4 s), per language, since each language's clip has its own length.
- `validate` reports every pushed line as a warning (how far, and `still --at <anchor>,<start>` to check the picture at both moments) and prints the schedule (`narration_schedule` in `--json`). A line that would run past the film's last spoken second (duration − 0.1 s) is an error; speech is never truncated.
- Line ids name the audio files (`voiceover/<lang>/<id>.mp3`) and `narrationReviews` keys; they must differ from shot ids. `retime` does not apply to line narration.

