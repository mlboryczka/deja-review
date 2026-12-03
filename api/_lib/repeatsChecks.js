// Claude's same-or-different question about look-alike cards, tested
// (2026-10-06): the French question, and since 2026-12-01 the Spanish one
// (SAME_CARD_SYSTEM_ES), which the caderno sync and the daily run ask about
// Spanish cards (the owner: "same evaluation frameworks").
//
// Every card-writer asks Claude whether a new card that looks like one the
// student has is "the same card to learn, or different"
// (api/_lib/sameCardQuestion.js), and the flashcards check asks it about cards
// already in study (api/_lib/statusDaily.js). A wrong "same" loses a card; a
// wrong "different" makes one twice. The owner asked to "make sure the
// evaluation harness is catching this properly", so the question is tested
// like Claude's marking of answers (answerChecks.js) and its reading of class
// notes (notesChecks.js), with right answers nobody is asked for again:
//
//   the same card: each card the 2026-10-06 clean-up put away as a repeat,
//   with the card it repeats (archived_reason "duplicate" and merged_into,
//   migration_016; scripts/record-cleanup-reasons.mjs writes them for that
//   clean-up). The owner approved that clean-up, card by card. Any card put
//   away as a repeat later, with the card it repeats, becomes a case too.
//
//   the same card, fixed in the repo: a card that is one item of another
//   card's list (LIST_ITEMS in api/_lib/keepApart.js; the owner, 2026-10-07).
//
//   different cards: the pairs in api/_lib/keepApart.js, fixed in the repo.
//
// Spanish cases are made the same way from es_user_cards, with Spanish fixed
// pairs of their own (KEEP_APART_ES and LIST_ITEMS_ES), and put to Claude
// with the Spanish question. Their ids start "es-". Each case says which
// language it is (`course`), and the run counts each language apart.
//
// Each case is asked three times, as the app asks it (the same question,
// model and calls), and the run is kept in eval_runs as kind "repeats". The
// server runs it on its own when it is due (api/cahier-daily.js,
// api/_lib/evalRuns.js); no button starts it. Its version is the question's
// (SAME_CARD_VERSION), so a change to the question makes it due the next day,
// and the red dot rules are the other tests' (api/_lib/evalStatus.js).
//
// The store and the question are passed in, so the rules can be tested
// without a database or Claude (tests/suites/repeat-checks.mjs).

import { createHash } from "node:crypto";
import { askSameCard, SAME_CARD_VERSION, SAME_CARD_MODEL, SAME_CARD_SYSTEM_ES } from "./sameCardQuestion.js";
import { missingTable } from "../../src/lib/dealLog.js";
import { missingColumn } from "../../src/lib/reviewLog.js";
import { outcome, tally } from "./evalRuns.js";
import { KEEP_APART, LIST_ITEMS, KEEP_APART_ES, LIST_ITEMS_ES } from "./keepApart.js";

export const REPEATS_RUNS = 3;
// The French question's version (SAME_CARD_VERSION), and the Spanish
// question's wording with it: a change to either makes the test due.
export const REPEATS_PROMPT_VERSION = createHash("sha1")
  .update(SAME_CARD_VERSION).update(SAME_CARD_SYSTEM_ES)
  .digest("hex").slice(0, 7);
// A run asks about at most this many cases in each language, so it fits in a
// function's five minutes: three rounds of six calls of 50, four calls at a
// time, for French; Spanish has far fewer. Any left out are counted in the
// run's summary.
export const MAX_CASES = 300;
export const LANGUAGES = ["fr", "es"];

const WAITING = "Waiting for the database update (migration_016).";

// The cases. `duplicates`: rows put away as a repeat ({ id, front, back,
// merged_into }); `kept`: the cards they repeat ({ id, front, back }). Card A
// is the card kept, B the one put away, as a card-writer meets them: the
// card the student has, and the same thing made again.
// The daily run began putting repeats away on its own verdicts on 2026-10-12
// (statusDaily.js putAwayRepeats, the same rows). Those are Claude's calls, not
// the owner's, so they are no right answers to test Claude against.
// migration_029 adds user_cards.archived_by, 'daily-run' on those rows: once it
// is run (rows then carry an `archived_by` key) they are told apart exactly.
// Until then the date does it: only put-aways from before 12 October count.
export const PUT_AWAY_BY_CHECK_FROM = "2026-10-12";
// The daily run began putting Spanish repeats away on 2026-12-01
// (migration_040, which also added es_user_cards.archived_by).
export const PUT_AWAY_BY_CHECK_FROM_ES = "2026-12-01";
export const DAILY_RUN = "daily-run";

// `course` "es": the Spanish cases, from Spanish cards and the Spanish fixed
// pairs, with ids of their own ("es-dup:", "es-item:", "es-apart:").
export function repeatsCases({ duplicates = [], kept = [], course = "fr" } = {}) {
  const spanish = course === "es";
  const from = spanish ? PUT_AWAY_BY_CHECK_FROM_ES : PUT_AWAY_BY_CHECK_FROM;
  const tag = spanish ? "es-" : "";
  const byId = new Map(kept.map((c) => [String(c.id), c]));
  const same = [];
  for (const d of duplicates) {
    if ("archived_by" in d ? d.archived_by === DAILY_RUN
      : d.archived_at && String(d.archived_at).slice(0, 10) >= from) continue;
    const k = d.merged_into == null ? null : byId.get(String(d.merged_into));
    if (!k || !d.front || !k.front) continue;
    same.push({ id: `${tag}dup:${d.id}`, says: "same", a: { front: k.front, back: k.back }, b: { front: d.front, back: d.back } });
  }
  for (const p of spanish ? LIST_ITEMS_ES : LIST_ITEMS) same.push({ id: `${tag}item:${p.id}`, says: "same", a: p.a, b: p.b });
  const apart = (spanish ? KEEP_APART_ES : KEEP_APART).map((p) => ({ id: `${tag}apart:${p.id}`, says: "different", a: p.a, b: p.b }));
  // Mixed, and in the same order every run: a long run of one answer would
  // tell Claude something the real question never does.
  const order = (c) => createHash("sha1").update(c.id).digest("hex");
  return [...same, ...apart].sort((x, y) => (order(x) < order(y) ? -1 : 1));
}

// One case's outcome (api/_lib/evalRuns.js): in how many of the usable
// answers Claude said what the case says. A round that failed counts for
// nothing.
export function repeatsJudge(c) {
  const asked = (c.got || []).filter((v) => v === "same" || v === "different");
  return outcome(asked.filter((v) => v === c.says).length, asked.length);
}

export const summarize = (cases) => tally(cases, repeatsJudge);
const courseOfCase = (c) => (c.course === "es" ? "es" : "fr");

// The whole test, as the server runs it on its own: every case asked
// REPEATS_RUNS times, in rounds that each put every case to Claude once, and
// the run kept. French cases are asked the French question, Spanish ones the
// Spanish question, as the app asks each. Returns the run, or { skipped } when
// there is nothing to test or Claude couldn't be asked at all.
export async function runRepeatsTest({ store, apiKey, deadline = Infinity, ask = askSameCard }) {
  const chosen = [];
  let leftOut = 0;
  for (const course of LANGUAGES) {
    const dups = await store.duplicates(course);
    // French waits for migration_016. Spanish cards have had the columns
    // since migration_020, so a Spanish store that can't read them has only
    // the fixed pairs to test.
    if (dups.missing && course === "fr") return { skipped: WAITING };
    if (dups.error) throw new Error(dups.error);
    const rows = dups.missing ? [] : dups.rows || [];
    const ids = [...new Set(rows.map((r) => r.merged_into).filter((x) => x != null))];
    const kept = ids.length ? await store.cards(ids, course) : { rows: [] };
    if (kept.error) throw new Error(kept.error);
    const all = repeatsCases({ duplicates: rows, kept: kept.rows || [], course });
    chosen.push(...all.slice(0, MAX_CASES).map((c) => ({ ...c, course })));
    leftOut += Math.max(0, all.length - MAX_CASES);
  }
  if (!chosen.length) return { skipped: "No cases to test yet." };
  // Each language's cases asked as rounds of their own, all at once.
  const asked = await Promise.all(LANGUAGES.map(async (course) => {
    const mine = chosen.filter((c) => c.course === course);
    if (!mine.length) return [];
    const pairs = mine.map((c) => ({ a: c.a, b: c.b }));
    return Promise.all(Array.from({ length: REPEATS_RUNS }, () =>
      ask({ apiKey, pairs, deadline, language: course }).catch((error) => ({ error }))));
  }));
  const roundsOf = Object.fromEntries(LANGUAGES.map((k, i) => [k, asked[i]]));
  const results = LANGUAGES.flatMap((course) => chosen.filter((c) => c.course === course).map((c, i) => ({
    id: c.id, course, says: c.says, a: c.a, b: c.b,
    got: roundsOf[course].map((r) => (Array.isArray(r) && (r[i] === "same" || r[i] === "different") ? r[i] : null)),
  })));
  const counts = (list) => ({
    ...summarize(list),
    same_cases: list.filter((c) => c.says === "same").length,
    different_cases: list.filter((c) => c.says === "different").length,
  });
  const summary = {
    ...counts(results),
    left_out: leftOut,
    byCourse: Object.fromEntries(LANGUAGES.map((k) => [k, counts(results.filter((c) => c.course === k))])),
  };
  if (!summary.cases) {
    const reason = asked.flat().find((r) => r && r.error)?.error?.message || "no answer";
    return { skipped: `Claude couldn't be asked: ${reason}` };
  }
  const saved = await store.saveRun({
    kind: "repeats", version: REPEATS_PROMPT_VERSION, model: SAME_CARD_MODEL,
    cases: summary.cases, passed: summary.every, summary, results,
  });
  if (saved.missing) return { skipped: WAITING };
  if (saved.error) throw new Error(saved.error);
  return { run: saved.row, summary };
}

// What a case Claude now gets wrong looks like, in plain words, for the
// flashcards check and the red dot (api/_lib/evalStatus.js).
export function repeatsSlip(c) {
  const pair = `“${c.a?.front}” and “${c.b?.front}”${courseOfCase(c) === "es" ? " (Spanish cards)" : ""}`;
  return c.says === "same"
    ? `Since the last change to how Claude is asked, it calls ${pair} two different cards, which it judged one card before.`
    : `Since the last change to how Claude is asked, it calls ${pair} the same card, which it kept apart before.`;
}

// The store on Supabase, with the service role. `missing` before
// migration_016: no reason on a card put away, and eval_runs doesn't take the
// kind "repeats" yet.
export function supabaseRepeatsStore(db) {
  const gone = (error) => missingTable(error) || missingColumn(error) || error?.code === "23514";
  const out = ({ data, error }) => (gone(error) ? { missing: true } : error ? { error: error.message } : { rows: data });
  // Each language's own cards: Spanish ones in es_user_cards (migration_020).
  const cardsTable = (course) => (course === "es" ? "es_user_cards" : "user_cards");
  return {
    async duplicates(course = "fr") {
      // Up to 2,000, a page at a time: the database hands back at most 1,000
      // rows a request, so .limit(2000) gave 1,000 (code review, 2026-12-03).
      const ask = async (cols) => {
        const rows = [];
        for (let from = 0; from < 2000; from += 1000) {
          const res = await db.from(cardsTable(course)).select(cols)
            .eq("archived_reason", "duplicate").order("id", { ascending: true }).range(from, from + 999);
          if (res.error) return res;
          rows.push(...(res.data || []));
          if (!res.data || res.data.length < 1000) break;
        }
        return { data: rows, error: null };
      };
      // Before migration_029 there is no archived_by: ask without it.
      let res = await ask("id, user_id, source, front, back, merged_into, archived_reason, archived_at, archived_by");
      if (missingColumn(res.error)) res = await ask("id, user_id, source, front, back, merged_into, archived_reason, archived_at");
      const r = out(res);
      if (!r.rows) return r;
      const named = r.rows.filter((x) => x.merged_into != null);
      // Only a card really put away, and put away as a repeat of a card in the
      // same account: a student can write archived_reason and merged_into on
      // their own cards (migration_032 stops that), and the kept card must
      // not be someone else's.
      const away = named.filter((x) => typeof x.source === "string" && x.source.startsWith("archived:"));
      if (!away.length) return { rows: [] };
      const owners = new Map();
      const ids = [...new Set(away.map((x) => x.merged_into))];
      for (let i = 0; i < ids.length; i += 200) {
        const o = out(await db.from(cardsTable(course)).select("id, user_id").in("id", ids.slice(i, i + 200)));
        if (!o.rows) return o;
        for (const k of o.rows) owners.set(k.id, k.user_id);
      }
      return { rows: away.filter((x) => owners.get(x.merged_into) === x.user_id) };
    },
    async cards(ids, course = "fr") {
      return out(await db.from(cardsTable(course)).select("id, front, back").in("id", ids));
    },
    async runs() {
      return out(await db.from("eval_runs").select("id, kind, ran_at, version, model, cases, passed, summary, results").eq("kind", "repeats").order("ran_at", { ascending: false }).limit(10));
    },
    async saveRun(row) {
      const { data, error } = await db.from("eval_runs").insert(row).select("id, kind, ran_at, version, model, cases, passed, summary, results").single();
      return gone(error) ? { missing: true } : error ? { error: error.message } : { row: data };
    },
  };
}
