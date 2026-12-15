---
name: motion-use
description: Direct and render local videos with an AI coding agent — launch films, motion graphics, data stories, explainers, product walkthroughs, kinetic type, graphics over footage; Chinese/English, landscape/portrait. Writes short exact-time drawing code with a kit of helpers (camera, charts, counters, callouts, captions, handwriting, footage, particles and glow), renders MP4s or transparent effect assets (PNG sequence, sprite sheet, WebM/MOV with alpha) for games and apps. Also has scene templates for quick factual explainers. Use for 宣传片、推广视频、讲解视频、产品视频、数据动画, launch videos, branded motion and social clips. Does not generate photorealistic footage from text or transcribe raw footage.
---

# motion-use

You write a function that draws one frame at time `t`; motion-use renders it frame-exact, locally, to an MP4 or a transparent asset. Everything else (narration, subtitles, music, mixing, several formats, checks, release masters) is optional: use what the task needs.

```bash
motion-use --version || curl -fsSL https://raw.githubusercontent.com/leeguooooo/motion-use/main/install.sh | sh
```

## The loop

```bash
motion-use init <name>                    # film.json + composition/draw.js under ~/motion-use/<name>/
motion-use init <name> --template fx      # transparent effect asset (no background, 1.5 s, vertical)
motion-use init <name> --template story   # narrated, scored film with script, sources and review files
motion-use validate <dir>                                   # plan warnings, glyphs, narration fit
motion-use still <dir> --allow-code --shot <id>             # three frames of one shot
motion-use still <dir> --allow-code --beats 4               # one frame per bar; warns if drawing keeps state
motion-use still <dir> --allow-code --onion 4.4-5.2         # a move's frames in one PNG: even ghosts = linear, bunched = eased
motion-use preview <dir> --lang en --format vertical       # browser review of picture, pacing and narration; no MP4
motion-use render <dir> --allow-code --from 2 --to 5   # silent draft of a range
motion-use render <dir> --allow-code                   # MP4 in <dir>/out/
motion-use render <dir> --allow-code --alpha --scale fit   # effect asset in <dir>/out/alpha/<id>/ (one sprite sheet)
```

`film.json` needs only `version: 1`, `kind: "film"`, `name`, `duration` and `composition`. Defaults: `fps` 30, `languages` ["zh"], `formats` ["landscape"] (or `vertical`, `square`, or any canvas such as `"1600x2000"`), one shot over the whole film, no sound. Add fields when you want what they do.

`composition/draw.js` defines `window.drawFrame = (c, t, film, view, M) => { … }`: draw the whole frame from `t` alone (no state carried between frames). `view` is `{width, height, vertical, safe}`; `M` is the kit.

Look at what you made: open the PNGs from `still`, or the contact sheet; watch a draft for timing. `--allow-code` runs the project's code; use it for projects you wrote or trust.

## Pick what you need

| Want | Read |
| --- | --- |
| Drawing helpers: easing, springs, camera, charts, counters, callouts, kinetic text, handwriting, footage, particles, glow, smoke | [kit.md](references/kit.md) |
| film.json fields, renderers, footage, fonts, maps, diagrams, external engines, variants, long films | [film.md](references/film.md) |
| Transparent effect assets (games, apps): sprite sheets, WebM/MOV with alpha, anchor | [film.md → Transparent effect assets](references/film.md#transparent-effect-assets-render---alpha) |
| Narration (TTS), subtitles, word timing, retiming shots to speech | [voice-casting.md](references/voice-casting.md), [film.md → Narration](references/film.md#narration) |
| Music: authored score or licensed track, ducking, beats | [music.md](references/music.md) |
| Writing narration that doesn't sound generated | [narration-writing.md](references/narration-writing.md) |
| Directing: shot design, camera moves, failure modes | [directing.md](references/directing.md) |
| Scripts, reviews, release masters, platform delivery, courses: the full long-form workflow | [workflow.md](references/workflow.md), [production.md](references/production.md) |
| Footage, photos, music sources and licences | [asset-sourcing.md](references/asset-sourcing.md) |
| Reference videos, songs, web pages: `breakdown`, `beats`, `capture`, `reference` | [film.md](references/film.md), `motion-use --help` |
| Quick explainer from scene templates (brief.json) | [brief.md](references/brief.md) |

## Checks are reports

`render` writes `out/review/<id>/report.json`: decode, size, fps, loudness, narration present in the mix, motion lights (slideshow pacing, empty frames), text off the frame or over other text, reading time, contrast. They are information for you, not gates. Add `--gate` to make red lights, flagged narration and text problems fail the render; `--release` makes platform masters (x264 veryslow) and a manifest, and with `--gate` also enforces the narration and music checks.

## Rules

- Say what is real. An invented UI, cursor walkthrough or illustration must not pass as a real recording; say it is an illustration. Verify product claims against the source.
- Preserve user files; motion-use never overwrites outputs it did not write. One job per output folder.
- Rendering is local; generating narration uses the voice service. edge-tts voices are previews, not for public videos; never switch the user's chosen voice or fall back silently.
- Imported footage, music and fonts need a licence the user can use; record where they came from.
- Do not publish unless asked. Report what was measured, what you looked at and what you did not watch or hear.
