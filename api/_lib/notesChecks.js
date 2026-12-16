// Claude turning class notes into cards, tested against the owner's own
// corrections (2026-10-06): the French cahier, and since 2026-12-01 the
// Spanish caderno (the owner: "same evaluation frameworks").
//
// Every card the owner fixes or deletes in the app is logged to
// parse_corrections, or es_parse_corrections for a Spanish card
// (src/lib/parseCorrections.js): what the card was, and what
// it became, or that it went. Each one is a mistake Claude made reading a
// class, so each one is a case: read that class again the way the linked
// notebook is read every morning (api/cahier-sync.js: extractCardsFromBlock,
// then cardsFromExtracted, for French; extractCadernoCards, then
// cadernoCardsFromExtracted, for Spanish, api/_lib/caderno.js), three times,
// and see whether the mistake comes back. New corrections become cases by
// themselves. Each case says which language it is (`course`), and its class
// is found in that language's notebook (cahier_links or es_cahier_links).
//
// The correction doesn't keep the class's text, so the class is found in the
// student's linked notebook as it is now: by the card's own class dates while
// the card still exists, otherwise by the class, from before the correction,
// whose text holds the card's French. A case whose class can't be found is
// listed and not tested.
//
// The owner's corrections are the right answers, so nobody is asked
// anything: the server runs the test on its own (runNotesTest, from
// /api/cahier-daily when evalRuns.isDue says so) and keeps the run.
//
// Since 2026-12-16 the same run also tests the rules for writing a card
// (cardRules.js), on lines of made-up classes read by the same readers, so a
// rule that stops working is noticed without anyone running the eval by hand.
//
// Reached through /api/cahier-sync with a `notesChecks` body, because the
// Hobby plan deploys at most 12 routes and there are 12. Admin only:
//
//   list      every case, the class each was found in, the last runs
//
// The store, the notebook and the reading are passed in, so the rules can be
// tested without a database, Google or Claude (tests/suites/notes-checks.mjs).

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as cardMaking from "../parse-cahier.js";
import * as cadernoReading from "./caderno.js";
import { missingTable } from "../../src/lib/dealLog.js";
import { lessonIdOf } from "../../src/lib/lessonSource.js";
import { addedByStudent } from "../../src/lib/sessionQueue.js";
import { pooled, outcome, tally } from "./evalRuns.js";
import { ruleJobs } from "./ruleChecks.js";

const { EXTRACTION_PROMPT, EXTRACTION_MODEL } = cardMaking;
const { CADERNO_PROMPT, CADERNO_MODEL } = cadernoReading;
// The model each language's notes are read with.
export const NOTES_MODELS = { fr: EXTRACTION_MODEL, es: CADERNO_MODEL };
const courseOfCase = (course) => (course === "es" ? "es" : "fr");

export const NOTES_RUNS = 3;
const AT_ONCE = 20;

// The code a class goes through to become cards: the part of
// api/parse-cahier.js that reads a class (its tables of months and pronouns,
// and everything from cutting the cahier into classes to the last step that
// tidies Claude's reply, cardsFromExtracted included, but not the request
// handlers, the sign-in or the saving), and the app files it leans on,
// including sameCard.js, which decides which repeated cards are one; and
// the whole of api/_lib/caderno.js, which is all of the Spanish reading. Read as
// text so that a change to any helper counts. An edit to the handlers (the
// iPhone-app lines of 2026-11) is not a change to how a class is read, so it
// doesn't give the test a new version.
const SOURCES = ["../../src/lib/cardInstruction.js", "../../src/lib/cardTypes.js", "../../src/lib/sameCard.js", "../../src/lib/cardText.js",
  // The rules' cases, and what judges them.
  "./cardRules.js", "./ruleChecks.js", "../../src/lib/sharedEnglish.js"];
// The reading path of parse-cahier.js: from its small tables to the request
// handler, then from cutting a cahier into classes to the end of the file.
export function readingPathOf(text) {
  const t = String(text);
  const tables = t.indexOf("const MONTHS_FR");
  const handler = t.indexOf("export default async function handler");
  const reading = t.indexOf("export function sliceIntoBlocks");
  if (tables < 0 || handler < tables || reading < handler) return t;
  return t.slice(tables, handler) + t.slice(reading);
}
function sourceText() {
  try {
    const cahier = readingPathOf(readFileSync(new URL("../parse-cahier.js", import.meta.url), "utf8"));
    const caderno = readFileSync(new URL("./caderno.js", import.meta.url), "utf8");
    return [cahier, caderno, ...SOURCES.map((p) => readFileSync(new URL(p, import.meta.url), "utf8"))].join("\n");
  } catch {
    // Wherever the files can't be read, the exported functions' own text.
    return [cardMaking, cadernoReading].flatMap((m) => Object.values(m)).map((v) => (typeof v === "function" ? v.toString() : String(v))).join("\n");
  }
}

// Seven characters that change whenever the way a class becomes cards does.
// A change makes the test due again the next morning.
export const NOTES_PROMPT_VERSION = createHash("sha1")
  .update(EXTRACTION_MODEL).update(EXTRACTION_PROMPT)
  .update(CADERNO_MODEL).update(CADERNO_PROMPT)
  .update(sourceText())
  .digest("hex").slice(0, 7);

const tidy = (s) => String(s ?? "").normalize("NFC").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
// For finding text in a class, and for deleted cards: case, punctuation and
// spacing don't matter.
const loose = (s) => tidy(s).toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();

// What kind of mistake a correction undid. Null when it changed nothing (an
// edit saved as it was, then deleted: the deletion is the case). A case made
// by buildCases carries no `action`, only its `kind`: until 2026-12-01 a
// deletion's case was judged as a changed front with an empty corrected
// front, so any card starting with the deleted card's first two letters
// counted as the deleted card made again.
export function caseKind(c) {
  if (c.action === "delete" || c.kind === "delete") return "delete";
  if (tidy(c.original_front) !== tidy(c.corrected_front)) return "front";
  if (tidy(c.original_back) !== tidy(c.corrected_back)) return "back";
  return null;
}

// The words a back edit took off, e.g. "présent général" from "if I had a job
// — présent général". Null when the edit wasn't a removal.
function removedFromBack(c) {
  const o = tidy(c.original_back), k = tidy(c.corrected_back);
  if (!k || !o.startsWith(k)) return null;
  const extra = o.slice(k.length).replace(/^[\s—–\-:;,.(]+|[\s)]+$/g, "");
  return extra.length >= 3 ? extra.toLowerCase() : null;
}

// Whether one reading of the class made the mistake again, and whether it
// made the card as the owner corrected it (null for a deletion).
//
//   front  a card with the original front; or, when the original was the
//          corrected front with something stuck on ("une proposition" + "d",
//          "amener" + " (to bring)"), one with the same kind of thing stuck on
//   back   a card whose back holds the words the owner took off
//   delete a card with the deleted card's front (a long one, a rule or a
//          table, by its first 25 letters, since the wording drifts)
export function judge(c, cards) {
  const kind = caseKind(c);
  const fronts = cards.map((x) => tidy(x.front));
  const made = kind === "delete" ? null : fronts.includes(tidy(c.corrected_front));
  if (kind === "front") {
    const o = tidy(c.original_front), k = tidy(c.corrected_front);
    const stuck = o.startsWith(k) ? o.slice(k.length, k.length + 2) : null;
    const repeated = fronts.some((f) => f === o || (stuck && f !== k && f.startsWith(k) && f.slice(k.length, k.length + 2) === stuck));
    return { repeated, made };
  }
  if (kind === "back") {
    const gone = removedFromBack(c);
    const o = tidy(c.original_back);
    const repeated = cards.some((x) => tidy(x.back) === o || (gone && tidy(x.back).toLowerCase().includes(gone)));
    return { repeated, made };
  }
  if (kind === "delete") {
    const o = loose(c.original_front);
    const repeated = cards.some((x) => {
      const f = loose(x.front);
      return o.length > 40 ? f.startsWith(o.slice(0, 25)) : f === o;
    });
    return { repeated, made: null };
  }
  return { repeated: false, made: null };
}

// The cases: each correction with the class it was found in.
export function buildCases(corrections, cardsById, blocks) {
  const classes = blocks.map((b) => ({ ...b, l: loose(b.text) }));
  const out = [];
  // A change put back (the tutor's change, then Undo, which logs the reverse
  // edit) leaves the card as Claude read it: neither entry is a misreading.
  const same = (x, y) => tidy(x) === tidy(y);
  const reverses = (later, first) => later.card_id != null && later.card_id === first.card_id &&
    same(later.original_front, first.corrected_front) && same(later.original_back, first.corrected_back) &&
    same(later.corrected_front, first.original_front) && same(later.corrected_back, first.original_back);
  const undone = new Set();
  corrections.forEach((first, i) => {
    if (first.action === "delete" || undone.has(i)) return;
    const j = corrections.findIndex((later, k) => k > i && !undone.has(k) && later.action !== "delete" && reverses(later, first));
    if (j >= 0) { undone.add(i); undone.add(j); }
  });
  for (const [at, c] of corrections.entries()) {
    if (undone.has(at)) continue;
    const kind = caseKind(c);
    if (!kind) continue;
    // A lesson card, or one the student added (the tutor, a podcast), never
    // came from the notes, so correcting it says nothing about how they are read.
    const made = cardsById.get(c.card_id);
    if (made && (lessonIdOf(made) || addedByStudent(made))) continue;
    const before = String(c.created_at || "9999").slice(0, 10);
    const words = [c.original_front, c.corrected_front, String(c.original_front || "").split(/[:(=<]/)[0]]
      .map(loose).filter((t) => t.length >= 3);
    const holds = (b) => words.some((t) => b.l.includes(t));
    let found = null;
    const card = cardsById.get(c.card_id);
    if (card?.dates?.length) {
      const own = classes.filter((b) => card.dates.includes(b.date)).sort((a, b) => (a.date < b.date ? -1 : 1));
      found = own.find(holds) || own[0] || null;
    }
    if (!found) {
      found = classes.filter((b) => b.date <= before && holds(b)).sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
    }
    out.push({
      id: c.id, kind, made_at: c.created_at, date: found?.date || null,
      original_front: c.original_front, original_back: c.original_back,
      corrected_front: c.corrected_front, corrected_back: c.corrected_back,
    });
  }
  return out;
}

// One case's outcome (api/_lib/evalRuns.js): in how many of the readings that
// worked the mistake stayed away. A reading that failed counts for nothing.
export function notesJudge(c) {
  const reads = (c.repeated || []).filter((v) => v !== null);
  return outcome(reads.filter((v) => v === false).length, reads.length);
}

// A run's cases counted: no repeat in any reading, in some, in most, and not
// read at all (left out of the rest).
export const summarize = (cases) => tally(cases, notesJudge);

const reply = (status, json) => ({ status, json });
const WAITING = "Waiting for the database update (migration_015).";

// `store`: corrections() (both languages, each row's `course` "es" for a
// Spanish one, French when it has none), cards(ids, course), link(userId,
// course), runs(), saveRun(row). `readDoc(url)`: the notebook's text.
// `blocksOf(text, course)`: its classes.
const LANGUAGES = ["fr", "es"];
const NOTEBOOK = { fr: "notebook", es: "Spanish caderno" };
async function loadCases({ store, readDoc, blocksOf }) {
    const got = await store.corrections();
    if (got.error) throw new Error(`couldn't read the corrections: ${got.error}`);
    const all = (got.rows || []).map((c) => ({ ...c, course: courseOfCase(c.course) }));
    const cases = [];
    // Keyed `${course}|${user}`: a student's cahier and caderno are two notebooks.
    const blocksByUser = new Map();
    const problems = [];
    for (const course of LANGUAGES) {
      const corrections = all.filter((c) => c.course === course);
      if (!corrections.length) continue;
      const users = [...new Set(corrections.map((c) => c.user_id))];
      const found = await store.cards(corrections.map((c) => c.card_id).filter(Boolean), course);
      if (found.error) throw new Error(`couldn't read the corrected cards: ${found.error}`);
      const cardsById = new Map((found.rows || []).map((c) => [c.id, c]));
      for (const user of users) {
        const got = await store.link(user, course);
        if (got.error) { problems.push(`Couldn't read a student's linked ${NOTEBOOK[course]}: ${got.error}`); continue; }
        const link = got.row;
        if (!link?.doc_url) { problems.push(`A student whose corrections these are has no linked ${NOTEBOOK[course]}.`); continue; }
        try {
          blocksByUser.set(`${course}|${user}`, blocksOf(await readDoc(link.doc_url), course));
        } catch (e) {
          problems.push(`Couldn't read the ${NOTEBOOK[course]}: ${e.message}`);
        }
      }
      for (const user of users) {
        const blocks = blocksByUser.get(`${course}|${user}`) || [];
        for (const c of buildCases(corrections.filter((x) => x.user_id === user), cardsById, blocks)) cases.push({ ...c, course, user_id: user });
      }
    }
    return { cases, blocksByUser, problems };
}

export async function handleNotesChecks({ body, isAdmin, store, readDoc, blocksOf }) {
  if (!isAdmin) return reply(403, { error: "Admin only" });
  const action = body?.action;

  if (action === "list") {
    const { cases, problems } = await loadCases({ store, readDoc, blocksOf });
    const runs = await store.runs();
    return reply(200, {
      cases: cases.map(({ user_id, ...c }) => c),
      runs: runs.missing ? [] : runs.rows || [],
      waiting: runs.missing ? WAITING : null,
      problems,
      version: NOTES_PROMPT_VERSION,
      model: EXTRACTION_MODEL,
      models: NOTES_MODELS,
    });
  }

  return reply(400, { error: "Unknown action" });
}

export const notesPass = (c) => notesJudge(c) === "pass";

// The whole test, as the server runs it on its own: every case's class read
// NOTES_RUNS times (classes shared by several cases are read once for all of
// them), judged, and the run saved. Readings not started by `deadline` count
// for nothing; a case with none is counted apart as untried. `read(block,
// course)` is one reading of a class, as cards, the way that language's
// notebook is read. `rules: true` adds the cases of the rules for writing a
// card, which need no notebook and no corrections.
export async function runNotesTest({ store, readDoc, blocksOf, read, deadline = Infinity, rules = false }) {
  let loaded;
  try { loaded = await loadCases({ store, readDoc, blocksOf }); } catch (e) { return { skipped: e.message }; }
  const { cases, blocksByUser, problems } = loaded;
  const testable = cases.filter((c) => c.date);
  if (!testable.length && !rules) return { skipped: problems[0] || "No corrections to test yet." };
  const keyOf = (c) => `${c.course}|${c.user_id}|${c.date}`;
  const keys = [...new Set(testable.map(keyOf))];
  const blockOf = (key) => {
    const [course, user, date] = key.split("|");
    return (blocksByUser.get(`${course}|${user}`) || []).find((b) => b.date === date);
  };
  const ruled = rules ? ruleJobs({ read, runs: NOTES_RUNS }) : null;
  const classReads = keys.length * NOTES_RUNS;
  const reads = await pooled(
    [...keys.flatMap((key) => Array.from({ length: NOTES_RUNS }, () => () => read(blockOf(key), key.split("|")[0]))), ...(ruled?.jobs || [])],
    AT_ONCE,
    deadline,
  );
  const readingsOf = new Map(keys.map((key, i) => [key, reads.slice(i * NOTES_RUNS, (i + 1) * NOTES_RUNS)
    .map((r) => (Array.isArray(r) ? r : null))]));
  const ruleCases = ruled ? ruled.results(reads.slice(classReads)) : [];
  const results = [...testable.map((c) => {
    const judged = readingsOf.get(keyOf(c)).map((cards) => (cards ? judge(c, cards) : null));
    return { id: c.id, course: c.course, date: c.date, repeated: judged.map((j) => (j ? j.repeated : null)), made: judged.map((j) => (j ? j.made : null)) };
  }), ...ruleCases];
  const byCourse = Object.fromEntries(LANGUAGES.map((k) => [k, {
    ...summarize(results.filter((c) => c.course === k)),
    no_class: cases.filter((c) => c.course === k && !c.date).length,
  }]));
  const summary = { ...summarize(results), no_class: cases.length - testable.length, byCourse, ...(ruled ? { rules: summarize(ruleCases) } : {}) };
  if (!summary.cases) {
    const reason = reads.find((r) => r && r.error)?.error?.message || "no reading";
    return { skipped: `Claude couldn't read the classes: ${reason}` };
  }
  // The model each language read here was read with: French's alone, as
  // before, when only French was read.
  const model = LANGUAGES.filter((k) => results.some((c) => c.course === k)).map((k) => NOTES_MODELS[k]).join(", ");
  const saved = await store.saveRun({
    kind: "notes", version: NOTES_PROMPT_VERSION, model,
    cases: summary.cases, passed: summary.every, summary, results,
  });
  if (saved.missing) return { skipped: WAITING };
  if (saved.error) throw new Error(saved.error);
  return { run: saved.row, summary };
}

export function supabaseNotesStore(db) {
  const out = ({ data, error }) => (missingTable(error) ? { missing: true } : error ? { error: error.message } : { rows: data });
  return {
    // Both languages' corrections, each saying which it is. The Spanish table
    // missing (before migration_021) leaves the French ones.
    async corrections() {
      // Up to 2,000 of each, a page at a time: the database hands back at most
      // 1,000 rows a request, so .limit(2000) gave only the oldest 1,000
      // (code review, 2026-12-03).
      const read = async (table) => {
        const rows = [];
        for (let from = 0; from < 2000; from += 1000) {
          const res = await db.from(table).select("*").order("created_at", { ascending: true }).range(from, from + 999);
          if (res.error) return res;
          rows.push(...(res.data || []));
          if (!res.data || res.data.length < 1000) break;
        }
        return { data: rows, error: null };
      };
      const fr = out(await read("parse_corrections"));
      if (!fr.rows) return fr;
      const es = out(await read("es_parse_corrections"));
      if (es.error) return es;
      return { rows: [...fr.rows.map((r) => ({ ...r, course: "fr" })), ...(es.rows || []).map((r) => ({ ...r, course: "es" }))] };
    },
    async cards(ids, course = "fr") {
      if (!ids.length) return { rows: [] };
      return out(await db.from(course === "es" ? "es_user_cards" : "user_cards").select("id, front, back, dates, source").in("id", [...new Set(ids)]));
    },
    async link(userId, course = "fr") {
      const { data, error } = await db.from(course === "es" ? "es_cahier_links" : "cahier_links").select("doc_url").eq("user_id", userId).maybeSingle();
      return error ? { error: error.message } : { row: data };
    },
    async runs() {
      return out(await db.from("eval_runs").select("id, kind, ran_at, version, model, cases, passed, summary, results").eq("kind", "notes").order("ran_at", { ascending: false }).limit(10));
    },
    async saveRun(row) {
      const { data, error } = await db.from("eval_runs").insert(row).select("id, kind, ran_at, version, model, cases, passed, summary, results").single();
      return missingTable(error) ? { missing: true } : error ? { error: error.message } : { row: data };
    },
  };
}
