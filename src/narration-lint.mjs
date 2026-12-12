// Narration lint: countable fingerprints of a script written by summarising a source document
// instead of a person talking. Every finding is a warning with its evidence; whether the line is
// wrong stays a judgement for the author (references/narration-writing.md).
//
// Calibrated on a shipped internal explainer that reviewers recognised as machine-written (kept
// private) and the synthetic pair test/fixtures/narration-ai.json / narration-human.json
// (the same fictional facts written as a summary and as a colleague speaking).

const GUIDE = "references/narration-writing.md";

/**
 * Where the film is heard (brief.setting). The opening rules differ: a feed clip has three seconds
 * and opens on the picture; a person presenting in a review meeting, a talk or a lesson opens by
 * saying what today is about and why, never with a hook and a self-answered question.
 * Absent setting keeps the feed rules (the historical default).
 */
export const SETTINGS = ["feed-short", "launch", "meeting-explainer", "tech-review", "course"];
export const DEFAULT_SETTING = "feed-short";
export const PICTURE_OPENING = new Set(["feed-short", "launch"]);
/** Settings where announcing structure (setup-question, outline-preview, signpost, count-frame) is high priority. */
export const HIGH_SETUP = new Set(["meeting-explainer", "tech-review", "course"]);
/** Settings organised as numbered chapters that follow the source document (#121). */
export const CHAPTERED = new Set(["tech-review"]);
export function settingOf(brief) {
  const s = brief?.setting;
  return SETTINGS.includes(s) ? s : DEFAULT_SETTING;
}
const ZH_NUM = "[零一二两三四五六七八九十百千万\\d]";
const RULES = {
  zh: {
    // "…，这叫有效停车" / "这就是所谓的…": describe, then reveal the term.
    define: /这叫|就叫(?=[^，。]{0,6}[。，])|叫做|这就是所谓|这就是我们说的/g,
    // A shot that ends by stating its own moral.
    conclusion: /^(所以|因此|这就是|这样一来|总之|说到底|总而言之|由此可见)/,
    // A shot that opens by defining the topic.
    definitionOpen: /^这(就)?是/,
    // Written register read aloud.
    written: /一律|前提是|细则|进行|予以|相应|此外|综上|首先|其次|即可|均可|(?<!必)须(?!要)|值得注意的是|不难发现|与此同时|在此基础上|具体而言/g,
    // Rule connectives that turn a line into a clause of a specification.
    rule: /每[^。！？]{1,20}(就|都|便)|只要[^。！？]{1,20}就|一旦|当且仅当/,
    // A parameter: digits, a decimal, or a numeral with a measuring unit ("两只" and "一次" are ordinary speech).
    quantity: new RegExp(`\\d|${ZH_NUM}+点${ZH_NUM}+|${ZH_NUM}+\\s*(秒|分钟|小时|级|倍|格|金币|波|天|星|%|％|百分)|百分之`),
    // Announcing the structure before the content: 「有两个条件」「多了一件事」「一共养三样」「第一样是…」.
    frame: /^.{0,10}?(有|一共|多了|分成?|就)\s*[一两二三四五六几](个|样|件|条|块|点|步|种)(事|东西|条件|部分|活)?[。：:，]|^.{0,10}?(一共|分成?)\s*[两二三四五六几](个|样|件|条|块|点|步|种)|^第[一二三四五六]\s*(样|个|点|条|步|块)/,
    // Colloquial-looking filler that locates nothing: 「这块」「记住…就行」「说白了」.
    filler: /这块|记住[^，。]{0,8}就行|说白了|简单来说|其实/g,
    // Second-order setups (#115): content announced before it is said.
    setupQuestion: /问得最多的(?:是|就是)|(?:同一个|一个|这个)问题[：:]|(?:那么?|于是)?问题来了|大家(?:最)?关心的(?:是|就是)/,
    answerOpen: /^(答案|原因|其实|很简单|因为|说穿了)/,
    outline: /(?:我|我们|咱们)(?:先|会先)[^。？！]{0,20}(?:讲|说|介绍|聊)[^。？！]{0,30}(?:再|然后|接着)|接下来(?:我们?)?(?:来)?(?:讲|说|聊|介绍)|(?:最后|下面)(?:来)?(?:总结|回顾)一下|分(?:成)?[两二三四五几](?:个)?部分(?:来)?(?:讲|说)|今天(?:主要)?(?:讲|说)[两二三四五几](?:件|个|块|点)/,
    signpost: /^这里有(?:个|一个|一处|一点)[^。，]{0,10}(?:要|需要|得)(?:注意|说|讲|堵|小心|提)|^(?:这里|这儿)?(?:有个|有一个)细节(?:要|需要)?注意|^[^。，]{1,12}是这样(?:走|做|算|跑|工作|处理)?的$|^(?:下面|接下来)(?:我们)?(?:来)?(?:看|说|讲)(?:一下)?[^。，]{0,8}$|^要注意的是$/,
    countFrame: /[两二三四五六七八九几]\s*(?:件事|块|处|个问题|个地方|个坑|个要点)(?=[：:。，]|要|需要|得|值得)/,
    ordinal: /第一[^。]{2,}第二/,
    speaker: { first: /我|咱们|咱|我们/g, you: /你(?!们)/g, role: /玩家|用户|观众/g },
    sentence: /[^。！？!?；;\n]+[。！？!?；;]?/g,
    unit: (s) => (s.match(/[⺀-鿿豈-﫿]|[A-Za-z0-9]+/g) ?? []).length,
    listSep: "、",
    headChars: 16,
    chapterOpen: /^第\s*[一二三四五六七八九十\d]+\s*(部分|节|章|块)/,
    chapterExample: (ch) => `「第${ch?.n ?? "N"}部分，${ch?.title ?? "节名"}。」`,
  },
  en: {
    define: /\b(this is called|that's called|which is called|known as|this is what we call)\b/gi,
    conclusion: /^(so|that's why|that is why|in short|in other words|ultimately|this means)\b/i,
    definitionOpen: /^(this is|here is|meet)\b/i,
    written: /\b(utili[sz]e|leverage|in order to|furthermore|moreover|additionally|subsequently|thereby|prior to|commence)\b/gi,
    rule: /\b(every time|whenever|each time|as soon as|if and only if)\b/i,
    quantity: /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|hundred)\b\s+(seconds?|minutes?|levels?|times?|percent)/i,
    frame: /^(there are|we have|here are)\s+(two|three|four|five|several)\b|^(first|second|third|number (one|two|three))\b/i,
    filler: /\b(basically|simply put|at the end of the day|just remember)\b/gi,
    setupQuestion: /\b(the question (everyone|people) (asks?|keeps? asking)|here's the (question|thing)|so the question is|which raises the question)\b/i,
    answerOpen: /^(the answer|the reason|because|simple)\b/i,
    outline: /\b(first,? I'll (cover|explain|talk|walk)|I'll start (with|by)[^.]{0,40}then|next,? (we'll|I'll|let's) (cover|talk about|look at)|to sum up|let me (sum|wrap) (it )?up|in (two|three|four) parts)\b/i,
    signpost: /^(here's (a|one) (detail|thing|catch)( to| you need to| worth)? ?(note|watch|know|keep in mind)?|there's (a|one) (detail|catch|thing) (to watch|to note|you need to know)|here's how [^.,]{1,30} works|let's look at [^.,]{1,20})$/i,
    countFrame: /\b(two|three|four|five|a few) (things|parts|places|points|pitfalls)\b(?=\s*(to|you|worth|:|\.))/i,
    ordinal: /\bfirst,[^.]{2,}\bsecond\b/i,
    speaker: { first: /\b(I|we|let's|us)\b/gi, you: /\byou\b/gi, role: /\b(players?|users?|viewers?)\b/gi },
    sentence: /[^.!?;\n]+[.!?;]?/g,
    unit: (s) => (s.match(/[A-Za-z0-9']+/g) ?? []).length,
    listSep: ",",
    headChars: 60,
    chapterOpen: /^(part|section|chapter)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i,
    chapterExample: (ch) => `"Part ${ch?.n ?? "N"}, ${ch?.title ?? "title"}."`,
  },
};

/** Plain spoken text of one shot's narration in `lang`; null when the shot has none. */
export function narrationText(shot, lang) {
  let v = shot?.narration;
  if (v === undefined || v === null) return null;
  if (typeof v === "object" && !("say" in v) && !("text" in v)) v = v[lang];
  if (v && typeof v === "object") v = v.say ?? v.text;
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

const sentencesOf = (text, R) => (text.match(R.sentence) ?? []).map((s) => s.trim()).filter((s) => R.unit(s) > 0);
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * lintNarration(shots, lang) → {lang, findings:[{rule, shot, path, text, message}], stats}
 * `shots` are film.json shots (id + narration). Only languages with a rule table are linted.
 */
export function lintNarration(shots, lang, { pathOf = (i) => `$.shots[${i}].narration`, setting = DEFAULT_SETTING } = {}) {
  const base = String(lang ?? "").toLowerCase().split("-")[0];
  const R = RULES[base];
  if (!R) return { lang, findings: [], stats: null, skipped: `no narration rules for ${lang}` };
  const lines = (Array.isArray(shots) ? shots : []).map((s, i) => ({ i, id: s?.id ?? String(i), text: narrationText(s, lang) })).filter((x) => x.text);
  const findings = [];
  const add = (rule, x, text, message) => findings.push({ rule, shot: x?.id ?? null, path: x ? pathOf(x.i) : "$.shots", text, message: `${message} (${GUIDE})` });
  if (!lines.length) return { lang, findings, stats: null };

  // 1. The opening line. Feed and launch films: speakable while pointing at the picture, not a
  //    clause of the rules. Meetings and lessons: say what today is about; no hook, at most one
  //    self-answered question in the whole script.
  const first = lines[0], head = sentencesOf(first.text, R)[0] ?? first.text;
  const headSpan = [...head].slice(0, R.headChars).join("");
  const pictureOpening = PICTURE_OPENING.has(setting);
  if (!pictureOpening) {
    const q = /[？?]/;
    if (q.test(first.text))
      add("opening-hook", first, first.text, `a ${setting} opening asks a question; a person presenting says what today is about, then says the approach itself`);
    const asks = lines.flatMap((x) => sentencesOf(x.text, R).filter((s) => q.test(s)).map((s) => ({ x, s })));
    if (asks.length >= 2)
      for (const { x, s } of asks) add("rhetorical-question", x, s, `${asks.length} questions in a ${setting} script; a presenter answers at most one of their own questions, say the rest plainly`);
  }
  // Chaptered talks (tech-review): the chapter number is the structure. Each chapter opens by
  // naming it (「第二部分，整体架构。」) and then says the content; no other spoken scaffolding.
  if (CHAPTERED.has(setting) && R.chapterOpen) {
    const byId = new Map((Array.isArray(shots) ? shots : []).map((s) => [s?.id, s]));
    for (const x of lines) {
      const s = byId.get(x.id);
      if (s?.chapterStart && !R.chapterOpen.test(x.text.trim()))
        add("chapter-open", x, sentencesOf(x.text, R)[0] ?? x.text, `chapter ${s.chapter?.n ?? "?"} starts here; open with the chapter itself (${R.chapterExample(s.chapter)}), then say the content`);
    }
  }
  if (pictureOpening && R.quantity.test(headSpan))
    add("opening-quantity", first, head, "the first line carries a number or unit before the viewer knows what they are looking at; open on the thing in the picture and give the number later or on screen");
  if (pictureOpening && R.rule.test(head))
    add("opening-rule", first, head, "the first line is a rule (every…/whenever…); open on one concrete thing happening in the picture, then let the rule follow");

  // 2. Describe-then-name tags across the script.
  const defs = lines.flatMap((x) => [...x.text.matchAll(R.define)].map((m) => ({ x, m: m[0] })));
  if (defs.length >= 2)
    for (const { x, m } of defs) add("name-reveal", x, m, `"${m}" appears ${defs.length} times; describe-then-name is a lesson template. Use the term the team already uses, or name it once without the reveal`);

  // 3. Shots that end on their own moral.
  const tails = lines.map((x) => ({ x, last: sentencesOf(x.text, R).at(-1) ?? "" })).filter(({ last }) => R.conclusion.test(last));
  if (tails.length >= 2)
    for (const { x, last } of tails) add("moral-tail", x, last, `${tails.length} shots end on a summary sentence; stop when the information stops and let the picture land it`);

  // 4. Shots that open by defining their topic.
  const opens = lines.filter((x) => R.definitionOpen.test(sentencesOf(x.text, R)[0] ?? ""));
  if (opens.length >= 2 || (opens[0] && opens[0] === first))
    for (const x of opens) add("definition-open", x, sentencesOf(x.text, R)[0], "the shot opens by defining its topic (\"this is…\"); start with what happens");

  // 5. Spoken lists: a habit when it repeats (four or more lists of three short items) or one list
  //    runs to five items; a single "A, B and C" in a promo is ordinary speech.
  const lists = [];
  for (const x of lines) {
    for (const clause of x.text.split(/[，。！？!?；;：:\n]/)) {
      // The first item may carry the lead-in ("…负责拍照、展示余额和兑换"); the rest are short.
      let items;
      if (base === "zh") items = clause.split(R.listSep).flatMap((it, k, all) => (k === all.length - 1 ? it.split(/和|与|及/) : [it]));
      else items = /,\s*(?:and|or)\s+\S/i.test(clause) ? clause.split(/,\s*(?:and\s+|or\s+)?/) : [clause];
      const max = base === "zh" ? 6 : 3;
      if (items.length >= 3 && items.slice(1).every((it) => R.unit(it) > 0 && R.unit(it) <= max)) lists.push({ x, clause: clause.trim(), n: items.length });
    }
  }
  for (const l of lists)
    if (lists.length >= 4 || l.n >= 5) add("spoken-list", l.x, l.clause, `${l.n} parallel items read aloud${lists.length >= 4 ? ` (${lists.length} lists in this script)` : ""}; keep two in speech and put the full list on screen`);
  for (const x of lines) {
    const semis = (x.text.match(/[；;]/g) ?? []).length;
    if (semis >= 2) add("semicolon-chain", x, x.text, `${semis} semicolons in one narration line: a written list structure; split into sentences with different shapes or move the list on screen`);
  }

  // 6a. Second-order fingerprints: what an over-corrected script does to sound spoken.
  const frames = lines.filter((x) => R.frame.test(sentencesOf(x.text, R)[0] ?? ""));
  if (frames.length >= 2)
    for (const x of frames) add("frame-open", x, sentencesOf(x.text, R)[0], `${frames.length} shots open by announcing a count or a numbered item; say the first thing instead of the outline`);
  const fillers = lines.flatMap((x) => [...x.text.matchAll(R.filler)].map((m) => ({ x, m: m[0] })));
  if (fillers.length >= 2)
    for (const { x, m } of fillers) add("filler", x, m, `"${m}" sounds spoken but points at nothing (${fillers.length} in this script); name the thing or drop it`);
  const pairs = [];
  for (const x of lines) {
    const clauses = x.text.split(/[，；;,。！？.!?：:]/).map((c) => c.trim()).filter(Boolean);
    for (let k = 1; k < clauses.length; k++) {
      const a = clauses[k - 1], b = clauses[k], ua = R.unit(a), ub = R.unit(b);
      const head = base === "zh" ? [...a].slice(0, 2).join("") === [...b].slice(0, 2).join("") : a.split(/\s+/)[0].toLowerCase() === b.split(/\s+/)[0].toLowerCase();
      if (head && ua <= (base === "zh" ? 10 : 7) && Math.abs(ua - ub) <= 1) pairs.push({ x, text: `${a}，${b}` });
    }
  }
  if (pairs.length >= 2)
    for (const p of pairs) add("symmetric-pair", p.x, p.text, `${pairs.length} matched clause pairs; symmetry reads as copywriting. Say the rule once in one plain clause`);

  // 6c. Announcing instead of saying (#115): set up a question to answer it, preview the outline,
  //     signpost "here is something", count the items. Each one costs a line that carries nothing.
  //     High priority where a person presents (meeting-explainer, course): that is where a script
  //     slides into them after the short-video hook is removed.
  const high = HIGH_SETUP.has(setting);
  const addSetup = (rule, x, text, message) => {
    add(rule, x, text, message);
    findings.at(-1).priority = high ? "high" : "warn";
  };
  for (const x of lines) {
    const ss = sentencesOf(x.text, R);
    ss.forEach((s, k) => {
      const plain = s.replace(/[。！？!?；;.:：]+$/, "").trim();
      if (R.setupQuestion.test(s) || (/[？?]$/.test(s) && R.answerOpen.test(ss[k + 1] ?? "")))
        addSetup("setup-question", x, s, "the line poses a question so the next one can answer it; state the answer first: say how it works, not what people ask");
      if (R.outline.test(s)) addSetup("outline-preview", x, s, "the line previews the outline (first…then…, next…, to sum up); drop it and start with the first point itself");
      if (R.signpost.test(plain) && R.unit(plain) <= (base === "zh" ? 16 : 12))
        addSetup("signpost", x, s, "the sentence only announces that something follows and carries no information; delete it and say the detail directly");
      if (R.countFrame.test(s)) addSetup("count-frame", x, s, "the line counts items before giving them (N things / two places); drop the count and say the first item");
    });
    if (R.ordinal.test(x.text)) addSetup("count-frame", x, x.text.match(R.ordinal)[0], "first…second… numbers spoken points; say them as connected sentences, or put the numbered list on screen");
  }

  // 6b. Who "you" is: the same person named two ways reads as a script stitched from sources.
  const count = (re) => lines.reduce((n, x) => n + (x.text.match(re) ?? []).length, 0);
  const yous = count(R.speaker.you), roles = count(R.speaker.role);
  if (yous >= 2 && roles >= 2)
    add("audience-drift", null, `"you" ×${yous}, a named role ×${roles}`, "the same person is addressed as \"you\" and by a role name; pick one name for the player or user, and keep \"we\" for the team");

  // 6. Written register.
  for (const x of lines) for (const m of x.text.matchAll(R.written)) add("written-register", x, m[0], `"${m[0]}" is written register; say it the way you would across a table`);

  // 7. Uniform rhythm across the script.
  const lens = lines.flatMap((x) => sentencesOf(x.text, R)).map(R.unit);
  const mu = lens.length ? mean(lens) : 0;
  const cv = lens.length > 1 && mu ? Math.sqrt(mean(lens.map((l) => (l - mu) ** 2))) / mu : null;
  const short = lens.filter((l) => l <= (base === "zh" ? 6 : 4)).length;
  const firstPerson = lines.reduce((n, x) => n + (x.text.match(R.speaker.first) ?? []).length, 0);
  return {
    lang,
    findings,
    stats: { shots: lines.length, sentences: lens.length, meanUnits: +mu.toFixed(1), rhythmCv: cv === null ? null : +cv.toFixed(2), shortSentences: short, firstPerson },
  };
}

/**
 * The spoken-copy table of a SCRIPT.md: the column whose header names spoken copy
 * (Spoken / Narration / 口播 / 旁白) and, when the header says so (「口播（zh）」), its language.
 * Returns {shots, lang} or null when no such table exists.
 */
export function scriptTable(markdown) {
  const rows = String(markdown).split("\n").filter((l) => /^\s*\|.*\|\s*$/.test(l));
  const cells = (l) => l.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((x) => x.trim().replace(/\\\|/g, "|"));
  for (let i = 0; i + 1 < rows.length; i++) {
    const head = cells(rows[i]);
    const col = head.findIndex((h) => /spoken|narration|口播|旁白/i.test(h));
    if (col < 0 || !/^[\s|:-]+$/.test(rows[i + 1])) continue;
    const shots = [];
    for (const l of rows.slice(i + 2)) {
      if (/^[\s|:-]+$/.test(l)) break;
      const c = cells(l);
      if (c.length !== head.length) break;
      if (c[col] && !/^todo$/i.test(c[col])) shots.push({ id: c[0] || String(shots.length), narration: c[col].replace(/<br\s*\/?>/gi, " ") });
    }
    const lang = head[col].match(/[（(]\s*([a-z]{2}(?:-[a-z0-9]+)?)\s*[)）]/i)?.[1] ?? null;
    if (shots.length) return { shots, lang };
  }
  return null;
}

/**
 * Spoken copy from a SCRIPT.md shot table (see scriptTable). The script is written before
 * film.json, so a script review lints this. Returns null when no such table exists.
 */
export function scriptTableShots(markdown) {
  return scriptTable(markdown)?.shots ?? null;
}

const sameWords = (a, b) => {
  const norm = (s) => String(s ?? "").replace(/\s+/g, "");
  return norm(a) === norm(b);
};

/**
 * script-drift: the SCRIPT.md table and film.json disagree about what is said. The voiceover
 * reads film.json, so a reviewed script that never reached film.json is not what ships.
 * Compared shot by shot (id) in the table's language. Returns a lint result with source "drift".
 */
export function scriptDrift(table, film, lang) {
  if (Array.isArray(film?.narration)) {
    const shots = film.narration.map(line => ({ id: line?.id, narration: line?.text }));
    const result = scriptDrift(table, { shots }, lang);
    for (const f of result.findings) {
      f.path = f.path.replace("$.shots", "$.narration").replace("].narration", "].text");
      f.message = f.message.replace(/\bshot\b/g, "line");
    }
    return result;
  }
  const findings = [];
  const add = (shot, path, text, message) => findings.push({ rule: "script-drift", shot, path, text, message: `${message} (${GUIDE})` });
  const shots = Array.isArray(film?.shots) ? film.shots : [];
  const byId = new Map(shots.map((s, i) => [String(s?.id ?? i), { i, text: narrationText(s, lang) }]));
  const inTable = new Set();
  for (const row of table.shots) {
    const id = String(row.id);
    inTable.add(id);
    const f = byId.get(id);
    if (!f) add(id, "$.shots", row.narration, `SCRIPT.md speaks shot "${id}" but film.json has no shot with that id; the voiceover will not say it`);
    else if (!f.text) add(id, `$.shots[${f.i}].narration`, row.narration, `SCRIPT.md speaks shot "${id}" but film.json has no ${lang} narration for it; the voiceover will not say it`);
    else if (!sameWords(f.text, row.narration))
      add(id, `$.shots[${f.i}].narration`, f.text, `film.json narration differs from SCRIPT.md, and the voiceover reads film.json. SCRIPT.md says: "${[...row.narration].slice(0, 60).join("")}"`);
  }
  for (const [id, f] of byId)
    if (f.text && !inTable.has(id)) add(id, `$.shots[${f.i}].narration`, f.text, `film.json narrates shot "${id}" but the SCRIPT.md table has no spoken copy for it; the reviewed script and the read script differ`);
  return { lang, source: "drift", findings, stats: null };
}

/**
 * Lint what will be said: the SCRIPT.md table (when it has spoken copy) and film.json, which the
 * voiceover reads. When both exist they are compared shot by shot (script-drift); film.json is
 * linted again in the table's language only when it says something different.
 * Each result carries `source`: "SCRIPT.md", "film.json" or "drift".
 */
export function lintScriptAndFilm({ script = null, film = null, lang } = {}) {
  const table = script == null ? null : scriptTable(script);
  const setting = settingOf(film?.brief);
  const filmResults = (only) => lintFilmNarration(film).filter((r) => !only || only(r.lang)).map((r) => ({ ...r, source: "film.json" }));
  if (!table) return film ? filmResults() : [];
  const langs = Array.isArray(film?.languages) && film.languages.length ? film.languages : null;
  const tableLang = table.lang ?? lang ?? langs?.[0] ?? "zh";
  const results = [{ ...lintNarration(table.shots, tableLang, { pathOf: (i) => `SCRIPT.md row ${i + 1}`, setting }), source: "SCRIPT.md" }];
  if (!film) return results;
  // A spoken column with no language tag in a multi-language film may hold every language in one cell.
  if (!table.lang && langs && langs.length > 1) {
    results.push({ lang: tableLang, source: "drift", findings: [], stats: null, skipped: "the SCRIPT.md spoken column names no language (write e.g. 口播（zh）) so it cannot be compared with film.json" });
    return [...results, ...filmResults()];
  }
  const drift = scriptDrift(table, film, tableLang);
  const base = (l) => String(l).toLowerCase().split("-")[0];
  return [...results, ...filmResults((l) => base(l) !== base(tableLang) || drift.findings.length > 0), drift];
}

/** Lint every narrated language of a film.json object. */
export function lintFilmNarration(film) {
  const langs = Array.isArray(film?.languages) && film.languages.length ? film.languages : ["en"];
  if (Array.isArray(film?.narration)) {
    const lines = film.narration.map(line => ({ id: line?.id, narration: line?.text }));
    return langs.map(lang => lintNarration(lines, lang, {
      setting: settingOf(film.brief), pathOf: i => `$.narration[${i}].text`,
    }));
  }
  return langs.map((lang) => lintNarration(film?.shots, lang, { setting: settingOf(film?.brief) }));
}
