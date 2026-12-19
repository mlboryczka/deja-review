// A student's own FSRS settings: the target's rules, the answer histories the
// fitting reads, and api/fsrs-fit.js run against a stand-in database with the
// real optimizer, on a simulated student whose memory is NOT what the starting
// settings assume. No browser, nothing leaves the machine.
//
// The rules under test are the owner's (2026-09-26, and 2026-10-14 for the
// first gaps): a student's settings are fitted from their own answers from
// about 350, every week, and used only if they predict the student's latest
// answers better — all of them, or just the first gaps after a word's first
// answer, whichever predicts better; whenever the settings in use change,
// every card's estimate is worked out again from its answers, and no due date
// moves; the target is the student's choice, or automatic — easing from 90%
// towards 85% while they're behind.
process.env.TZ = "America/New_York";

import { checker } from "../check.mjs";
import {
  STARTING_WEIGHTS, STARTING_VERSION, DEFAULT_TARGET, AUTO_FLOOR, FIRST_FIT, REFIT_ANSWERS, REFIT_DAYS,
  FIRST_GAP_WEIGHTS, targetOf, recordStudyDay, nextAutoTarget, fitDue, usableWeights, withFirstGaps, settingsKind,
} from "../../src/lib/fsrsSettings.js";
import { buildHistories, fittingSequences, replayHistory, studyDayNumber } from "../../src/lib/fsrsHistory.js";
import { makeScheduler, scheduleAnswer, applySettings, scheduler as live, Rating } from "../../src/lib/spacedRepetition.js";
import { endOfLocalDay } from "../../src/lib/studyDay.js";
import { leftDueCards } from "../../src/lib/sessionQueue.js";
import { onCards } from "../../src/lib/lessonChoice.js";
import { fitUser } from "../../api/fsrs-fit.js";
import * as binding from "@open-spaced-repetition/binding";
import { createEmptyCard } from "ts-fsrs";

const ck = checker();
const TZ = "America/New_York";
const DAY = 86400000;

// ── The target ──────────────────────────────────────────────────────────
console.log("\n  the target: the student's choice, or automatic");
{
  ck("no settings yet: 90%", targetOf(null) === DEFAULT_TARGET);
  ck("a target read back from the database as 0.8500000238 is 85%", targetOf({ target: 0.8500000238418579 }) === 0.85);
  const week = (behind) => Array.from({ length: 7 }, (_, i) => ({ date: `2026-10-0${i + 1}`, behind: behind(i) }));
  ck("behind on 5 of the last 7 study days: two points lower",
     nextAutoTarget({ target: 0.9, days: week((i) => i < 5), today: "2026-10-08" }) === 0.88);
  ck("behind on 4 of 7: no change", nextAutoTarget({ target: 0.9, days: week((i) => i < 4), today: "2026-10-08" }) === 0.9);
  ck("never below 85%", nextAutoTarget({ target: AUTO_FLOOR, days: week(() => true), today: "2026-10-08" }) === AUTO_FLOOR);
  ck("keeping up on 5 of 7: two points back up",
     nextAutoTarget({ target: 0.86, days: week((i) => i >= 5), today: "2026-10-08" }) === 0.88);
  ck("but never above 90%", nextAutoTarget({ target: 0.9, days: week(() => false), today: "2026-10-08" }) === 0.9);
  ck("not two steps in one week",
     nextAutoTarget({ target: 0.88, days: week(() => true), changedAt: "2026-10-04T10:00:00Z", today: "2026-10-08" }) === 0.88);
  ck("fewer than 7 study days on record: no change",
     nextAutoTarget({ target: 0.9, days: week(() => true).slice(0, 6), today: "2026-10-08" }) === 0.9);
  const days = recordStudyDay(recordStudyDay([], "2026-10-01", true), "2026-10-01", false);
  ck("a study day is recorded once: the first open of the day wins", days.length === 1 && days[0].behind === true, JSON.stringify(days));
  const many = Array.from({ length: 20 }, (_, i) => `2026-10-${String(i + 1).padStart(2, "0")}`).reduce((d, date) => recordStudyDay(d, date, false), []);
  ck("and only the last 14 are kept", many.length === 14 && many[0].date === "2026-10-07", `${many.length} from ${many[0].date}`);
}

console.log("\n  a day counts as behind only with due cards really left undone (2026-11-13)");
{
  // Thursday 5 November: habiter is due both ways at 7am. Under Mixed the
  // app deals it French side up only (one way a day), and the student answers
  // it. On Friday its English side is still overdue, but that was the app's
  // choice, not the student's: until 2026-11-13 Friday counted as behind.
  const at = (d, h) => new Date(2026, 10, d, h).getTime();
  const iso = (ms) => new Date(ms).toISOString();
  const habiter = {
    id: 1, front: "habiter", back: "to live", cat: "vocab", source: null,
    fsrs_state: 2, stability: 3, reps: 3, next_due_at: iso(at(8, 9)), last_review: iso(at(5, 8)), last_answer_correct: true,
    en_fsrs_state: 2, en_stability: 3, en_reps: 3, en_next_due_at: iso(at(5, 7)), en_last_review: iso(at(1, 9)), en_last_answer_correct: true,
  };
  ck("a word's other way held back for the next day: not behind",
     leftDueCards([habiter], { now: at(6, 9), direction: "mix" }) === false);
  // The French side answered again on Friday morning, before the check: its
  // last answer no longer says Thursday, and the English side was counted as
  // left undone (2026-12-03).
  ck("the other way answered again this morning: still not behind",
     leftDueCards([{ ...habiter, last_review: iso(at(6, 8)), next_due_at: iso(at(9, 9)) }], { now: at(6, 9), direction: "mix" }) === false);
  const skipped = { ...habiter, last_review: iso(at(2, 8)), next_due_at: iso(at(5, 7)) };
  ck("the same word not studied at all on Thursday: behind",
     leftDueCards([skipped], { now: at(6, 9), direction: "mix" }) === true);
  ck("studying English → French, a word due only French side up isn't waiting",
     leftDueCards([{ ...skipped, en_next_due_at: iso(at(9, 7)), en_last_review: iso(at(4, 8)) }], { now: at(6, 9), direction: "en" }) === false);
  // A lesson switched off isn't dealt, so its due cards aren't left undone.
  // The app passes the cards it deals from (candidatesFrom, the same onCards).
  const lessonCard = { ...skipped, id: 2, front: "la maison", source: "lesson:lecon3#x" };
  const dealtFrom = (cards, lessonsOn) => cards.filter((c) => onCards(c, { scope: "all", lessonsOn, lessonIds: ["lecon3"] }));
  ck("a due card in a lesson switched off: not behind",
     leftDueCards(dealtFrom([habiter, lessonCard], new Set()), { now: at(6, 9), direction: "mix" }) === false);
  ck("and behind once that lesson is switched on",
     leftDueCards(dealtFrom([habiter, lessonCard], new Set(["lecon3"])), { now: at(6, 9), direction: "mix" }) === true);
  ck("a card due today isn't left over", leftDueCards([{ ...skipped, next_due_at: iso(at(6, 7)), en_next_due_at: iso(at(6, 7)) }], { now: at(6, 9) }) === false);
  ck("nothing about the cards is changed",
     habiter.en_next_due_at === iso(at(5, 7)) && habiter.next_due_at === iso(at(8, 9)) && skipped.next_due_at === iso(at(5, 7)));
}

console.log("\n  when a fit is tried");
{
  ck(`first at about 350 answers: not at ${FIRST_FIT - 1}`, FIRST_FIT === 350 && !fitDue({ answers: FIRST_FIT - 1 }));
  ck(`at ${FIRST_FIT}, the first time`, fitDue({ answers: FIRST_FIT }));
  const checkedAt = "2026-10-01T12:00:00Z";
  ck(`again only with ${REFIT_ANSWERS} more answers`, REFIT_ANSWERS === 50
     && !fitDue({ answers: 400 + REFIT_ANSWERS - 1, checkedAt, checkedAnswers: 400, now: Date.parse("2026-12-01") }));
  ck(`and ${REFIT_DAYS} days on`, REFIT_DAYS === 7
     && !fitDue({ answers: 600, checkedAt, checkedAnswers: 400, now: Date.parse("2026-10-07T12:00:00Z") }));
  ck("with both, again: every week for a student who studies", fitDue({ answers: 600, checkedAt, checkedAnswers: 400, now: Date.parse("2026-10-08T12:00:00Z") }));
  ck("the starting settings are 21 usable numbers", usableWeights(STARTING_WEIGHTS)?.length === 21);

  const fitted = STARTING_WEIGHTS.map((x) => x * 2);
  const mixed = withFirstGaps(fitted);
  ck("the first gaps are the numbers after a wrong and a right first answer", JSON.stringify(FIRST_GAP_WEIGHTS) === "[0,2]");
  ck("a first-gaps fit is the starting settings with only those two from the fit",
     mixed.every((x, i) => (FIRST_GAP_WEIGHTS.includes(i) ? x === fitted[i] : x === STARTING_WEIGHTS[i])), JSON.stringify(mixed));
  ck("which settings a student is on: the starting ones with no fit", settingsKind(null) === "start" && settingsKind({ weights: null }) === "start");
  ck("their own, for a fit from before first gaps were tried", settingsKind({ weights: fitted, fit_result: { adopted: true } }) === "own");
  ck("and the first gaps when the last fit used says so", settingsKind({ weights: mixed, fit_result: { inUse: "first-gaps" } }) === "first-gaps");
}

// ── Histories ───────────────────────────────────────────────────────────
console.log("\n  the answers a history is made of");
{
  const at = (d, h, m = 0) => new Date(2026, 9, d, h, m).toISOString();
  ck("9pm and 7:30am the next morning are one day apart in New York",
     studyDayNumber(Date.parse(at(5, 7, 30)), TZ) - studyDayNumber(Date.parse(at(4, 21)), TZ) === 1);
  ck("11:30pm and 12:30am are the same day", studyDayNumber(Date.parse(at(5, 0, 30)), TZ) === studyDayNumber(Date.parse(at(4, 23, 30)), TZ));
  const r = (card, dir, when, correct, extra = {}) => ({ card_id: card, direction: dir, answered_at: when, correct, counted: true, state_before: 2, ...extra });
  const rows = [
    r(1, "fr", at(3, 10), false, { state_before: 0 }),
    r(1, "fr", at(1, 10), true, { state_before: 0 }),     // before a reset
    r(1, "fr", at(2, 10), true),
    r(1, "fr", at(4, 10), true, { counted: false }),      // a retry: not FSRS's answer
    r(1, "fr", at(5, 10), true),
    r(1, "en", at(4, 21), true, { state_before: 0 }),
    r(2, "fr", at(2, 9), true, { state_before: 2, stability_before: 12, difficulty_before: 4, last_review_before: at(1, 9) }),
  ];
  const hs = buildHistories(rows);
  const h1 = hs.find((h) => h.key === "1:fr");
  ck("one history per card per way round", hs.length === 3, hs.map((h) => h.key).join(" "));
  ck("only the answers FSRS counted, in the order they were given",
     h1.answers.length === 2 && h1.answers[0].at === Date.parse(at(3, 10)), JSON.stringify(h1.answers));
  ck("after Reset all progress the history starts again at the card's first new answer", h1.fresh && !h1.answers[0].got);
  const h2 = hs.find((h) => h.key === "2:fr");
  ck("a card learned before answers were kept starts from its state then", !h2.fresh && h2.seed.stability === 12);
  const seqs = fittingSequences(hs, TZ);
  ck("the fitting sees only histories from a card's first answer", seqs.length === 1, JSON.stringify(seqs));
  ck("as right (3) and wrong (1), days apart", JSON.stringify(seqs[0].map((x) => [x.rating, x.deltaT])) === "[[1,0],[3,2]]", JSON.stringify(seqs[0]));
}

// ── A simulated student ─────────────────────────────────────────────────
// Studies every evening at 8:30pm or the next morning at 7:30am — the two
// sides of UTC's midnight — for 120 days: every card due, then 12 new ones.
// Their memory runs on FSRS with weights of its own (a faster forgetter than
// the starting settings assume); the app schedules them with whatever
// settings are in use, exactly as it does in the browser, and keeps the
// answers as card_reviews rows.
function rng(seed) {
  let a = seed;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const HIDDEN = [...STARTING_WEIGHTS];
HIDDEN[0] = 0.1; HIDDEN[2] = 1.2; HIDDEN[8] = 1.2; HIDDEN[20] = 0.4;
// A student like the owner on 2026-10-14: the starting settings are right
// about them except for the first gaps. A word they get right the first time
// lasts far longer than the starting settings assume, one they miss shorter.
const FIRST_GAPS_ONLY = [...STARTING_WEIGHTS];
FIRST_GAPS_ONLY[0] = 0.05; FIRST_GAPS_ONLY[2] = 8.4;
function simulate({ days = 120, newPerDay = 12, seed = 7, memory = HIDDEN } = {}) {
  const truth = makeScheduler({ weights: memory });
  const rand = rng(seed);
  const cards = [], reviews = [], hidden = new Map();
  let id = 1;
  const answer = (c, at) => {
    const before = { fsrs_state: c.fsrs_state, stability: c.stability, difficulty: c.difficulty, last_review: c.last_review };
    const h = hidden.get(c.id);
    const p = h.state === 0 ? 0.3 : truth.forgetting_curve((at - h.last_review.getTime()) / DAY, h.stability);
    const got = rand() < p;
    hidden.set(c.id, truth.next(h, new Date(at), got ? Rating.Good : Rating.Again).card);
    Object.assign(c, scheduleAnswer(c, got, at));
    reviews.push({
      id: `${c.id}-${reviews.length}`, user_id: "u1", card_id: c.id, direction: "fr", answered_at: new Date(at).toISOString(),
      correct: got, counted: true, state_before: before.fsrs_state, stability_before: before.stability,
      difficulty_before: before.difficulty, last_review_before: before.last_review,
    });
  };
  for (let d = 0; d < days; d++) {
    const at = new Date(2026, 5, 1 + d, d % 2 ? 20 : 7, 30).getTime();
    let t = at;
    for (const c of cards) if (Date.parse(c.next_due_at) <= endOfLocalDay(new Date(at))) answer(c, (t += 20000));
    for (let k = 0; k < newPerDay; k++) {
      const c = { id: id++, user_id: "u1", fsrs_state: 0, stability: null, difficulty: null, reps: 0, lapses: 0, next_due_at: null, last_review: null, last_answer_correct: null, en_fsrs_state: 0, en_last_review: null };
      cards.push(c);
      hidden.set(c.id, createEmptyCard(new Date(t)));
      answer(c, (t += 20000));
    }
  }
  return { cards, reviews };
}

// The database, as fitUser reads and writes it. `es`: the Spanish deck's
// tables (migration_020) and settings (migration_041), `noTable` there
// being the database before migration_041.
function standIn({ cards, reviews, settings = [], noTable = false, es = null }) {
  const tables = {
    user_cards: cards, card_reviews: reviews, fsrs_settings: settings,
    es_user_cards: es?.cards || [], es_card_reviews: es?.reviews || [], es_fsrs_settings: es?.settings || [],
  };
  const calls = { rpc: 0, upserts: [], fns: [], tables: new Set() };
  const query = (name) => {
    calls.tables.add(name);
    const filters = [];
    let order = [];
    const run = () => {
      let rows = tables[name].filter((r) => filters.every(([k, v]) => r[k] === v));
      for (const [k, asc] of [...order].reverse()) rows = [...rows].sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * (asc ? 1 : -1));
      return rows;
    };
    const q = {
      select: () => q,
      eq: (k, v) => { filters.push([k, v]); return q; },
      order: (k, o = {}) => { order.push([k, o.ascending !== false]); return q; },
      range: async (a, b) => ({ data: run().slice(a, b + 1).map((r) => ({ ...r })), error: null }),
      maybeSingle: async () => (noTable && name === "fsrs_settings") || (es?.noTable && name === "es_fsrs_settings")
        ? { data: null, error: { code: "PGRST205", message: "Could not find the table" } }
        : { data: run()[0] ? { ...run()[0] } : null, error: null },
      upsert: async (row) => {
        calls.upserts.push({ table: name, ...row });
        const i = tables[name].findIndex((r) => r.user_id === row.user_id);
        if (i >= 0) tables[name][i] = { ...tables[name][i], ...row }; else tables[name].push({ ...row });
        return { error: null };
      },
    };
    return q;
  };
  return {
    tables, calls,
    from: query,
    // As migration_012's function: stability and difficulty only, and only
    // where the card's last answer is still the one the estimate came from.
    rpc: async (fn, { p_user_id, p_rows }) => {
      calls.rpc++;
      calls.fns.push(fn);
      // migration_041's function writes to the Spanish cards.
      const deck = fn === "apply_es_memory_estimates" ? tables.es_user_cards : cards;
      let n = 0;
      for (const x of p_rows) {
        const c = deck.find((r) => r.id === x.id && r.user_id === p_user_id);
        if (!c) continue;
        const last = x.direction === "en" ? c.en_last_review : c.last_review;
        if (!last || Date.parse(last) !== Date.parse(x.last_review)) continue;
        if (x.direction === "en") Object.assign(c, { en_stability: x.stability, en_difficulty: x.difficulty });
        else Object.assign(c, { stability: x.stability, difficulty: x.difficulty });
        n++;
      }
      return { data: n, error: null };
    },
  };
}

console.log("\n  a card's estimate, worked out again from its answers");
{
  applySettings({});
  const { cards, reviews } = simulate({ days: 30, newPerDay: 5, seed: 3 });
  const hs = buildHistories(reviews);
  let same = 0, n = 0, worst = 0;
  for (const h of hs) {
    const c = cards.find((x) => x.id === h.cardId);
    const e = replayHistory(h, { sched: live, timeZone: TZ });
    n++;
    const diff = Math.abs(e.stability - c.stability) / c.stability;
    worst = Math.max(worst, diff);
    // The app keeps both in single precision, as the database does
    // (fromFsrsCard): a replay agrees to that precision.
    if (diff < 1e-5 && Math.abs(e.difficulty - c.difficulty) < 1e-5 * Math.max(1, c.difficulty)) same++;
  }
  ck("replaying a card's answers gives exactly what the app scheduled, answer by answer", same === n && n > 50, `${same} of ${n}, worst ${worst}`);
}

console.log("\n  the repeat after a miss, in the fitting and the replay (2026-10-14)");
{
  applySettings({});
  const at = (d, h, m = 0) => Date.parse(new Date(2026, 9, d, h, m).toISOString());
  const row = (id, ms, correct, state_before) => ({ id, card_id: 9, direction: "fr", answered_at: new Date(ms).toISOString(), correct, counted: true, state_before });
  const rows = [row("a", at(15, 10), false, 0), row("b", at(15, 10, 20), true, 2), row("c", at(16, 18), true, 2)];
  const [h] = buildHistories(rows);
  const seq = fittingSequences([h], TZ);
  ck("the fitting sees the counted repeat, the same day as the miss", JSON.stringify(seq[0].map((x) => [x.rating, x.deltaT])) === "[[1,0],[3,0],[3,1]]", JSON.stringify(seq[0]));
  let side = { fsrs_state: 0 };
  for (const r of rows) side = scheduleAnswer(side, r.correct, Date.parse(r.answered_at), live);
  const e = replayHistory(h, { sched: live, timeZone: TZ });
  ck("a card's answers replayed, repeat included, give what the app scheduled",
     Math.abs(e.stability - side.stability) < 1e-5 * side.stability && Math.abs(e.difficulty - side.difficulty) < 1e-5 * side.difficulty,
     `${e.stability} vs ${side.stability}`);
}

console.log("\n  the gap the fitting counts is the one the app scored (2026-12-19)");
{
  const row = (id, iso, extra = {}) => ({ id, card_id: 9, direction: "fr", answered_at: iso, correct: true, counted: true, state_before: 2, ...extra });
  const gaps = (rows, zone = "America/New_York") => fittingSequences(buildHistories(rows), zone)[0].map((x) => x.deltaT).join();
  const first = row("a", "2026-10-01T15:00:00Z", { state_before: 0 });
  const third = (extra) => row("b", "2026-10-11T15:00:00Z", extra);
  ck("ten days after the last answer is ten days", gaps([first, third({ last_review_before: "2026-10-01T15:00:00Z" })]) === "0,10");
  ck("a practice answer in between counts as seeing the card: four days, not ten", gaps([first, third({ last_review_before: "2026-10-07T15:00:00Z" })]) === "0,4",
     gaps([first, third({ last_review_before: "2026-10-07T15:00:00Z" })]));
  // 1 October 21:00 in Paris, then 3 October 00:30 there: one study day apart
  // in Paris (a day ends at 4am), whatever zone the student is in now.
  const paris = [row("a", "2026-10-01T19:00:00Z", { state_before: 0, time_zone: "Europe/Paris" }), row("b", "2026-10-02T22:30:00Z", { time_zone: "Europe/Paris", last_review_before: "2026-10-01T19:00:00Z" })];
  ck("days are counted in the zone the answer was given in, not today's", gaps(paris, "Asia/Tokyo") === "0,1" && gaps(paris, "America/New_York") === "0,1", `${gaps(paris, "Asia/Tokyo")} / ${gaps(paris)}`);
  const noZone = paris.map(({ time_zone, ...r }) => r);
  ck("  and in today's zone only where an old answer kept none", gaps(noZone, "Asia/Tokyo") !== gaps(paris, "Asia/Tokyo") || gaps(noZone, "Europe/Paris") === "0,1");
}

console.log("\n  the server: waiting, fitting, keeping, and never moving a due date");
{
  applySettings({});
  const small = simulate({ days: 5, newPerDay: 10, seed: 11 });
  const db = standIn(small);
  const dues = new Map(small.cards.map((c) => [c.id, c.next_due_at]));
  const first = await fitUser({ admin: db, userId: "u1", timeZone: TZ, optimizer: binding });
  ck(`under ${FIRST_FIT} answers: waiting, and no fit tried`, first.status === "waiting" && first.answers < FIRST_FIT && !db.tables.fsrs_settings[0]?.weights, JSON.stringify(first));
  ck("but a first visit brings every card's estimate in line with the starting settings",
     first.recomputed > 0 && db.tables.fsrs_settings[0]?.computed_with === `start:${STARTING_VERSION}`, JSON.stringify(first));
  ck("without moving a single due date", small.cards.every((c) => c.next_due_at === dues.get(c.id)));
  const again = await fitUser({ admin: db, userId: "u1", timeZone: TZ, optimizer: binding });
  ck("a second visit the same day does nothing", again.recomputed === 0 && again.status === "waiting", JSON.stringify(again));

  const big = simulate({ days: 120, newPerDay: 12, seed: 5 });
  const bigDues = new Map(big.cards.map((c) => [c.id, c.next_due_at]));
  // One card answered after its answers were read: its row has moved on.
  const moved = big.cards[10];
  moved.last_review = new Date(Date.parse(moved.last_review) + 3 * DAY).toISOString();
  const movedS = moved.stability;
  const db2 = standIn(big);
  const fit = await fitUser({ admin: db2, userId: "u1", timeZone: TZ, optimizer: binding });
  const row = db2.tables.fsrs_settings[0];
  ck(`at ${FIRST_FIT}+ answers a fit is tried`, fit.answers >= FIRST_FIT && !!fit.fit, JSON.stringify(fit.fit));
  ck("and used, because it predicts the student's latest answers better than the starting settings",
     fit.status === "fitted" && Math.min(fit.fit.lossFitted, fit.fit.lossFirstGaps) < fit.fit.lossInUse && usableWeights(row.weights)?.length === 21, JSON.stringify(fit.fit));
  ck("both kinds were tried, and the one in use is the one that predicted better",
     Number.isFinite(fit.fit.lossFirstGaps) && fit.fit.kind === (fit.fit.lossFirstGaps <= fit.fit.lossFitted ? "first-gaps" : "own")
     && row.fit_result.inUse === fit.fit.kind && settingsKind(row) === fit.fit.kind, JSON.stringify(fit.fit));
  ck("a student who forgets differently all round gets every number fitted", fit.fit.kind === "own", JSON.stringify(fit.fit));
  ck("every card's estimate is worked out again under the student's own settings", fit.recomputed > 100 && row.computed_with === `fit:${row.fitted_at}`, `${fit.recomputed}`);
  const mine = makeScheduler({ weights: row.weights });
  const h = buildHistories(big.reviews).find((x) => x.cardId === big.cards[3].id);
  ck("an estimate is the card's own answers played through those settings",
     Math.abs(replayHistory(h, { sched: mine, timeZone: TZ }).stability - big.cards[3].stability) < 1e-3 * big.cards[3].stability);
  ck("no due date moved", big.cards.every((c) => c.next_due_at === bigDues.get(c.id)));
  ck("and a card answered meanwhile is left alone", moved.stability === movedS);

  // A student the starting settings are right about but for the first gaps,
  // and a fit that gets the first gaps right but the rest badly wrong: only
  // the first gaps are taken.
  const owner = simulate({ days: 60, newPerDay: 12, seed: 13, memory: FIRST_GAPS_ONLY });
  const offElsewhere = { ...binding, computeParameters: async () => { const w = [...FIRST_GAPS_ONLY]; w[8] = 0.2; w[20] = 0.6; return w; } };
  const db4 = standIn(owner);
  const gaps = await fitUser({ admin: db4, userId: "u1", timeZone: TZ, optimizer: offElsewhere });
  const row4 = db4.tables.fsrs_settings[0];
  ck("a fit right only about the first gaps: just those are used",
     gaps.status === "fitted" && gaps.fit.kind === "first-gaps" && gaps.fit.lossFirstGaps < gaps.fit.lossInUse && gaps.fit.lossFirstGaps < gaps.fit.lossFitted,
     JSON.stringify(gaps.fit));
  ck("the settings in use are the starting ones with the student's two first-gap numbers",
     row4.weights.every((x, i) => (FIRST_GAP_WEIGHTS.includes(i) ? x === FIRST_GAPS_ONLY[i] : x === STARTING_WEIGHTS[i])), JSON.stringify(row4.weights));
  ck("and the settings window can say so", settingsKind(row4) === "first-gaps" && row4.fit_result.inUse === "first-gaps");
  const sched4 = makeScheduler({ weights: row4.weights, retention: 0.86 });
  const firstGap = (got) => sched4.next_interval(sched4.next(createEmptyCard(new Date(2026, 9, 15)), new Date(2026, 9, 15), got ? Rating.Good : Rating.Again).card.stability, 0);
  // 8.4 days' memory at an 86% target is about 14 days, give or take FSRS's spread.
  ck("a word right the first time now waits about two weeks, not six days", firstGap(true) >= 12 && firstGap(true) <= 17, `${firstGap(true)} days`);
  ck("a word missed the first time still comes back the next day", firstGap(false) === 1, `${firstGap(false)} days`);
  const later = await fitUser({ admin: db4, userId: "u1", timeZone: TZ, optimizer: offElsewhere, now: Date.now() + 2 * DAY });
  ck("two days on, nothing is tried again: a week has to pass", later.status === "up-to-date" && !later.fit, JSON.stringify(later));

  // A fit that predicts worse is not used.
  const worse = { ...binding, computeParameters: async () => { const w = [...STARTING_WEIGHTS]; w[0] = w[1] = w[2] = w[3] = 90; return w; } };
  const db3 = standIn(simulate({ days: 120, newPerDay: 12, seed: 9 }));
  const kept = await fitUser({ admin: db3, userId: "u1", timeZone: TZ, optimizer: worse });
  ck("a fit that predicts the latest answers worse is not used, in either kind",
     kept.status === "kept" && !db3.tables.fsrs_settings[0].weights && kept.fit.lossFitted > kept.fit.lossInUse && kept.fit.lossFirstGaps > kept.fit.lossInUse,
     JSON.stringify(kept.fit));
  ck("the student stays on the starting settings, and that is kept with the result",
     db3.tables.fsrs_settings[0].fit_result.inUse === "start" && settingsKind(db3.tables.fsrs_settings[0]) === "start");
  ck(`and the next try waits for ${REFIT_ANSWERS} more answers and a week`,
     db3.tables.fsrs_settings[0].fit_checked_answers === kept.answers && !!db3.tables.fsrs_settings[0].fit_checked_at);

  const none = await fitUser({ admin: standIn({ ...small, noTable: true }), userId: "u1", timeZone: TZ, optimizer: binding });
  ck("before migration_012 is run, nothing is done", none.status === "not-set-up", JSON.stringify(none));
}

console.log("\n  Spanish settings of their own, fitted from Spanish answers (2026-12-01)");
{
  applySettings({});
  const { spanishStart, SETTINGS_TABLE } = await import("../../src/lib/fsrsSettings.js");
  // The French settings in use: a first-gaps fit, Automatic eased to 85%,
  // French study days on record.
  const frWeights = withFirstGaps(STARTING_WEIGHTS.map((x, i) => (i === 2 ? 8 : x)));
  const fitted = new Date(Date.now() - 40 * DAY).toISOString();
  const french = { user_id: "u1", weights: frWeights, fitted_at: fitted, fitted_answers: 800, fit_checked_at: fitted, fit_checked_answers: 800,
    fit_result: { adopted: true, kind: "first-gaps", inUse: "first-gaps" }, computed_with: `fit:${fitted}`, target_mode: "auto", target: 0.85,
    target_changed_at: fitted, days: [{ date: "2026-11-30", behind: true }] };
  const start = spanishStart(french);
  ck("Spanish starts on the French settings as they are: their numbers, what they are, and the target",
     JSON.stringify(start.weights) === JSON.stringify(frWeights) && settingsKind(start) === "first-gaps" && start.computed_with === null &&
     start.target_mode === "auto" && start.target === 0.85 && start.fitted_at === fitted, JSON.stringify(start));
  ck("but not the French fit's record or the French study days",
     start.fit_checked_at === undefined && start.fit_checked_answers === undefined && start.days === undefined);
  ck("no French settings: no start", spanishStart(null) === null);
  ck("each language's settings are in a table of its own", SETTINGS_TABLE.fr === "fsrs_settings" && SETTINGS_TABLE.es === "es_fsrs_settings");

  // A student with plenty of Spanish answers and only a few French ones.
  const esSim = simulate({ days: 120, newPerDay: 12, seed: 5 });
  const frSim = simulate({ days: 3, newPerDay: 5, seed: 2 });
  const esDues = new Map(esSim.cards.map((c) => [c.id, c.next_due_at]));
  const frBefore = JSON.stringify(frSim.cards);
  const db = standIn({ ...frSim, settings: [{ ...french }], es: { cards: esSim.cards, reviews: esSim.reviews } });
  const out = await fitUser({ admin: db, userId: "u1", timeZone: TZ, optimizer: binding, course: "es" });
  const esRow = db.tables.es_fsrs_settings[0];
  ck(`fitted from the Spanish answers (${FIRST_FIT}+), not the French ones`,
     out.answers >= FIRST_FIT && out.answers === fittingSequences(buildHistories(esSim.reviews.filter((r) => r.counted)), TZ).reduce((n, q) => n + q.length, 0) && !!out.fit, JSON.stringify(out.fit));
  ck("tested on the newest fifth of all the Spanish answers, against the French numbers Spanish was spaced with, though they were fitted later",
     out.fit.testAnswers > 0 && out.fit.trainAnswers === Math.floor((out.fit.trainAnswers + out.fit.testAnswers) * 0.8) && Number.isFinite(out.fit.lossInUse), JSON.stringify(out.fit));
  ck("kept in es_fsrs_settings, with the start it was worked out from",
     !!esRow && esRow.target === 0.85 && esRow.target_mode === "auto" && !!esRow.fit_checked_at && esRow.fit_checked_answers === out.answers && !("days" in esRow && esRow.days?.length), JSON.stringify(esRow).slice(0, 300));
  ck("Spanish estimates are written to the Spanish cards only, and no due date moves",
     (out.recomputed === 0 || db.calls.fns.every((f) => f === "apply_es_memory_estimates")) && esSim.cards.every((c) => c.next_due_at === esDues.get(c.id)), db.calls.fns.join());
  ck("the French settings, cards and answers are untouched",
     JSON.stringify(db.tables.fsrs_settings[0]) === JSON.stringify(french) && JSON.stringify(frSim.cards) === frBefore && !db.calls.upserts.some((u) => u.table === "fsrs_settings"));
  ck("read from the Spanish tables", ["es_card_reviews", "es_fsrs_settings"].every((t) => db.calls.tables.has(t)), [...db.calls.tables].join());

  // Kept: Spanish answers the French settings already predict well.
  const worse = { ...binding, computeParameters: async () => { const w = [...STARTING_WEIGHTS]; w[0] = w[1] = w[2] = w[3] = 90; return w; } };
  const db2 = standIn({ ...frSim, settings: [{ ...french }], es: { cards: esSim.cards, reviews: esSim.reviews } });
  const kept = await fitUser({ admin: db2, userId: "u1", timeZone: TZ, optimizer: worse, course: "es" });
  const row2 = db2.tables.es_fsrs_settings[0];
  ck("a Spanish fit that predicts worse isn't used: Spanish stays on the French numbers, and says what they are and where from",
     kept.status === "kept" && JSON.stringify(row2.weights) === JSON.stringify(frWeights) && settingsKind(row2) === "first-gaps" &&
     row2.fit_result.inUse === "first-gaps" && row2.fit_result.from === "fr" && kept.fit.testAnswers > 0, JSON.stringify(row2.fit_result));
  // The French fit worked out the French cards only, so Spanish cards answered
  // before it hold estimates from the earlier numbers (code review, 2026-12-03).
  ck("the Spanish estimates are worked out once with the numbers in use, on the Spanish cards only, and no due date moves",
     kept.recomputed > 0 && db2.calls.fns.every((f) => f === "apply_es_memory_estimates") && row2.computed_with === `fit:${fitted}` &&
     esSim.cards.every((c) => c.next_due_at === esDues.get(c.id)), `${kept.recomputed} ${row2.computed_with}`);
  const again = await fitUser({ admin: db2, userId: "u1", timeZone: TZ, optimizer: worse, course: "es", now: Date.now() + DAY });
  ck("and not again the next day", again.recomputed === 0, `${again.recomputed}`);
  ck("a day later nothing is tried again: Spanish waits a week and 50 answers, as French does", again.status === "up-to-date" && !again.fit, JSON.stringify(again));

  const before = await fitUser({ admin: standIn({ ...frSim, settings: [{ ...french }], es: { cards: esSim.cards, reviews: esSim.reviews, noTable: true } }), userId: "u1", timeZone: TZ, optimizer: binding, course: "es" });
  ck("before migration_041, Spanish does nothing and keeps the French settings", before.status === "not-set-up", JSON.stringify(before));
  const frOnly = await fitUser({ admin: standIn({ ...frSim, settings: [{ ...french }], es: { cards: esSim.cards, reviews: esSim.reviews } }), userId: "u1", timeZone: TZ, optimizer: binding });
  ck("French is still fitted from French answers alone", frOnly.answers < FIRST_FIT && frOnly.answers > 0, JSON.stringify(frOnly));
}

applySettings({});
ck.done();
