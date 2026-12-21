// The test of how the app marks the owner's Exercises and Dialogues answers
// (2026-11-26): the first test of the evaluation harness for Spanish, and
// since 2026-12-01 for French too (the owner: "same evaluation frameworks").
// French answers are kept in tables of their own (exercise_answers and
// exercise_disputes, migration_036), Spanish ones in es_ tables; each case
// says which language it is (`course`), and is marked with that language's
// answer key and Claude instructions.
//
// The flashcard test (api/_lib/answerChecks.js) puts each disputed card answer
// to Claude again and compares with what the owner did. This does the same for
// the Exercises, Dialogues and class sentences, and re-marks each
// answer the whole way the app marks one: the answer key first
// (src/lib/exerciseMarking.js for Spanish, src/lib/frenchMarking.js for
// French: free and the same every time), then Claude with the app's own
// instructions (MARK_SYSTEM or FR_MARK_SYSTEM in api/_lib/exercises.js) for an
// answer the key can't settle, three times over, since Claude can answer
// differently each time.
//
// What the owner counted, and where it comes from:
//
//   exercises  an Exercises answer he pressed "My answer should be accepted" on
//   dialogues  the same on a Dialogues sentence (es_exercise_disputes,
//              migration_027; exercise_disputes for French, migration_036).
//              Accepted, by Claude or by his Accept anyway:
//              he counts it right. Refused, and he moved on without Accept
//              anyway: he counts it wrong, as the flashcard test reads a
//              refusal he left.
//   class      a sentence from his class with Laura where he chose Count as
//              Right or Count as Wrong on the Daily Review: kept in
//              es_exercise_answers (exercise_answers for French) with
//              marked_by 'class' and "the owner's call" in its note
//              (scripts/class-check.mjs save).
//   cards      a flashcard answer he pressed "My answer should be accepted" on,
//              in either language (es_answer_reviews and answer_reviews,
//              since 2026-12-21): his call read as the flashcard test reads
//              it, and re-marked as a card is marked (src/lib/cardMarking.js,
//              then api/_lib/cardMark.js's instructions).
//
// Only the owner's own answers count. Answers he accepted are left out of the
// re-marking's answer key, so an answer is judged by the marking itself, not
// by his having accepted it.
//
// A case agrees when the app marks Right or Almost what he counted right, and
// Wrong what he counted wrong: Almost counts as right everywhere, and an
// accepted answer with only a typo stays Almost (owner, 2026-12-21; before,
// Almost agreed with wrong). So a refused press on an Almost is no call: it
// went on counting as right. Each run counts apart, for each language and for
// each of the four: answers he counted right that the app marks Wrong, or
// Almost, and answers he counted wrong that the app marks Right or Almost. The red dot follows the flashcard
// test's rule (api/_lib/evalRuns.js): only a case that passed before a change
// to the marking and fails after it.
//
// It runs on the server's own schedule (api/cahier-daily.js), kept in
// eval_runs with kind 'marks' (migration_037).

import { createHash } from "node:crypto";
import { findItem, kindOf, plain, bare, answersOf, makeMarking, SPANISH_RULES } from "../../src/lib/exerciseMarking.js";
import { FRENCH_RULES } from "../../src/lib/frenchMarking.js";
import { DIALOGUE_PREFIX } from "../../src/lib/dialogueRounds.js";
import { MARK_MODEL, MARK_VERSION, FR_MARK_VERSION, markPrompt, askMark, readMark, courseOf } from "./exercises.js";
import { markCard, cardOptions } from "../../src/lib/cardMarking.js";
import { isDrill } from "../../src/lib/answerMatch.js";
import { drillAlternates } from "../../src/lib/cardInstruction.js";
import { withSameWords } from "../../src/lib/spanishSameWords.js";
import { cases as reviewCases } from "./answerChecks.js";
import { keyCard, cardMarkSystem, cardMarkPrompt, cardMarkVersion } from "./cardMark.js";
import { missingTable } from "../../src/lib/dealLog.js";
import { pooled, outcome, tally } from "./evalRuns.js";

export const MARKS_KIND = "marks";
export const ASKS_PER_CASE = 3;
export const MAX_CASES = 120;
const AT_ONCE = 8;
export const SOURCES = ["exercises", "dialogues", "class", "cards"];
export const COURSES = ["es", "fr"];

// Seven characters that change when Claude's instructions or model change, in
// either language (MARK_VERSION, FR_MARK_VERSION), or when an answer key's
// rules do, since both mark. The four functions the marking function calls
// from outside itself count too (MARKS_HELPERS, 2026-12-03): plain() and
// bare() decide what two answers are compared as, kindOf() and answersOf()
// which answers a sentence has, so an edit to one of them changes marks and
// has to start a new run like any other change to the marking.
const ruleText = (k, v) => (v instanceof RegExp || typeof v === "function" ? String(v) : v instanceof Map ? [...v] : v);
export const MARKS_HELPERS = [plain, bare, kindOf, answersOf];
export const marksVersion = (helpers = MARKS_HELPERS) => createHash("sha1")
  .update(MARK_VERSION)
  .update(FR_MARK_VERSION)
  .update(makeMarking.toString())
  .update(helpers.map(String).join("\n"))
  .update(JSON.stringify(SPANISH_RULES, ruleText))
  .update(JSON.stringify(FRENCH_RULES, ruleText))
  .update(markCard.toString())
  .update(["es:es", "en:es", "fr:fr", "en:fr"].map((k) => cardMarkVersion(...k.split(":"))).join())
  .digest("hex")
  .slice(0, 7);
export const MARKS_VERSION = marksVersion();

const WAITING = "Waiting for the database update (migration_037).";
const courseOfCase = (course) => (course === "fr" ? "fr" : "es");

export const sourceOfKey = (key) => (String(key).startsWith(DIALOGUE_PREFIX) ? "dialogues" : "exercises");

// The item an answer was to, in its language's exercises or dialogues.
export function lookup(key, course = "es") {
  const C = courseOf(courseOfCase(course));
  return findItem(String(key).startsWith(DIALOGUE_PREFIX) ? C.dialogues : C.exercises, key);
}

// What he said in class, as the key reads it (the same reading as
// scripts/class-check.mjs): for a sentence with blanks, the words in each
// blank found by lining what he said up with the sentence around them; null
// when they don't line up, or for a true-or-false item.
export function typedFromSpoken(item, said) {
  if (kindOf(item) !== "gaps") return kindOf(item) === "truth" ? null : said;
  const GAP = "zzgapzz";
  const prompt = plain(String(item.prompt).replace(/\s*\([^)]*\)\s*$/, "").replace(/___/g, ` ${GAP} `));
  const esc = prompt.split(" ").map((w) => (w === GAP ? "(.+?)" : w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join(" ");
  const m = new RegExp(`(?:^| )${esc}(?: |$)`).exec(plain(said)) || new RegExp(`^${esc.replace(/^.*?\(\.\+\?\)/, "(.+?)")}`).exec(plain(said));
  if (!m) return null;
  const fills = m.slice(1).map((s) => s.trim());
  return fills.length === item.gaps.length ? fills : null;
}

// A key answer ending "(tú)", "(usted)" or "(ustedes)" is compared without the
// label for a spoken sentence: in class he says the sentence, not the label.
const noLabel = (a) => String(a).replace(/\s*\((?:informal|formal|tú|usted|ustedes|plural)(?:,\s*(?:tú|usted|ustedes))?\)\s*$/i, "");
const unlabelled = (item) => (kindOf(item) === "gaps" || kindOf(item) === "truth" ? item
  : { ...item, answer: noLabel(item.answer ?? ""), ...(item.also ? { also: item.also.map(noLabel) } : {}) });

// The answer the way the app marks it, in its own language: { by: "key",
// verdict } when the answer key settles it, else { by: "claude", prompt,
// system } to put to Claude with that language's instructions.
export function remark({ key, typed, spoken, course = "es" }) {
  const C = courseOf(courseOfCase(course));
  const found = lookup(key, C.id);
  if (!found) return null;
  const { lesson, exercise, item } = found;
  const { markByKey, typedText, typedFromLine } = C.marking;
  const shaped = spoken ? typedFromSpoken(item, typed) : typedFromLine(item, typed);
  const byKey = shaped === null ? null : markByKey(spoken ? unlabelled(item) : item, shaped);
  if (byKey) return { by: "key", verdict: byKey.verdict };
  const line = shaped === null ? String(typed ?? "") : typedText(item, shaped);
  return { by: "claude", prompt: markPrompt({ lesson, exercise, item, typed: line, course: C.id }), system: C.markSystem };
}

// A flashcard answer the way the app marks it, answers accepted before left out.
// `r` is the row kept when he pressed the button: both sides of the card and
// what was typed.
export function remarkCard(r, course = "es") {
  const card = { f: r.front, b: r.back, shownDir: r.direction === "en" ? "en" : "fr", cat: /^(el|la|los|las|un|una|unos|unas)\s/i.test(r.front) ? "vocab" : "expr" };
  const { lang, options } = cardOptions(card, { course });
  const correct = String(r.expected || (card.shownDir === "fr" ? card.b : card.f));
  const alts = isDrill(card, card.shownDir) ? drillAlternates(card.f, card.b) : [];
  if (lang === "es") alts.push(...withSameWords([correct, ...alts]));
  const keyed = keyCard({ typed: r.typed, lang, correct, alts, options });
  // Near none of the card's answers: Wrong at once, until he presses the button
  // and Claude looks at it. That press is what the flashcard test tests
  // (api/_lib/answerChecks.js), so it is no case here.
  if (keyed.rule === "meaning") return { by: "press" };
  if (keyed.verdict) return { by: "key", verdict: keyed.verdict };
  return {
    by: "claude", system: cardMarkSystem(lang, course),
    prompt: cardMarkPrompt({ lang, course, direction: card.shownDir, french: card.f, english: card.b, answers: [correct, ...alts], typed: r.typed }),
  };
}

// Whether the app's mark is the owner's: Right or Almost for right, as both
// count as right; Wrong for wrong.
export const agrees = (says, verdict) => (says === "right") === (verdict !== "wrong");

export function marksJudge(c) {
  const asked = (c.got || []).filter((v) => v !== "error");
  return outcome(asked.filter((v) => agrees(c.says, v)).length, asked.length);
}

// A run's cases counted, all together, for each of the four and for each
// language. `rightMarkedDown`: counted right by him, marked Wrong by the app
// most of the time; `rightMarkedAlmost`: marked Almost most of the time, which
// agrees; `wrongMarkedRight`: counted wrong, marked Right or Almost most of the
// time. A case from before French was tested has no `course`: it
// is Spanish.
const mostly = (c) => {
  const usable = (c.got || []).filter((v) => v !== "error");
  return ["right", "almost", "wrong"].map((v) => [v, usable.filter((x) => x === v).length]).sort((a, b) => b[1] - a[1])[0][0];
};
export function summarize(cases) {
  const count = (list) => ({
    ...tally(list, marksJudge),
    rightMarkedDown: list.filter((c) => c.says === "right" && marksJudge(c) === "fail").length,
    rightMarkedAlmost: list.filter((c) => c.says === "right" && mostly(c) === "almost").length,
    wrongMarkedRight: list.filter((c) => c.says === "wrong" && marksJudge(c) === "fail").length,
  });
  const split = (list) => ({ ...count(list), bySource: Object.fromEntries(SOURCES.map((s) => [s, count(list.filter((c) => c.source === s))])) });
  return {
    ...split(cases),
    byCourse: Object.fromEntries(COURSES.map((k) => [k, split(cases.filter((c) => courseOfCase(c.course) === k))])),
  };
}

// The owner's call on one press of "My answer should be accepted", or null: a
// refused press on an Almost says nothing, as it still counted as right.
export function disputeCall(row) {
  if (row.forced) return { says: "right", from: "accept-anyway" };
  if (row.accepted) return { says: "right", from: "asked" };
  return row.marked === "almost" ? null : { says: "wrong", from: "left" };
}

// The same answer disputed more than once on the same item is one case: the
// first press's id, so it stays the same case from run to run, and the
// strongest call (an accept beats a refusal he moved on from).
const STRENGTH = { "accept-anyway": 2, asked: 2, left: 1 };
export function disputeCases(rows) {
  const groups = new Map();
  for (const r of rows) {
    const k = [courseOfCase(r.course), r.user_id, r.item_key, plain(r.typed)].join("|");
    const call = disputeCall(r);
    if (!call) continue;
    const g = groups.get(k);
    if (!g) { groups.set(k, { first: r, call, latest: r.created_at }); continue; }
    if (Date.parse(r.created_at) < Date.parse(g.first.created_at)) g.first = r;
    if (STRENGTH[call.from] > STRENGTH[g.call.from]) g.call = call;
    if (Date.parse(r.created_at) > Date.parse(g.latest)) g.latest = r.created_at;
  }
  return [...groups.values()].map((g) => ({
    id: g.first.id, course: courseOfCase(g.first.course), source: sourceOfKey(g.first.item_key), key: g.first.item_key, typed: g.first.typed,
    says: g.call.says, from: g.call.from, at: g.latest, spoken: false,
  }));
}

// Class sentences he decided himself (Count as Right or Count as Wrong).
export const isOwnersClassCall = (row) => row.marked_by === "class" && /the owner's call/.test(String(row.note || ""));
export function classCases(rows) {
  return rows.filter(isOwnersClassCall).filter((r) => r.verdict === "right" || r.verdict === "wrong").map((r) => ({
    id: r.id, course: courseOfCase(r.course), source: "class", key: r.item_key, typed: r.typed, says: r.verdict, from: "class", at: r.answered_at, spoken: true,
  }));
}

// Flashcard answers he pressed the button on, with his call
// (api/_lib/answerChecks.js reads it for the flashcard test too).
export function cardCases(rows, adminEmail) {
  return reviewCases(rows, String(adminEmail || "").trim().toLowerCase()).map(({ id, r, call }) => ({
    id, course: courseOfCase(r.course), source: "cards", key: r.front, typed: r.typed,
    says: call.says === "accept" ? "right" : "wrong", from: call.from, at: r.created_at, spoken: false, row: r,
  }));
}

// The whole test: every case (the most recent MAX_CASES), the key's mark once
// or Claude's ASKS_PER_CASE times, and the run saved. `ask` stands in for
// askMark in the tests. Returns { run, summary } or { skipped }.
export async function runMarksTest({ store, apiKey, adminEmail, deadline = Infinity, ask = askMark }) {
  const runs = await store.runs();
  if (runs.missing) return { skipped: WAITING };
  // Before migration_037 a run couldn't be kept: find out before paying Claude.
  const can = await store.canSave();
  if (can.missing) return { skipped: WAITING };
  if (can.error) return { skipped: `couldn't check where runs are kept: ${can.error}` };
  const owner = await store.ownerId(adminEmail);
  if (owner.error) return { skipped: `couldn't find the owner's account: ${owner.error}` };
  if (!owner.id) return { skipped: "No owner account to test." };
  // Both languages' answers, each row saying which it is.
  const disputeRows = [];
  const classRows = [];
  const cardRows = [];
  for (const course of COURSES) {
    const disputes = await store.disputes(owner.id, course);
    if (disputes.error) return { skipped: `couldn't read the disputed answers: ${disputes.error}` };
    disputeRows.push(...(disputes.rows || []).map((r) => ({ ...r, course })));
    const classes = await store.classAnswers(owner.id, course);
    if (classes.error) return { skipped: `couldn't read the class answers: ${classes.error}` };
    classRows.push(...(classes.rows || []).map((r) => ({ ...r, course })));
    const cards = (await store.cardReviews?.(owner.id, course)) || { rows: [] };
    if (cards.error) return { skipped: `couldn't read the flashcard answers: ${cards.error}` };
    cardRows.push(...(cards.rows || []).map((r) => ({ ...r, course })));
  }

  const all = [...disputeCases(disputeRows), ...classCases(classRows), ...cardCases(cardRows, adminEmail)]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const marked = all.map((c) => ({ c, m: c.row ? remarkCard(c.row, c.course) : remark(c) }));
  const gone = marked.filter((x) => !x.m).length;
  const pressed = marked.filter((x) => x.m?.by === "press").length;
  const chosen = marked.filter((x) => x.m && x.m.by !== "press").slice(0, MAX_CASES);
  if (!chosen.length) return { skipped: "No answers to test yet." };

  const toClaude = chosen.filter((x) => x.m.by === "claude");
  const asks = await pooled(
    toClaude.flatMap(({ m }) => Array.from({ length: ASKS_PER_CASE }, () => async () => {
      const mark = readMark(await ask({ apiKey, prompt: m.prompt, system: m.system }));
      return mark ? mark.verdict : "error";
    })),
    AT_ONCE,
    deadline,
  );
  if (toClaude.length && asks.every((v) => typeof v !== "string" || v === "error")) {
    const reason = asks.find((v) => v && v.error)?.error?.message || "no answer";
    return { skipped: `Claude couldn't be asked: ${reason}` };
  }
  const results = chosen.map(({ c, m }) => {
    const got = m.by === "key" ? [m.verdict]
      : asks.slice(toClaude.findIndex((x) => x.c === c) * ASKS_PER_CASE).slice(0, ASKS_PER_CASE).map((v) => (typeof v === "string" ? v : "error"));
    return { id: c.id, course: c.course, source: c.source, key: c.key, typed: c.typed, says: c.says, from: c.from, by: m.by, got };
  });
  const summary = { ...summarize(results), left_out: all.length - gone - pressed - chosen.length, gone };
  const saved = await store.saveRun({
    kind: MARKS_KIND, version: MARKS_VERSION, model: MARK_MODEL,
    cases: summary.cases, passed: summary.every, summary, results,
  });
  if (saved.missing) return { skipped: WAITING };
  if (saved.error) throw new Error(saved.error);
  return { run: saved.row, summary };
}

// One case the change made wrong, in plain words for the flashcards check.
const VERDICT_WORD = { right: "Right", almost: "Almost", wrong: "Wrong" };
const SOURCE_WORD = { exercises: "Exercises answer", dialogues: "Dialogues sentence", class: "class sentence", cards: "flashcard answer" };
const LANGUAGE_WORD = { es: "Spanish", fr: "French" };
export function marksSlip(c) {
  const most = mostly(c);
  return `Since the last change to the marking, the app marks your ${LANGUAGE_WORD[courseOfCase(c.course)]} ${SOURCE_WORD[c.source] || "answer"} “${c.typed}” (${c.key}) ${VERDICT_WORD[most]}, where you counted it ${c.says === "right" ? "Right" : "Wrong"}; it agreed with you before.`;
}

// A check constraint refusing kind 'marks': migration_037 not run yet.
const notAllowedYet = (error) => error && (error.code === "23514" || /eval_runs_kind_check/.test(String(error.message || "")));

// The store on Supabase, with the service role.
export function supabaseMarksStore(db) {
  const out = ({ data, error }) => (missingTable(error) ? { missing: true } : error ? { error: error.message } : { rows: data || [] });
  return {
    async ownerId(email) {
      const want = String(email || "").trim().toLowerCase();
      if (!want) return { id: null };
      for (let page = 1; page < 20; page++) {
        const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
        if (error) return { error: error.message };
        const u = (data?.users || []).find((x) => String(x.email || "").toLowerCase() === want);
        if (u) return { id: u.id };
        if ((data?.users || []).length < 200) break;
      }
      return { id: null };
    },
    // One language's tables (`course` "es" or "fr"). A language whose tables
    // aren't there yet (migration_027 or migration_036 not run) has none.
    async disputes(userId, course = "es") {
      const r = out(await db.from(courseOf(courseOfCase(course)).disputes).select("id, user_id, item_key, typed, marked, review, accepted, forced, created_at")
        .eq("user_id", userId).order("created_at", { ascending: false }).limit(2000));
      return r.missing ? { rows: [] } : r;
    },
    async classAnswers(userId, course = "es") {
      const r = out(await db.from(courseOf(courseOfCase(course)).answers).select("id, item_key, typed, verdict, marked_by, note, answered_at")
        .eq("user_id", userId).eq("marked_by", "class").order("answered_at", { ascending: false }).limit(2000));
      return r.missing ? { rows: [] } : r;
    },
    async cardReviews(userId, course = "es") {
      const r = out(await db.from(courseOfCase(course) === "es" ? "es_answer_reviews" : "answer_reviews").select("*")
        .eq("user_id", userId).order("created_at", { ascending: false }).limit(2000));
      return r.missing ? { rows: [] } : r;
    },
    async runs() {
      return out(await db.from("eval_runs").select("id, kind, ran_at, version, model, cases, passed, summary, results")
        .eq("kind", MARKS_KIND).order("ran_at", { ascending: false }).limit(10));
    },
    // Whether eval_runs takes kind 'marks' (migration_037): an empty row put in
    // and taken out again at once. A row left behind has no version, so the
    // next run is still due and finds nothing to compare it with.
    async canSave() {
      const { data, error } = await db.from("eval_runs").insert({ kind: MARKS_KIND, cases: 0, passed: 0, summary: { probe: true }, results: [] }).select("id").single();
      if (missingTable(error) || notAllowedYet(error)) return { missing: true };
      if (error) return { error: error.message };
      await db.from("eval_runs").delete().eq("id", data.id);
      return { ok: true };
    },
    async saveRun(row) {
      const { data, error } = await db.from("eval_runs").insert(row).select("id, kind, ran_at, version, model, cases, passed, summary, results").single();
      return missingTable(error) || notAllowedYet(error) ? { missing: true } : error ? { error: error.message } : { row: data };
    },
  };
}
