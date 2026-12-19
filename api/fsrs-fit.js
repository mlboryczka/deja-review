// POST /api/fsrs-fit  { timeZone, course }
//
// Fits FSRS to one student's own answers, and keeps every card's memory
// estimate in step with the settings in use. The app calls it once a day, in
// the background; this decides whether there is anything to do.
//
// `course` "es" does all of this for the Spanish deck (2026-12-01, the owner:
// "Fit from Spanish only"): its settings in es_fsrs_settings (migration_041),
// fitted from es_card_reviews alone, with estimates written to es_user_cards.
// A student's Spanish settings start from their French ones
// (lib/fsrsSettings.js spanishStart), which Spanish was spaced with until
// then. Without migration_041 Spanish answers { status: "not-set-up" } and the
// app keeps spacing Spanish with the French settings.
//
//   1. Fitting. From about 350 answers, the student's own settings are fitted
//      from them (the official FSRS optimizer), and again each week once there
//      are 50 more. Two kinds are tried: every number fitted to the student,
//      and the starting settings with only the student's own first gaps (lib/
//      fsrsSettings.js says why). The better of the two is used only if it
//      predicts the student's most recent answers — ones it was not fitted
//      on — better than the settings in use; otherwise nothing changes. On the
//      FSRS team's open data (2026-09-26) a full personal fit beat the starting
//      settings for 78% of students at 1,000 answers, and was a coin flip at
//      250, which is why nothing is used without that test.
//   2. Estimates. Whenever the settings in use change — a fit is adopted, or
//      the app's starting settings change — every card's memory estimate
//      (stability and difficulty) is worked out again from its own answers
//      under the new settings. Due dates don't move: each card is scheduled
//      under the new settings at its next answer. Nothing else is written, and
//      a card answered while this runs is left alone.
//
// Settings live in fsrs_settings (migration_012); without that migration this
// answers { status: "not-set-up" } and the app keeps the starting settings.

import { createClient } from "@supabase/supabase-js";
import { requireUser } from "./_lib/auth.js";
import { settingsKey } from "./_lib/settingsKey.js";
import { buildHistories, fittingSequences, replayHistory } from "../src/lib/fsrsHistory.js";
import { makeScheduler } from "../src/lib/spacedRepetition.js";
import { STARTING_WEIGHTS, STARTING_VERSION, FIRST_FIT, fitDue, usableWeights, withFirstGaps, settingsKind, SETTINGS_TABLE, spanishStart } from "../src/lib/fsrsSettings.js";
import { allowIphoneApp } from "./_lib/cors.js";
import { missingTable } from "../src/lib/dealLog.js";

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (allowIphoneApp(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const user = await requireUser(req, res);
  if (!user) return;
  const timeZone = validTimeZone(req.body?.timeZone);
  if (!timeZone) return res.status(400).json({ error: "timeZone must be an IANA time zone name" });
  const course = req.body?.course === "es" ? "es" : "fr";
  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    return res.status(200).json(await fitUser({ admin, userId: user.id, timeZone, course }));
  } catch (e) {
    console.error("[fsrs-fit]", user.id, e);
    return res.status(500).json({ error: e.message || String(e) });
  }
}

function validTimeZone(tz) {
  if (typeof tz !== "string" || !tz || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

async function readAll(query) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query().range(from, from + 999);
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}

// Each language's tables: its settings, its answers, its cards, and the
// function that writes its cards' estimates.
const TABLES = {
  fr: { settings: SETTINGS_TABLE.fr, reviews: "card_reviews", cards: "user_cards", estimates: "apply_memory_estimates" },
  es: { settings: SETTINGS_TABLE.es, reviews: "es_card_reviews", cards: "es_user_cards", estimates: "apply_es_memory_estimates" },
};

// The settings row for `course`: Spanish's own, or, before its first one is
// written, the start it takes from the French row (`start`, written with the
// first patch). { missing } before the table is there.
async function settingsRow(admin, userId, course) {
  const read = (table) => admin.from(table).select("*").eq("user_id", userId).maybeSingle();
  const { data, error } = await read(TABLES[course].settings);
  if (error) {
    if (missingTable(error)) return { missing: true };
    throw new Error(error.message);
  }
  if (data || course !== "es") return { row: data || null, start: null };
  const fr = await read(TABLES.fr.settings);
  if (fr.error && !missingTable(fr.error)) throw new Error(fr.error.message);
  const start = spanishStart(fr.error ? null : fr.data);
  return { row: start, start };
}

// Exported for the tests, which pass a stand-in database and optimizer.
export async function fitUser({ admin, userId, timeZone, now = Date.now(), optimizer = null, course = "fr" }) {
  const T = TABLES[course === "es" ? "es" : "fr"];
  const read = await settingsRow(admin, userId, course === "es" ? "es" : "fr");
  if (read.missing) return { ok: true, status: "not-set-up" };
  const { row, start } = read;

  const reviews = await readAll(() => admin
    .from(T.reviews)
    .select("card_id, direction, answered_at, correct, counted, state_before, stability_before, difficulty_before, last_review_before, time_zone")
    .eq("user_id", userId)
    .eq("counted", true)
    .order("answered_at", { ascending: true })
    .order("id", { ascending: true }));
  const histories = buildHistories(reviews);
  const sequences = fittingSequences(histories, timeZone);
  const answers = sequences.reduce((n, s) => n + s.length, 0);

  let weights = usableWeights(row?.weights) || STARTING_WEIGHTS;
  let settings = usableWeights(row?.weights) ? settingsKey(`fit:${row.fitted_at}`) : `start:${STARTING_VERSION}`;
  const patch = {};
  let fit = null;

  if (fitDue({ answers, checkedAt: row?.fit_checked_at, checkedAnswers: row?.fit_checked_answers, now })) {
    const opt = optimizer || (await import("@open-spaced-repetition/binding"));
    // Numbers fitted to this deck's own answers are tested on answers given
    // since. Numbers that came from the French deck (a Spanish start, `from`
    // "fr") never saw a Spanish answer, so every Spanish answer is fair to
    // test them on.
    const fromFrench = row?.fit_result?.from === "fr";
    fit = await tryFit(opt, sequences, weights, usableWeights(row?.weights) && !fromFrench ? Date.parse(row.fitted_at) : null);
    const at = new Date(now).toISOString();
    // The kind of settings in use after this try, kept with its result:
    // settingsKind() reads it back; and, while they are still the French
    // numbers, where they came from.
    const inUse = fit.weights ? fit.kind : settingsKind(row);
    const kept = !fit.weights && fromFrench ? { from: "fr" } : {};
    Object.assign(patch, { fit_checked_at: at, fit_checked_answers: answers, fit_result: { ...fit.result, inUse, ...kept } });
    if (fit.weights) {
      weights = fit.weights;
      settings = `fit:${at}`;
      Object.assign(patch, { weights, fitted_at: at, fitted_answers: answers });
    }
  }

  let recomputed = 0;
  if (settingsKey(row?.computed_with) !== settings) {
    recomputed = await recompute({ admin, userId, histories, weights, timeZone, T });
    patch.computed_with = settings;
  }

  if (Object.keys(patch).length) {
    // A first Spanish row carries the start it was worked out from.
    const { error } = await admin
      .from(T.settings)
      .upsert({ user_id: userId, ...(start || {}), ...patch, updated_at: new Date(now).toISOString() }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
  }

  return {
    ok: true,
    status: fit?.weights ? "fitted" : fit ? "kept" : answers < FIRST_FIT ? "waiting" : "up-to-date",
    answers,
    needed: FIRST_FIT,
    settings,
    recomputed,
    fit: fit?.result || null,
  };
}

// Fit on the older 80% of the student's answers, test on the newest 20%. Two
// sets of settings are tested there: every number the fit gives ("own"), and
// the starting settings with only its first gaps ("first-gaps"). The better
// one is kept only if it predicts those answers better than the settings in
// use — and then fitted again on everything, for the settings actually used.
// A tie between the two goes to "first-gaps", which changes less. Fitted with
// FSRS's same-day rule on: the repeat after a miss counts since 2026-10-14,
// and its weights (w17–w19) are fitted from those repeats like the rest.
//
// When the settings in use are themselves a fit (`fittedAtMs`), the test is
// the newest fifth of the answers given AFTER that fit, so neither set of
// settings was made from an answer it is judged on; the new fit trains on
// everything before the test, the answers since the old fit included. With
// too few answers since, the try waits (and is still recorded by the caller).
export function testStart(itemTimes, fittedAtMs) {
  const n = itemTimes.length;
  if (!Number.isFinite(fittedAtMs)) return Math.floor(n * 0.8);
  const firstAfter = itemTimes.findIndex((t) => t > fittedAtMs);
  if (firstAfter < 0) return n;
  return firstAfter + Math.floor((n - firstAfter) * 0.8);
}

async function tryFit(opt, sequences, current, fittedAtMs = null) {
  const items = [];
  for (const s of sequences) {
    for (let k = 1; k < s.length; k++) items.push({ reviews: s.slice(0, k + 1), at: s[k].at });
  }
  items.sort((a, b) => a.at - b.at);
  const cut = testStart(items.map((it) => it.at), fittedAtMs);
  const toItems = (list) => list.map((it) =>
    new opt.FSRSBindingItem(it.reviews.map((r) => new opt.FSRSBindingReview(r.rating, r.deltaT))));
  const train = toItems(items.slice(0, cut));
  const test = toItems(items.slice(cut));
  const result = {
    trainAnswers: train.length, testAnswers: test.length,
    lossFitted: null, lossFirstGaps: null, lossInUse: null, adopted: false, kind: null,
  };
  if (train.length < 200 || test.length < 50) return { weights: null, result };

  const fitted = usableWeights(await opt.computeParameters(train, { enableShortTerm: true }));
  if (!fitted) return { weights: null, result };
  const loss = (w) => new opt.FSRSBinding([...w]).evaluate(test).logLoss;
  result.lossFitted = loss(fitted);
  result.lossFirstGaps = loss(withFirstGaps(fitted));
  result.lossInUse = loss(current);
  const kind = result.lossFirstGaps <= result.lossFitted ? "first-gaps" : "own";
  const best = kind === "first-gaps" ? result.lossFirstGaps : result.lossFitted;
  if (!(best < result.lossInUse)) return { weights: null, result };

  const all = usableWeights(await opt.computeParameters(toItems(items), { enableShortTerm: true }));
  if (!all) return { weights: null, result };
  result.adopted = true;
  result.kind = kind;
  return { weights: kind === "own" ? all : withFirstGaps(all), kind, result };
}

// Every card's estimate, worked out again from its answers under `weights`,
// and written where the card hasn't been answered since its history was read.
async function recompute({ admin, userId, histories, weights, timeZone, T = TABLES.fr }) {
  const sched = makeScheduler({ weights });
  const cards = await readAll(() => admin
    .from(T.cards)
    .select("id, fsrs_state, last_review, en_fsrs_state, en_last_review")
    .eq("user_id", userId)
    .order("id", { ascending: true }));
  const byId = new Map(cards.map((c) => [c.id, c]));
  const rows = [];
  for (const h of histories) {
    const card = byId.get(h.cardId);
    if (!card) continue;
    const state = h.dir === "en" ? card.en_fsrs_state : card.fsrs_state;
    const last = h.dir === "en" ? card.en_last_review : card.last_review;
    // Never answered, or reset since: nothing to work out.
    if (!state || !last) continue;
    const estimate = replayHistory(h, { sched, timeZone });
    // The card's last answer must be the history's last answer; if not, it has
    // been answered since, or its history isn't all on record.
    if (Date.parse(last) !== estimate.lastAnswerAt) continue;
    if (!(estimate.stability > 0) || !(estimate.difficulty >= 1 && estimate.difficulty <= 10)) continue;
    rows.push({ id: h.cardId, direction: h.dir, stability: estimate.stability, difficulty: estimate.difficulty, last_review: last });
  }
  let written = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const { data, error } = await admin.rpc(T.estimates, { p_user_id: userId, p_rows: rows.slice(i, i + 500) });
    if (error) throw new Error(error.message);
    written += Number(data) || 0;
  }
  return written;
}
