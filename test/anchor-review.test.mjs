import assert from "node:assert/strict";
import { test } from "node:test";
import { anchorFrames } from "../src/footage-speed.mjs";
import { scriptDrift, lintFilmNarration } from "../src/narration-lint.mjs";

test("review samples both sides of anchors and stays inside the film", () => {
  assert.deepEqual(anchorFrames([1, 1, 0, 1.99, 0.55], 10, 2), [0, 0.1, 0.5, 0.6, 0.9, 1.1, 1.9]);
});
test("review compares line identifiers and points to the spoken copy", () => {
  const film = { languages: ["en"], narration: [{ id: "line", text: { en: "This is a test." }, at: 1 }] };
  const table = { shots: [{ id: "line", narration: "This is a test." }] };
  assert.deepEqual(scriptDrift(table, film, "en").findings, []);
  film.narration[0].text.en = "In today's fast-paced world, we transform your workflow.";
  assert.equal(scriptDrift(table, film, "en").findings[0].path, "$.narration[0].text");
  assert.ok(lintFilmNarration(film)[0].stats);
});

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { initFilm } from "../src/film.mjs";
import { retimeFilm } from "../src/retime.mjs";

test("retime preserves narration lines and their anchors in a new proposal", t => {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "motion-lines-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  initFilm({ template: "story", lang: "en", format: "landscape" }, dir);
  const file = path.join(dir, "film.json");
  const film = JSON.parse(fs.readFileSync(file));
  for (const shot of film.shots) delete shot.narration;
  film.narration = [{ id: "intro", text: { en: "First line." }, at: 0.5 }];
  fs.writeFileSync(file, JSON.stringify(film));
  const output = retimeFilm(file);
  assert.notEqual(output.film, file);
  assert.deepEqual(JSON.parse(fs.readFileSync(output.film)).narration, film.narration);
});
