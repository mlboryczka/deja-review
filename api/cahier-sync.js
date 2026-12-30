// Vercel serverless function: POST /api/cahier-sync
//
// Keeps a student's deck in step with the cahier they and Laura actually
// write in: a Google Doc, one dated block per class, newest at the top.
//
// It reads the same doc again and again and turns ONLY lines it has not read
// before into cards. What a student's notes have had read is one record per
// student, line by line (notes_read, migration_016; src/lib/notesLines.js),
// shared with the upload, so neither reads a line the other already read.
// Before migration_016 it is remembered per class, by date, in
// cahier_links.classes (migration_011), as it always was.
//
// Request body (all optional):
//   { course }   "es" for the Spanish caderno (2026-11-02): the same sync on
//                the Spanish tables (migration_023), with the caderno's own
//                dates and prompt (api/_lib/caderno.js)
//   { url }      link or relink a doc, then sync it
//   { limit }    how many unseen classes to parse this run (default 12)
//   { force }    parse even if the doc was checked seconds ago
//
// Response:
//   { ok, linked, checkedAt, newClasses: ["2026-09-24", ...], cardsAdded,
//     remaining, dateRange, errors }
//
// Three rules, all the owner's (2026-09-24):
//
//   1. New classes become cards immediately. They enter the deck as new cards
//      and the sets keep places for them, with the other cards of the last
//      month's classes (2026-12-30, src/lib/sessionQueue.js recentPlaces).
//   2. A line already read is never read again, and no card the student has
//      is ever rewritten: those cards carry their own history. Since
//      2026-10-06 (the plan the owner approved: "there should be NO duplicates
//      from reuploading an updated cahier") a line added to an old class, or a
//      corrected one, is read once, on its own; its card then goes through the
//      matching rule below, so a fixed typo adds nothing. Deleting a line
//      changes nothing.
//   3. A word taught again in a later class keeps the card it already has.
//      Only its class dates are added to (the deck's own record of how often a
//      word came up, which orders new cards). The existing front and back are
//      left exactly as they are, edits included. The upload does the same
//      since 2026-10-06; it used to rewrite them.
//
// What counts as "the card it already has" is src/lib/sameCard.js's rule,
// against every card the student has, archived, removed and lesson cards
// included, with near look-alikes put to Claude (src/lib/cardMatch.js).
//
// Who pays for reading a class: the student, with their own Claude key, as for
// everything else they ask Claude (owner, 2026-12-19: "we set this up so that
// it requires each person to provide their own claude key"). Until then the
// server's key paid for every linked doc. Fetching the doc and checking it for
// new classes is free, so that happens without a key; a new class then waits,
// and the student is told to connect their account. The daily check reads the
// owner's own docs only (api/cahier-daily.js): a student's key stays in their
// browser, so nothing can read their notes while they are away.

import { docIdFrom } from "../src/lib/docId.js";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";

import { requireUser, isAdmin } from "./_lib/auth.js";
import { handleNotesChecks, supabaseNotesStore } from "./_lib/notesChecks.js";
import { planReading } from "../src/lib/notesLines.js";
import { claimReading, releaseReading, readDeck, saveRun, seedingFrom, classFingerprint, notesTables } from "./_lib/notesReading.js";
import { sliceCaderno, extractCadernoCards, cadernoCardsFromExtracted } from "./_lib/caderno.js";
import { missingTable } from "../src/lib/dealLog.js";
import { askSameCard } from "./_lib/sameCardQuestion.js";
import {
  fetchGoogleDoc,
  sliceIntoBlocks,
  extractCardsFromBlock,
  cardsFromExtracted,
} from "./parse-cahier.js";
import { allowIphoneApp } from "./_lib/cors.js";
import { claudeProblem } from "./_lib/claudeProblem.js";
import { resolveAnthropicKey } from "./_lib/anthropicKey.js";
import { claudeError } from "./_lib/podcasts.js";
const isClaudeFailure = (e) => !!claudeProblem(e) || e instanceof Anthropic.APIError;
// The one line a linked notebook shows when a class couldn't be read.
export const CLASS_NOT_READ = "A class couldn't be read just now. It will be tried again.";
// What the student sees when a class couldn't be read. On their own key, what
// went wrong in words they can act on (a wrong key, no credit); on the server's,
// nothing about that account.
const notRead = (e, payer) => (payer === "user" ? claudeError(e, "read this class").json.error : CLASS_NOT_READ);
// A new class, and no Claude account to read it with.
export const CONNECT_TO_READ = "Your notes have a class that isn't cards yet. Connect your own Claude account to turn it into cards: add an Anthropic API key in your profile menu.";
// The longest doc the app reads, the same as an uploaded one's
// (parse-cahier.js).
const MAX_DOC_CHARS = 500_000;

export const config = { maxDuration: 300 };

// How many unseen classes one run will parse. Each is one Haiku call, they run
// in parallel, and the function has 300s: 12 leaves a wide margin, and a
// student linking a year-old cahier simply syncs again (the client loops,
// `remaining` says how much is left).
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 25;
// Two checks seconds apart — opening the app while the daily check runs —
// would parse the same class twice and pay for it twice.
const MIN_SECONDS_BETWEEN_CHECKS = 30;

export { docIdFrom };


export default async function handler(req, res) {
  if (allowIphoneApp(req, res)) return;
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(500).json({ error: "Server misconfigured" });
  }
  const user = await requireUser(req, res);
  if (!user) return;

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // The list behind the owner's test of how Claude reads a class, against
  // their own corrections (api/_lib/notesChecks.js; the test itself runs from
  // /api/cahier-daily). Here because of the 12-route limit, and because this
  // is the route that reads classes.
  if (req.body?.notesChecks) {
    try {
      const { status, json } = await handleNotesChecks({
        body: req.body.notesChecks,
        isAdmin: isAdmin(user),
        store: supabaseNotesStore(admin),
        readDoc: fetchGoogleDoc,
        blocksOf: sliceIntoBlocks,
      });
      return res.status(status).json(json);
    } catch (err) {
      console.error("[cahier-sync] notes checks failed:", err);
      return res.status(500).json({ error: err.message });
    }
  }

  // No key is no error yet: the doc may hold nothing new (syncUser).
  const paying = resolveAnthropicKey(req, user);
  if (paying.code === "bad_key") return res.status(paying.status).json({ error: paying.error, code: paying.code });

  try {
    const result = await syncUser({
      admin,
      apiKey: paying.key || null,
      payer: paying.payer,
      userId: user.id,
      url: req.body?.url,
      limit: req.body?.limit,
      force: req.body?.force,
      course: req.body?.course === "es" ? "es" : "fr",
    });
    return res.status(result.ok ? 200 : result.code === "byok_required" ? 402 : 400).json(result);
  } catch (err) {
    console.error("[cahier-sync] failed:", err);
    return res.status(500).json({ error: isClaudeFailure(err) ? notRead(err, paying.payer) : err.message });
  }
}

// How long into a run the question about near look-alikes may still be
// asked, so the run can save inside the function's five minutes.
const QUESTION_TIME_MS = 240 * 1000;
// Reading the classes stops this long before that, so the question and the
// save still have their turn. A call to Claude had no limit of its own, and
// one that hung took the whole run with it, unsaved.
const READING_STOPS_BEFORE_MS = 30 * 1000;

// What differs between the French cahier and the Spanish caderno: the tables,
// how a class's date is written, and what Claude is asked.
const READERS = {
  fr: { slice: (text) => sliceIntoBlocks(text), extract: extractCardsFromBlock, cards: cardsFromExtracted, noDates: "No class dates found in that doc. Each class should start with a line like 'Le 24 septembre 2026'." },
  es: { slice: (text, now) => sliceCaderno(text, { now }), extract: extractCadernoCards, cards: cadernoCardsFromExtracted, noDates: "No class dates found in that doc. Each class should start with a line like '27 de octubre'." },
};

// The whole sync for one student. Exported so the daily check can call it
// without going back through HTTP.
//
// `apiKey` reads the new classes, and null means there is none to read them
// with; `payer` is whose it is, "user" or "server" (api/_lib/anthropicKey.js).
// `ask` replaces Claude's same-or-different question; only tests pass it.
// `deadline` (a time in ms) is when the question must stop; the daily check
// passes its own, shared by every student it reads.
// `course` "es" reads the Spanish caderno into the Spanish deck.
export async function syncUser({ admin, apiKey, payer = "server", userId, url, limit, force = false, now = new Date(), ask = null, deadline = null, course = "fr" }) {
  const questionsUntil = deadline ?? Date.now() + QUESTION_TIME_MS;
  const take = Math.min(Math.max(1, Number(limit) || DEFAULT_LIMIT), MAX_LIMIT);
  const tables = notesTables(course);
  const reader = READERS[course] || READERS.fr;

  let link;
  try {
    link = await loadLink(admin, userId, tables);
  } catch (e) {
    // The caderno's tables come with migration_023, which the owner runs.
    if (course === "es" && e.missingTable) {
      return { ok: false, error: "Linking the caderno needs a database update first: run migrations/migration_023_spanish_caderno.sql in Supabase's SQL editor, then link it again." };
    }
    throw e;
  }
  if (url) {
    const docId = docIdFrom(url);
    if (!docId) {
      return { ok: false, error: "That isn't a Google Doc link. It should look like https://docs.google.com/document/d/..." };
    }
    // A different doc starts again from the classes the deck has. After
    // migration_016 this matters little: what was read is the student's
    // record (notes_read), whichever doc it came from.
    const classes = link && link.doc_id === docId ? link.classes || {} : await classesAlreadyInDeck(admin, userId, tables, course);
    link = await linkDoc(admin, {
      user_id: userId, doc_id: docId, doc_url: url, classes, last_error: null,
    }, tables);
  }
  if (!link) return { ok: true, linked: false, newClasses: [], cardsAdded: 0, remaining: 0 };

  if (!force && link.last_checked_at &&
      now.getTime() - new Date(link.last_checked_at).getTime() < MIN_SECONDS_BETWEEN_CHECKS * 1000) {
    return {
      ok: true, linked: true, skipped: "checked moments ago",
      checkedAt: link.last_checked_at, newClasses: [], cardsAdded: 0,
      remaining: null, lastResult: link.last_result || null,
    };
  }

  // Reading the doc is free and takes a second; only parsing costs anything.
  let rawText;
  try {
    rawText = await fetchGoogleDoc(link.doc_url);
  } catch (e) {
    await updateLink(admin, userId, { last_checked_at: now.toISOString(), last_error: e.message }, tables);
    return { ok: false, linked: true, error: e.message };
  }

  if (rawText.length > MAX_DOC_CHARS) {
    const message = "That doc is too long to read (over 500,000 characters). Link a shorter one, such as this year's notes.";
    await updateLink(admin, userId, { last_checked_at: now.toISOString(), last_error: message }, tables);
    return { ok: false, linked: true, error: message };
  }

  const blocks = reader.slice(rawText, now);
  if (blocks.length === 0) {
    const message = reader.noDates;
    await updateLink(admin, userId, { last_checked_at: now.toISOString(), last_error: message }, tables);
    return { ok: false, linked: true, error: message };
  }

  // One reading of a student's notes at a time: the daily check and opening
  // the app, or two devices, used to read the same new class at once.
  const reading = await claimReading(admin, { userId, kind: "sync", course });
  if (reading.busy) {
    return {
      ok: true, linked: true, busy: true, skipped: "your notes are being read already",
      checkedAt: link.last_checked_at || null, newClasses: [], cardsAdded: 0,
      remaining: null, lastResult: link.last_result || null,
    };
  }
  try {
    const seen = link.classes || {};
    // What counts as read where the record has no lines for a class: after
    // migration_016, a class whose date is on any card or that this link read,
    // except that a class this link read when its text was different counts
    // as read only for its lines that are on a card (2026-10-07: the owner's
    // 2 October class was read with 4 of its 16 lines); before it, only what
    // this link read, as it always was. The deck is read only when that
    // question comes up or there is something to read: on most days the daily
    // check finds every class in the record and stops there.
    const lines = reading.mode === "lines";
    const unrecorded = lines ? blocks.filter((b) => !Array.isArray(reading.classes?.[b.date])) : [];
    const changed = seedingFrom([], seen, reading.mode, { fromDoc: true }).changed;
    const unknown = unrecorded.some((b) => !(b.date in seen) || changed(b));
    let deck = unknown ? await readDeck(admin, userId, course) : null;
    const seed = seedingFrom(deck?.rows || [], seen, reading.mode, { fromDoc: true });
    const readDates = lines ? seed.readDates : new Set(Object.keys(seen));
    const plan = planReading({ blocks, classes: reading.classes, readDates, changed: seed.changed, knownLine: deck ? seed.knownLine : null });
    // Newest first: the class you were taught yesterday is worth more than one
    // from last spring, and it is the one you expect to see.
    const unread = plan.filter((p) => p.needsReading).sort((a, b) => (a.date < b.date ? 1 : -1));
    const batch = unread.slice(0, take);

    if (batch.length === 0) {
      // Nothing to read, but the record may have filled itself in.
      if (reading.mode === "lines") {
        const saved = await saveRun({
          admin, userId, reading, deck: deck || { rows: [], hasReasons: false }, plan, incoming: [], read: new Set(), ask: async () => [], source: "sync", course,
        });
        if (!saved.ok) throw new Error(`Couldn't save which lines were read: ${saved.error}`);
      }
      await updateLink(admin, userId, { last_checked_at: now.toISOString(), last_error: null }, tables);
      return {
        ok: true, linked: true, checkedAt: now.toISOString(), newClasses: [],
        cardsAdded: 0, remaining: 0, lastResult: link.last_result || null,
      };
    }

    if (!apiKey) {
      await updateLink(admin, userId, { last_checked_at: now.toISOString(), last_error: CONNECT_TO_READ }, tables);
      return { ok: false, linked: true, error: CONNECT_TO_READ, code: "byok_required", remaining: unread.length };
    }

    const anthropic = new Anthropic({ apiKey });
    const signal = AbortSignal.timeout(Math.max(1000, questionsUntil - READING_STOPS_BEFORE_MS - Date.now()));
    const errors = [];
    const raw = [];
    const results = await Promise.all(
      batch.map((p) =>
        reader.extract(anthropic, { date: p.date, text: p.text, newLines: p.partial ? p.newLines : null }, { signal })
          .catch((e) => { console.error("class read failed:", e); return { error: notRead(e, payer) }; })
      )
    );
    const parsed = [];
    const failedDates = [];
    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if (r && r.error) { errors.push({ date: batch[i].date, error: r.error }); failedDates.push(batch[i].date); }
      else { raw.push(...r); parsed.push(batch[i]); }
    }
    // A class Claude could not read is left unread, so the next run tries it
    // again rather than losing it silently.
    if (parsed.length === 0) {
      await updateLink(admin, userId, { last_checked_at: now.toISOString(), last_error: errors[0]?.error || "Could not read that class" }, tables);
      return { ok: false, linked: true, error: errors[0]?.error || "Could not read that class", errors };
    }

    const incoming = reader.cards(raw);
    deck ||= await readDeck(admin, userId, course);
    const result = await saveRun({
      admin, userId, reading, deck, plan, incoming,
      read: new Set(parsed.map((p) => p.date)), failedDates,
      ask: ask || ((pairs) => askSameCard({ apiKey, pairs, deadline: questionsUntil, language: course })),
      source: "sync", course,
    });
    if (!result.ok) throw new Error(`Couldn't save the new cards: ${result.error}`);

    // The classes read and saved, kept on the link as well: before
    // migration_016 this is the only record, and after it the record is kept
    // per line in notes_read.
    const waiting = new Set(result.waitingDates);
    const done = parsed.filter((p) => !waiting.has(p.date));
    const classes = { ...seen };
    for (const p of done) classes[p.date] = classFingerprint(p.text);
    const dates = done.map((p) => p.date).sort();
    const lastResult = { at: now.toISOString(), dates, cards: result.added, updated: result.seenAgain };
    await updateLink(admin, userId, {
      classes,
      last_checked_at: now.toISOString(),
      last_synced_at: now.toISOString(),
      last_error: null,
      last_result: lastResult,
    }, tables);

    const remaining = unread.length - done.length;
    console.log(`[cahier-sync${course === "es" ? " es" : ""}] ${userId}: ${parsed.length} classes read (${reading.mode}) → ${result.added} new cards, ${result.seenAgain} seen again, ${result.waiting} waiting, ${result.questions} questions (${remaining} classes left)`);
    return {
      ok: true, linked: true, checkedAt: now.toISOString(),
      newClasses: dates, cardsAdded: result.added, cardsSeenAgain: result.seenAgain,
      cardsWaiting: result.waiting, cardsFailed: result.failed.length,
      // Classes left waiting are tried again on the next run, not now: the
      // question that failed would most likely fail again at once.
      remaining: unread.length - parsed.length,
      dateRange: dates.length ? [dates[0], dates[dates.length - 1]] : null,
      errors,
    };
  } catch (e) {
    // Said on the link as well, where the student can see it. A save that
    // failed used to leave no trace: on the live database the French link's
    // every save failed from 2026-10-07, and nothing said so for a month.
    await updateLink(admin, userId, { last_checked_at: now.toISOString(), last_error: isClaudeFailure(e) ? notRead(e, payer) : e.message }, tables).catch(() => {});
    throw e;
  } finally {
    await releaseReading(admin, userId, reading.runId, course);
  }
}

async function loadLink(admin, userId, tables = notesTables("fr")) {
  const { data, error } = await admin.from(tables.links).select("*").eq("user_id", userId).maybeSingle();
  if (error) throw Object.assign(new Error(`Couldn't read the cahier link: ${error.message}`), { missingTable: missingTable(error) });
  return data || null;
}

// Linking, or relinking to a different doc: the whole row, which is the only
// write that may create one.
async function linkDoc(admin, row, tables = notesTables("fr")) {
  const { data, error } = await admin.from(tables.links).upsert(row, { onConflict: "user_id" }).select().maybeSingle();
  if (error) throw new Error(`Couldn't save the cahier link: ${error.message}`);
  return data;
}

// Everything afterwards is an update to the row that linking made — when it
// was last read, what it found, why it failed.
//
// This used to be the same upsert with only the changed fields, which
// Postgres treats as an insert that then resolves a conflict: the insert half
// carried no doc_id or doc_url, both NOT NULL, so every sync after linking
// died on the first "last checked at" write. It showed up on the owner's
// account as "Couldn't read that cahier" with a linked row that had never
// been checked (2026-09-25).
async function updateLink(admin, userId, patch, tables = notesTables("fr")) {
  const { error } = await admin.from(tables.links).update(patch).eq("user_id", userId);
  if (error) throw new Error(`Couldn't save the cahier link: ${error.message}`);
}

// The classes this deck already holds cards from, marked as read without
// parsing them again. This is what makes linking a doc cheap for someone who
// uploaded the same notebook last month: only classes taught since are new.
//
// The caderno's are marked differently. Its classes of 8 to 27 October were
// put into the deck by hand on 2026-10-27, before there was a link or a record
// of lines read, and Laura has added lines to its 27 October class since. So
// a class of the caderno on a card counts as read the way a class the link
// read when it was shorter does (seedingFrom's `changed`): its lines that are
// on a card are read, and any other is read once, its card going through the
// matching rule like any new card. The mark is a fingerprint no text has.
const READ_BEFORE_LINK = "0000000000000000";
async function classesAlreadyInDeck(admin, userId, tables = notesTables("fr"), course = "fr") {
  const classes = {};
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from(tables.cards).select("dates").eq("user_id", userId)
      .order("id", { ascending: true }).range(from, from + PAGE - 1);
    if (error) throw new Error(`Couldn't read the deck: ${error.message}`);
    for (const row of data || []) {
      for (const d of Array.isArray(row.dates) ? row.dates : []) {
        if (typeof d === "string") classes[d] = course === "es" ? READ_BEFORE_LINK : "already in your deck";
      }
    }
    if (!data || data.length < PAGE) break;
  }
  return classes;
}
