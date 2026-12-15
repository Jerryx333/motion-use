import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { initFilm, checkFilm, validateFilm } from "../src/film.mjs";

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "mu-optional-"));

test("a film needs only name, duration and a composition; the rest has defaults", () => {
  const dir = temp();
  fs.mkdirSync(path.join(dir, "composition"));
  fs.writeFileSync(path.join(dir, "composition", "draw.js"), "window.drawFrame = () => {};\n");
  const r = validateFilm({ version: 1, kind: "film", name: "bare", duration: 3, composition: "composition/draw.js" }, dir);
  assert.deepEqual(r.errors, []);
  assert.equal(r.film.fps, 30);
  assert.deepEqual(r.film.languages, ["zh"]);
  assert.deepEqual(r.film.formats, ["landscape"]);
  assert.deepEqual(r.film.shots, [{ id: "main", start: 0, end: 3 }]);
  assert.equal(r.film.narrationConfig, null, "no narration: a silent film");
  assert.ok(!r.warnings.some((w) => w.path === "$.look"));
});

test("shots without purpose or action validate", () => {
  const dir = temp();
  fs.mkdirSync(path.join(dir, "composition"));
  fs.writeFileSync(path.join(dir, "composition", "draw.js"), "window.drawFrame = () => {};\n");
  const r = validateFilm({ version: 1, kind: "film", name: "two", duration: 4, composition: "composition/draw.js", shots: [{ id: "a", start: 0, end: 2 }, { id: "b", start: 2, end: 4 }] }, dir);
  assert.deepEqual(r.errors, []);
});

test("init writes a minimal film by default, an effect with --template fx and the full scaffold with story", () => {
  const mini = temp();
  const a = initFilm({}, mini);
  assert.equal(a.template, "minimal");
  assert.deepEqual(fs.readdirSync(mini).sort(), ["composition", "film.json"]);
  assert.equal(checkFilm(mini).ok, true);
  const fx = temp();
  const b = initFilm({ template: "fx" }, fx);
  const film = JSON.parse(fs.readFileSync(b.film, "utf8"));
  assert.deepEqual(film.formats, ["vertical"]);
  assert.match(fs.readFileSync(b.composition, "utf8"), /never a background/);
  assert.equal(checkFilm(fx).ok, true);
  const story = temp();
  initFilm({ template: "story" }, story);
  for (const f of ["DIRECTOR.md", "SCRIPT.md", "SOURCES.md"]) assert.ok(fs.existsSync(path.join(story, f)), f);
  assert.throws(() => initFilm({ template: "nope" }, temp()), /--template/);
});
