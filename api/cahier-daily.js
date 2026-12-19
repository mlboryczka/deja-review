// Vercel cron: GET /api/cahier-daily (see vercel.json)
//
// Reads the owner's linked French cahier and Spanish caderno once a day, so a
// class Laura adds after a lesson is already cards the next morning, whether
// or not the app was opened. Only the owner's: reading a class costs money, each
// person's reading is paid with their own Claude key (owner, 2026-12-19), and
// a student's key stays in their browser, so theirs are read when they open
// the app (useCahierSync).
//
// Nothing here decides anything: it calls the same
// sync the app calls (api/cahier-sync.js), so there is one set of rules about
// what gets parsed and what gets written.
//
// Three more schedules in vercel.json do other daily work instead. Vercel says
// which schedule called in the x-vercel-cron-schedule header. They live here
// because the Hobby plan deploys at most 12 routes.
//
//   STATUS_SCHEDULE   the status check on every student, kept for the Status
//                     window (api/_lib/statusDaily.js); first, Claude is
//                     asked about look-alike cards in study it hasn't judged
//                     yet, up to a cap a student a day (since 2026-10-06)
//   ANSWERS_SCHEDULE  the test of Claude's verdicts on disputed answers
//                     (api/_lib/answerChecks.js), when it is due
//   NOTES_SCHEDULE    the test of Claude reading class notes, the French
//                     cahier and the Spanish caderno, against the owner's
//                     corrections (api/_lib/notesChecks.js), when due
//
// A third test, of Claude's same-or-different question about look-alike
// cards (api/_lib/repeatsChecks.js, 2026-10-06), has no schedule of its own:
// it runs in either of the last two when that one's own test isn't due, so
// no fifth cron is needed. On a day both of theirs are due it waits a day.
// The test of how the app marks the owner's Spanish exercises, dialogues and
// class sentences (api/_lib/markingChecks.js, 2026-11-26) runs the same way,
// before the look-alike one, on whichever schedule has nothing of its own due.
//
// "Due" is api/_lib/evalRuns.js's: never run, the way Claude is asked has
// changed since, or a week since the last run. Otherwise those tests do
// nothing and cost nothing.
//
// AUTHENTICATION. Vercel sends `Authorization: Bearer $CRON_SECRET` with every
// cron request when that variable is set. Without CRON_SECRET this route
// refuses to run at all rather than leaving a URL that any caller could use to
// spend the deploy owner's Anthropic credit.

import { createClient } from "@supabase/supabase-js";
import Anthropic from "@anthropic-ai/sdk";
import { syncUser } from "./cahier-sync.js";
import { fetchGoogleDoc, sliceIntoBlocks, extractCardsFromBlock, cardsFromExtracted } from "./parse-cahier.js";
import { STATUS_SCHEDULE, checkAndKeep, listStudents } from "./_lib/statusDaily.js";
import { adminEmail } from "./_lib/auth.js";
import { isDue } from "./_lib/evalRuns.js";
import { ANSWER_PROMPT_VERSION, runAnswerTest, supabaseAnswerStore } from "./_lib/answerChecks.js";
import { NOTES_PROMPT_VERSION, runNotesTest, supabaseNotesStore } from "./_lib/notesChecks.js";
import { sliceCaderno, extractCadernoCards, cadernoCardsFromExtracted } from "./_lib/caderno.js";
import { REPEATS_PROMPT_VERSION, runRepeatsTest, supabaseRepeatsStore } from "./_lib/repeatsChecks.js";
import { MARKS_VERSION, runMarksTest, supabaseMarksStore } from "./_lib/markingChecks.js";

export const ANSWERS_SCHEDULE = "0 15 * * *";
export const NOTES_SCHEDULE = "0 16 * * *";
// Stop starting new calls to Claude after this long, leaving the function's
// five minutes room to save what was done.
const TEST_TIME_MS = 230 * 1000;
// The status run's questions about look-alike cards: none starts after
// JUDGE_START_UNTIL_MS, and no call runs past JUDGE_UNTIL_MS, leaving time to
// keep the verdicts and check every student.
const JUDGE_START_UNTIL_MS = 150 * 1000;
const JUDGE_UNTIL_MS = 210 * 1000;

export const config = { maxDuration: 300 };

// How many classes one language's doc gets in a run.
const CLASSES_PER_RUN = 10;
// Since 2026-10-06 a sync can end with a question to Claude about cards that
// look like ones the student has (api/_lib/sameCardQuestion.js). No question
// runs past SYNC_QUESTIONS_UNTIL_MS into the run, and the second language's
// sync doesn't start after SYNC_START_UNTIL_MS, so the run ends inside the
// function's five minutes.
const SYNC_START_UNTIL_MS = 200 * 1000;
const SYNC_QUESTIONS_UNTIL_MS = 265 * 1000;
// How long after its deadline for starting calls the notes test's last call
// may still take.
const LAST_READ_MS = 40 * 1000;

// A schedule's tests in order (its own first, then the look-alike
// question's): the first one due runs, and the rest wait for another day. One
// that is due but has nothing to test (no cases yet, a migration not run)
// gives way to the next. `testFor(kind)` gives { store, version, run }.
export async function runFirstDue(order, testFor, { now = Date.now } = {}) {
  let waiting = null;
  for (const kind of order) {
    try {
      const test = testFor(kind);
      const runs = await test.store.runs();
      if (runs.missing) { waiting ||= "migration_015 not run"; continue; }
      const latest = (runs.rows || [])[0] || null;
      if (!isDue(latest, test.version, now())) continue;
      const result = await test.run(now() + TEST_TIME_MS);
      console.log(`[${kind}-test] ${result.skipped ? `skipped: ${result.skipped}` : JSON.stringify(result.summary)}`);
      if (result.skipped && kind !== order[order.length - 1]) { waiting ||= `${kind}: ${result.skipped}`; continue; }
      return { test: kind, ...result };
    } catch (e) {
      e.test = kind;
      throw e;
    }
  }
  return { skipped: waiting || "not due" };
}

// The four tests of Claude's work, each with its store, its version and how
// it runs. `deadline` is when to stop starting calls to Claude.
function testFor(kind, admin, apiKey) {
  if (kind === "answers") {
    const store = supabaseAnswerStore(admin);
    return { store, version: ANSWER_PROMPT_VERSION, run: (deadline) => runAnswerTest({ store, apiKey, adminEmail: adminEmail(), deadline }) };
  }
  if (kind === "notes") {
    const store = supabaseNotesStore(admin);
    const anthropic = new Anthropic({ apiKey });
    return {
      store, version: NOTES_PROMPT_VERSION,
      // Each language's notebook cut into classes and read the way the sync
      // reads it (api/cahier-sync.js READERS).
      run: (deadline) => runNotesTest({
        store, readDoc: fetchGoogleDoc, deadline, rules: true,
        blocksOf: (text, course) => (course === "es" ? sliceCaderno(text) : sliceIntoBlocks(text)),
        read: async (block, course) => {
          const signal = AbortSignal.timeout(Math.max(1000, deadline + LAST_READ_MS - Date.now()));
          return course === "es"
            ? cadernoCardsFromExtracted(await extractCadernoCards(anthropic, block, { signal }))
            : cardsFromExtracted(await extractCardsFromBlock(anthropic, block, { signal }));
        },
      }),
    };
  }
  if (kind === "marks") {
    const store = supabaseMarksStore(admin);
    return { store, version: MARKS_VERSION, run: (deadline) => runMarksTest({ store, apiKey, adminEmail: adminEmail(), deadline }) };
  }
  const store = supabaseRepeatsStore(admin);
  return { store, version: REPEATS_PROMPT_VERSION, run: (deadline) => runRepeatsTest({ store, apiKey, deadline }) };
}

export default async function handler(req, res) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY, CRON_SECRET } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: "Server misconfigured" });
  }
  if (!CRON_SECRET) {
    return res.status(500).json({ error: "CRON_SECRET is not set; refusing to run" });
  }
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (token !== CRON_SECRET) {
    return res.status(401).json({ error: "Not authorised" });
  }

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const schedule = req.headers["x-vercel-cron-schedule"];
  if (schedule === ANSWERS_SCHEDULE || schedule === NOTES_SCHEDULE) {
    const order = schedule === ANSWERS_SCHEDULE ? ["answers", "marks", "repeats"] : ["notes", "marks", "repeats"];
    try {
      const out = await runFirstDue(order, (kind) => testFor(kind, admin, ANTHROPIC_API_KEY));
      return res.status(200).json({ ok: true, ...out, run: out.run?.id || null });
    } catch (e) {
      console.error(`[${e.test || "test"}-test] failed:`, e);
      return res.status(500).json({ error: e.message, test: e.test || null });
    }
  }

  if (schedule === STATUS_SCHEDULE) {
    const started = Date.now();
    // Every French deck, then every Spanish one (2026-12-01, the owner:
    // "same evaluation frameworks"), each with Claude asked about its
    // look-alikes. The times are the run's own, so Spanish gets what French
    // leaves; what isn't asked waits for the next morning. Each language is
    // checked and kept before the next starts (checkAndKeep), so a Spanish
    // failure can't lose the French reports.
    const judge = { apiKey: ANTHROPIC_API_KEY, startBy: started + JUDGE_START_UNTIL_MS, deadline: started + JUDGE_UNTIL_MS };
    const runs = await checkAndKeep(admin, { judge });
    const LANGUAGE = { fr: "French", es: "Spanish" };
    for (const r of runs) {
      const name = LANGUAGE[r.course] || r.course;
      if (r.error) { console.error(`[status-daily] ${name} failed:`, r.error); continue; }
      console.log(`[status-daily] ${r.checked} ${name} decks checked, ${r.failing} with a failing check; ${r.judged} look-alike pairs judged by Claude, ${r.left} left for tomorrow${r.missing ? "; not kept: migration_015 not run" : ""}${r.noCourse ? `; ${r.noCourse} ${name} reports not kept: migration_040 not run` : ""}`);
      if (r.saveError) console.error(`[status-daily] couldn't keep the ${name} reports:`, r.saveError);
    }
    // Any language that failed makes the run an error in Vercel's log, as a
    // failure always did; what the others checked is kept all the same.
    const ok = runs.every((r) => !r.error);
    return res.status(ok ? 200 : 500).json({ ok, languages: runs });
  }

  const started = Date.now();
  let ownerId = null;
  try {
    const email = adminEmail();
    ownerId = email ? (await listStudents(admin)).find((s) => s.email === email)?.id || null : null;
  } catch (e) {
    return res.status(500).json({ error: `Couldn't list the accounts: ${e.message}` });
  }
  if (!ownerId) return res.status(500).json({ error: "ADMIN_EMAIL is not set, or names no account, so there are no notes to read." });
  // The Spanish caderno first (2026-11-25, the owner: "make sure the caderno is
  // updated into the app every day"), so it is never the one out of time.
  const spanish = await readLinked(admin, { course: "es", table: "es_cahier_links", apiKey: ANTHROPIC_API_KEY, started, ownerId });
  const french = await readLinked(admin, { course: "fr", table: "cahier_links", apiKey: ANTHROPIC_API_KEY, started, ownerId });
  if (french.error) return res.status(500).json({ error: french.error });

  return res.status(200).json({
    ok: true, checked: french.results.length, classes: french.classes, cards: french.cards, results: french.results,
    caderno: { checked: spanish.results.length, classes: spanish.classes, cards: spanish.cards, results: spanish.results, error: spanish.error || null },
  });
}

// The owner's linked doc of one language, if there is one, read by the same
// sync the app calls.
export async function readLinked(admin, { course, table, apiKey, started, ownerId }) {
  const label = course === "es" ? "caderno-daily" : "cahier-daily";
  const { data: links, error } = await admin
    .from(table)
    .select("user_id")
    .eq("user_id", ownerId);
  if (error) {
    // The caderno's table comes with migration_023: before it, nothing to read.
    console.error(`[${label}] couldn't list linked docs:`, error);
    return { results: [], classes: 0, cards: 0, error: error.message };
  }

  const results = [];
  for (const { user_id: userId } of links || []) {
    if (Date.now() - started > SYNC_START_UNTIL_MS) {
      console.log(`[${label}] out of time; left for the next run`);
      break;
    }
    try {
      // A doc that can't be read (sharing turned off, doc deleted) doesn't
      // stop the other language. The reason is stored on its row for the app
      // to show.
      const r = await syncUser({
        admin, apiKey, userId, course,
        limit: CLASSES_PER_RUN, force: true, deadline: started + SYNC_QUESTIONS_UNTIL_MS,
      });
      results.push({ userId, ok: r.ok, classes: r.newClasses?.length || 0, cards: r.cardsAdded || 0, remaining: r.remaining ?? null, error: r.error || null });
    } catch (e) {
      console.error(`[${label}] ${userId} failed:`, e);
      results.push({ userId, ok: false, error: e.message });
    }
  }

  const classes = results.reduce((n, r) => n + (r.classes || 0), 0);
  const cards = results.reduce((n, r) => n + (r.cards || 0), 0);
  console.log(`[${label}] ${results.length} docs read, ${classes} new classes, ${cards} cards, ${results.filter((r) => !r.ok).length} failed`);
  return { results, classes, cards };
}
