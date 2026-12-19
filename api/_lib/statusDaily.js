// The status check on every student (2026-10-06).
//
// The checks (src/lib/statusChecks.js; nine then, eleven since the two of the
// deck, fourteen since the first gaps, own settings and one way a day of 2026-10-14) used to
// run only on the admin's own record, in the admin's browser,
// while the app was open. Here they run on
// the server on every student who has answered anything, with the service
// role:
//
//   once a day, from /api/cahier-daily's second schedule (vercel.json), and
//   the results kept in status_reports (migration_015);
//
//   by the daily run, and by the flashcards check (scripts/status-check.mjs
//   --everyone --record).
//
// The flashcards check on the owner's Mac (scripts/status-check.mjs --everyone)
// runs the same checks, read-only, and reads the kept reports.
//
// Since 2026-10-06 the daily run first asks Claude about cards in study that
// look alike and haven't been judged yet (judgeLookalikes, below), keeps its
// verdicts in card_pairs (migration_016), and only then runs the checks, so
// "No card is in your deck twice" judges with them. The owner: "make sure the
// evaluation harness is catching this properly". The question is the one
// every card-writer asks (api/_lib/sameCardQuestion.js), capped per student
// per day (LOOKALIKES_PER_DAY); what isn't asked waits for the next morning,
// and the report says how many. No button anywhere starts it.
//
// Since 2026-10-09 the daily run also puts away one copy of each pair Claude
// judged one card (putAwayRepeats, below): the owner said yes to "put away
// the newer copy and keep the copy with the student's answers". Nothing here
// writes anything but status_reports, those verdicts and those put-away
// copies, and only from the daily run: the flashcards check on the Mac and
// "Check everyone now" only read.

import { runStatusChecks, lookalikes, LOOKALIKES_PER_DAY } from "../../src/lib/statusChecks.js";
import { lessonRank } from "../../src/data/lessons/index.js";
import { SPANISH } from "../../src/data/lessons/es/index.js";

// The Spanish module's deck (migration_020, 2026-10-22): the same checks on
// es_card_reviews, es_user_cards and es_dealt_sets, so Spanish is checked as
// French is (owner: "logged in the spanish module just as they are for the
// french module"). The owner's corrections are each language's own
// (es_parse_corrections, migration_021), and so are Claude's verdicts on
// look-alikes: card_pairs for French cards, es_card_pairs for Spanish ones
// (migration_040, 2026-12-01, when the daily run began checking every Spanish
// deck as it checks every French one: the owner, "same evaluation
// frameworks").
const TABLES = {
  fr: { answers: "card_reviews", cards: "user_cards", deals: "dealt_sets", corrections: "parse_corrections", pairs: "card_pairs" },
  es: { answers: "es_card_reviews", cards: "es_user_cards", deals: "es_dealt_sets", corrections: "es_parse_corrections", pairs: "es_card_pairs" },
};
export const tablesFor = (course) => TABLES[course] || TABLES.fr;
export const COURSES_CHECKED = ["fr", "es"];
import { missingTable } from "../../src/lib/dealLog.js";
import { SETTINGS_TABLE, spanishStart } from "../../src/lib/fsrsSettings.js";
import { archivedSource, isArchived } from "../../src/lib/archive.js";
import { DIRECTIONS, sideOf, sideColumns } from "../../src/lib/directions.js";
import { listParts } from "../../src/lib/sameCard.js";
import { lessonIdOf } from "../../src/lib/lessonSource.js";
import { askSameCard, SAME_CARD_VERSION, SAME_CARD_MODEL } from "./sameCardQuestion.js";

// The daily run's schedule in vercel.json. Vercel sends it with the request
// (x-vercel-cron-schedule), which is how /api/cahier-daily tells this run
// from the cahier one.
export const STATUS_SCHEDULE = "0 14 * * *";

const PAGE = 1000;

// A thousand rows at a time, each page starting after the last id read. Pages
// counted by position (range) shifted when the student answered a card while
// they were being read, so a row was read twice or missed.
async function readAll(db, table, userId) {
  const out = [];
  for (;;) {
    let page = db.from(table).select("*").eq("user_id", userId);
    if (out.length) page = page.gt("id", out[out.length - 1].id);
    const { data, error } = await page.order("id", { ascending: true }).limit(PAGE);
    if (error) return { error };
    out.push(...(data || []));
    if (!data || data.length < PAGE) return { data: out };
  }
}

// Every account, from Supabase's list of users.
export async function listStudents(db) {
  const out = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    const users = data?.users || [];
    out.push(...users.map((u) => ({ id: u.id, email: (u.email || "").toLowerCase() })));
    if (users.length < 200) break;
  }
  return out;
}

// One student's record: what the checks read. Null when they have never
// answered a card: there is nothing to judge. Claude's verdicts and the
// owner's corrections are read too; either one unreadable leaves the check
// that needs it waiting rather than failing the student's whole report, and
// card_pairs missing is the database before migration_016, es_card_pairs
// missing the database before migration_040.
// The settings a deck is spaced with (lib/fsrsSettings.js): French ones from
// fsrs_settings; Spanish ones from es_fsrs_settings (migration_041), or the
// start they take from the French row before their first is written
// (`settingsFrom` "start"), or the French row itself before migration_041
// ("shared").
async function settingsOf(db, userId, course) {
  const read = (table) => db.from(table).select("*").eq("user_id", userId).maybeSingle();
  const fr = await read(SETTINGS_TABLE.fr);
  const french = fr.error ? null : fr.data;
  if (course !== "es") return { settings: french, settingsFrom: "own" };
  const es = await read(SETTINGS_TABLE.es);
  if (es.error) return missingTable(es.error) ? { settings: french, settingsFrom: "shared" } : { settings: null, settingsFrom: "own" };
  if (es.data) return { settings: es.data, settingsFrom: "own" };
  return { settings: spanishStart(french), settingsFrom: "start" };
}

export async function loadStudent(db, student, { course = "fr" } = {}) {
  const t = tablesFor(course);
  const [answers, cards, deals, settings, pairs, corrections] = await Promise.all([
    readAll(db, t.answers, student.id),
    readAll(db, t.cards, student.id),
    readAll(db, t.deals, student.id),
    settingsOf(db, student.id, course),
    readAll(db, t.pairs, student.id),
    readAll(db, t.corrections, student.id),
  ]);
  const failed = answers.error || cards.error || (deals.error && !missingTable(deals.error) ? deals.error : null);
  if (failed) return { student, error: failed.message || String(failed) };
  if (!answers.data.length) return null;
  return {
    student,
    answers: answers.data,
    cards: cards.data,
    deals: deals.error ? [] : deals.data,
    dealsTable: !deals.error,
    settings: settings.settings,
    settingsFrom: settings.settingsFrom,
    pairs: pairs.error ? null : pairs.data,
    pairsTable: !missingTable(pairs.error),
    corrections: corrections.error ? null : corrections.data,
    judging: null,
    course,
  };
}

// The time zone rows saved without one are read in: the student's latest, from
// the answer answered last (answers are in id order, which is random).
export function latestZoneOf(answers) {
  return answers.reduce((best, r) => (r.time_zone && (!best || Date.parse(r.answered_at) >= Date.parse(best.answered_at)) ? r : best), null)?.time_zone || null;
}

// The checks on a loaded record, as the report kept for it. `examples`: how
// many lines of each check to keep (the checks' own default when left out);
// the flashcards check on the Mac asks for all, so none goes unraised.
export function reportFor(rec, { now = Date.now(), examples, rulesFrom } = {}) {
  const { student } = rec;
  const course = rec.course === "es" ? "es" : "fr";
  if (rec.error) return { user_id: student.id, user_email: student.email, course, ok: false, error: rec.error };
  // Rows saved without a time zone are read in the student's latest one.
    const latestZone = latestZoneOf(rec.answers);
  const report = runStatusChecks({
    answers: rec.answers,
    cards: rec.cards,
    deals: rec.deals,
    dealsTable: rec.dealsTable,
    settings: rec.settings,
    settingsFrom: rec.settingsFrom,
    pairs: rec.pairs,
    pairsTable: rec.pairsTable,
    corrections: rec.corrections,
    timeZone: latestZone,
    rulesFrom,
    lessonRank: rec.course === "es" ? SPANISH.lessonRank : lessonRank,
    course: rec.course || "fr",
    now,
    ...(examples != null ? { examples } : {}),
  });
  if (rec.judging) report.judging = rec.judging;
  return {
    user_id: student.id,
    user_email: student.email,
    course,
    checked_at: report.checkedAt,
    ok: report.ok,
    failing: report.failing,
    answers: report.answers,
    report,
    error: null,
  };
}

// Everyone. One student's failure is theirs alone.
//
// `judge` is given only by the daily run: { apiKey, startBy, deadline, cap,
// ask }. Every student's look-alikes not yet judged go to Claude together, up
// to `cap` a student (the newest cards first), in the pooled calls
// askSameCard makes, before any check is run. Nothing starts after `startBy`,
// and no call runs past `deadline` (times in ms), so the run still has time
// to keep the verdicts and check everyone. With `judge`, the copies Claude
// judged one card are then put away (putAwayRepeats). `examples` as for
// reportFor.
// `only`: a Set of emails to check and no one else (the flashcards check of the
// test app, scripts/status-check.mjs --test-app).
//
// `course` "es" checks the Spanish decks instead (2026-10-22), and since
// 2026-12-01 puts their look-alikes to Claude as `judge` does for French.
export async function checkEveryone(db, { now = Date.now(), judge = null, examples, only = null, rulesFrom, course = "fr" } = {}) {
  const loaded = [];
  for (const student of await listStudents(db)) {
    if (only && !only.has(student.email) && !only.has(student.id)) continue;
    try {
      const rec = await loadStudent(db, student, { course });
      if (rec) loaded.push(rec);
    } catch (e) {
      loaded.push({ student, error: e.message || String(e) });
    }
  }
  if (judge) {
    await judgeLookalikes(db, loaded.filter((r) => !r.error), judge);
    await putAwayRepeats(db, loaded.filter((r) => !r.error));
  }
  return loaded.map((rec) => {
    try {
      return reportFor(rec, { now, examples, rulesFrom });
    } catch (e) {
      return { user_id: rec.student.id, user_email: rec.student.email, course: rec.course === "es" ? "es" : "fr", ok: false, error: e.message || String(e) };
    }
  });
}

// Claude's verdict on look-alike cards in study it hasn't judged: asked,
// kept in card_pairs, or es_card_pairs for a Spanish deck (source "check"),
// and added to each record so its checks judge with them. The records are
// all of one course: Claude is asked about them in that language. Sets
// `rec.judging` on every record it is given:
//   { asked, answered, same, left, error }  or  { asked: 0, left, skipped }
// `left` is what waits for tomorrow. A call that fails or runs out of time
// leaves its pairs unjudged, to be asked again the next morning; nothing is
// decided on a guess.
export async function judgeLookalikes(db, recs, { apiKey, startBy = Infinity, deadline, cap = LOOKALIKES_PER_DAY, ask = askSameCard } = {}) {
  const asking = [];
  const language = recs.some((r) => r.course === "es") ? "es" : "fr";
  for (const rec of recs) {
    if (!rec.pairsTable) { rec.judging = { asked: 0, left: 0, skipped: `waiting for the database update (${rec.course === "es" ? "migration_040" : "migration_016"})` }; continue; }
    if (!rec.pairs) { rec.judging = { asked: 0, left: 0, skipped: "Claude's earlier verdicts couldn't be read" }; continue; }
    const { unjudged } = lookalikes({ cards: rec.cards, pairs: rec.pairs, language });
    const chosen = unjudged.slice(0, Math.max(0, cap));
    rec.judging = { asked: chosen.length, answered: 0, same: 0, left: unjudged.length, error: null };
    for (const pair of chosen) asking.push({ rec, pair });
  }
  if (!asking.length) return;
  if (Date.now() > startBy) {
    for (const rec of new Set(asking.map((x) => x.rec))) rec.judging = { asked: 0, left: rec.judging.left, skipped: "no time left this morning" };
    return;
  }
  let verdicts = asking.map(() => null);
  let failure = null;
  try {
    const got = await ask({
      apiKey,
      pairs: asking.map(({ pair: { a, b } }) => ({ a: { front: a.front, back: a.back }, b: { front: b.front, back: b.back } })),
      deadline,
      language,
    });
    if (Array.isArray(got)) verdicts = asking.map((_, i) => got[i] ?? null);
  } catch (e) {
    failure = e?.message || String(e);
  }
  const at = new Date().toISOString();
  for (const rec of new Set(asking.map((x) => x.rec))) {
    const rows = [];
    asking.forEach(({ rec: r, pair: { a, b } }, i) => {
      const verdict = verdicts[i];
      if (r !== rec || (verdict !== "same" && verdict !== "different")) return;
      rows.push({
        user_id: rec.student.id, card_a: a.id, card_b: b.id,
        a_front: a.front, a_back: a.back, b_front: b.front, b_back: b.back,
        verdict, version: SAME_CARD_VERSION, model: SAME_CARD_MODEL, source: "check",
      });
    });
    const j = rec.judging;
    const unanswered = j.asked - rows.length;
    if (rows.length) {
      const { error } = await db.from(tablesFor(rec.course).pairs).insert(rows);
      if (error) {
        j.error = `Claude's verdicts couldn't be kept: ${error.message}`;
        continue;
      }
      rec.pairs.push(...rows.map((row) => ({ ...row, asked_at: at })));
    }
    j.answered = rows.length;
    j.same = rows.filter((row) => row.verdict === "same").length;
    j.left -= rows.length;
    if (unanswered) {
      j.error = failure
        ? `Claude couldn't be asked about ${unanswered}: ${failure}`
        : `No answer about ${unanswered}: a call failed or ran out of time`;
    }
  }
}

// One copy of each pair Claude judged one card, put away (2026-10-09). The
// copy kept is the one with the student's answers. When neither has any: a
// list card over the card that is one of its items ("énervé / fâché" over
// "énervé"), so no word leaves study; then a lesson card over the student's
// own, so the lesson stays whole, as the 2026-10-06 clean-up chose; then the
// older. Both stay, and the check goes on naming them, when both have answers
// (putting either away would hide answers the student gave) or when the copy
// without answers is the list card (putting it away would take its other
// words out of study). The copy put
// away is archived as a repeat of the kept one (archived_reason "duplicate",
// merged_into), which keeps its row, schedule, answers and class dates, and
// keeps it out of study whatever a lesson or a later class brings
// (src/lib/lessonSync.js, src/lib/cardMatch.js). A card is touched once a
// morning: a third copy waits for the next. The deck was read minutes before, so
// both copies are looked at again: the one put away must still be unanswered
// as it is archived, and the one kept still in study, or the pair waits for the
// next morning. Adds to each record's `judging`
// { putAway, keptBoth } and, if a write failed, `putAwayError`.
const answeredCard = (row, answeredIds) =>
  answeredIds.has(String(row.id)) || DIRECTIONS.some((d) => { const s = sideOf(row, d); return s.fsrs_state !== 0 || s.reps > 0; });
const isList = (row) => listParts(row).length >= 2;
const isLessonCard = (row) => !!lessonIdOf(row);
// Of two copies neither of which has answers, `older` first: whether to keep
// the older.
const keepOlder = (older, newer) =>
  isList(older) !== isList(newer) ? isList(older)
    : isLessonCard(older) !== isLessonCard(newer) ? isLessonCard(older)
    : true;

const UNANSWERED = DIRECTIONS.flatMap((d) => Object.keys(sideColumns({ fsrs_state: 0, reps: 0 }, d)));

export async function putAwayRepeats(db, recs, { at = new Date().toISOString() } = {}) {
  for (const rec of recs) {
    if (!rec.pairsTable || !rec.pairs) continue;
    const { same } = lookalikes({ cards: rec.cards, pairs: rec.pairs, language: rec.course === "es" ? "es" : "fr" });
    const answeredIds = new Set((rec.answers || []).map((r) => String(r.card_id)));
    const touched = new Set();
    let putAway = 0, keptBoth = 0, failed = null;
    for (const { a, b } of same) {
      if (touched.has(String(a.id)) || touched.has(String(b.id))) continue;
      const hasA = answeredCard(a, answeredIds), hasB = answeredCard(b, answeredIds);
      if (hasA && hasB) { keptBoth++; continue; }
      const [keep, drop] = hasA ? [a, b] : hasB ? [b, a] : keepOlder(a, b) ? [a, b] : [b, a];
      if (isList(drop) && !isList(keep)) { keptBoth++; continue; }
      if (isArchived(drop)) continue;
      const cards = () => db.from(tablesFor(rec.course).cards);
      const now = await cards().select("id, source").eq("id", keep.id).eq("user_id", rec.student.id);
      if (now.error) { failed = now.error.message; break; }
      if (!now.data?.length || isArchived(now.data[0])) continue;
      const patch = { source: archivedSource(drop.source), archived_reason: "duplicate", archived_at: at, merged_into: keep.id };
      const update = (p) => UNANSWERED.reduce((q, col) => q.eq(col, 0), cards().update(p).eq("id", drop.id).eq("user_id", rec.student.id)).select("id");
      // archived_by (migration_029) marks this as the daily run's own call; before it is run, write without.
      let { data: done, error } = await update({ ...patch, archived_by: "daily-run" });
      if (error && (error.code === "PGRST204" || error.code === "42703")) ({ data: done, error } = await update(patch));
      if (error) { failed = error.message; break; }
      if (!done?.length) continue; // answered, or taken out of study, since the deck was read
      Object.assign(drop, patch);
      touched.add(String(a.id)).add(String(b.id));
      putAway++;
    }
    if (!putAway && !keptBoth && !failed) continue;
    rec.judging = { ...(rec.judging || {}), putAway, keptBoth, ...(failed ? { putAwayError: `a repeat couldn't be put away: ${failed}` } : {}) };
  }
}

// Kept for the Status window. `missing` before migration_015. Each report
// says which deck it is about (status_reports.course, migration_040). Before
// that migration a French report is kept without it, every kept report being
// French then, and a Spanish one isn't kept at all: `noCourse` says how many
// weren't.
const NO_COLUMN = (error) => error && (error.code === "PGRST204" || error.code === "42703");
export async function saveReports(db, reports) {
  if (!reports.length) return { ok: true };
  const row = (r) => ({
    user_id: r.user_id,
    user_email: r.user_email,
    course: r.course === "es" ? "es" : "fr",
    checked_at: r.checked_at || new Date().toISOString(),
    ok: !!r.ok,
    failing: r.failing ?? null,
    answers: r.answers ?? null,
    report: r.report ?? null,
    error: r.error ?? null,
  });
  let { error } = await db.from("status_reports").insert(reports.map(row));
  if (NO_COLUMN(error)) {
    const french = reports.filter((r) => r.course !== "es");
    const noCourse = reports.length - french.length;
    if (!french.length) return { ok: true, noCourse };
    ({ error } = await db.from("status_reports").insert(french.map((r) => { const { course, ...rest } = row(r); return rest; })));
    if (!error) return { ok: true, noCourse };
  }
  return missingTable(error) ? { missing: true } : error ? { error: error.message } : { ok: true };
}

// The daily run's checks, one language at a time: every deck of that
// language checked, then its reports kept, before the next language starts
// (2026-12-01, the owner: "Yes, make it"). A failure in one language costs
// only that language's reports: French is checked and kept before Spanish
// starts, so a Spanish error can't lose them, as it could when both were kept
// in one write at the end. Claude's verdicts and the copies put away are
// written as the checks go, so they are kept either way.
// Returns one entry a language: { course, checked, failing, kept, noCourse,
// judged, left, error }. `check` and `save` are for tests.
export async function checkAndKeep(db, { judge = null, courses = COURSES_CHECKED, check = checkEveryone, save = saveReports } = {}) {
  const out = [];
  for (const course of courses) {
    try {
      const reports = await check(db, { judge, course });
      const saved = await save(db, reports);
      const judged = reports.map((r) => r.report?.judging).filter(Boolean);
      out.push({
        course,
        checked: reports.length,
        failing: reports.filter((r) => !r.ok).length,
        kept: !!saved.ok && !saved.noCourse,
        missing: !!saved.missing,
        noCourse: saved.noCourse || 0,
        saveError: saved.error || null,
        judged: judged.reduce((n, j) => n + (j.answered || 0), 0),
        left: judged.reduce((n, j) => n + (j.left || 0), 0),
        error: null,
      });
    } catch (e) {
      out.push({ course, checked: 0, failing: 0, kept: false, missing: false, noCourse: 0, saveError: null, judged: 0, left: 0, error: e?.message || String(e) });
    }
  }
  return out;
}

// The latest report for each student and deck: `course` "fr" or "es". A
// report kept before migration_040 has no course and is French.
export async function latestReports(db, { course = "fr" } = {}) {
  const { data, error } = await db.from("status_reports").select("*")
    .order("checked_at", { ascending: false }).limit(2000);
  if (missingTable(error)) return { missing: true, reports: [] };
  if (error) return { error: error.message, reports: [] };
  const seen = new Set();
  const reports = [];
  for (const r of data || []) {
    if ((r.course || "fr") !== course) continue;
    if (seen.has(r.user_id)) continue;
    seen.add(r.user_id);
    reports.push(r);
  }
  return { reports };
}
