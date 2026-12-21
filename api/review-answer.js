// Vercel serverless function: POST /api/review-answer
//
// Called when a user clicks "My answer should be accepted" (or "Accept
// anyway" after a refusal). Asks Claude to review, and if accepted, records
// the answer as an alternate (card_alternates, or es_card_alternates for a
// Spanish card) so the matcher accepts it going forward.
//
// Request body:
//   { card_id, direction, french, english, user_answer, expected_answer,
//     course? ("es" for Spanish), force? }
//
// Returns:
//   { ok, verdict: "accept"|"reject"|"uncertain", reasoning: "...",
//     forced? }
//
// A body with `feedback` instead is Claude's review of a piece of feedback,
// and the owner's Apply and Dismiss: see _lib/feedbackReview.js. One with
// `answerChecks` is the owner's list of these verdicts and the test made from
// them: see _lib/answerChecks.js. One with `exercise` is an answer to the
// Spanish Exercises, or the French ones when it says `course: "fr"`, marked and kept: see _lib/exercises.js. One with
// `why` is "Why?" under a missed flashcard: Claude's reason, shown under the
// answer and saved nowhere (see _lib/cardWhy.js). One with `cardMark` is a
// typed flashcard answer the page's key couldn't settle, marked and kept (see
// _lib/cardMark.js). They live here
// because the Hobby plan deploys at most 12 routes.
//
// Every verdict is saved (answer_reviews, migration_015; es_answer_reviews
// for Spanish), accept or not, so the owner can see what Claude decided and
// mark where it went wrong.
//
// This route used to have NO authentication of any kind. Anyone who could
// reach the URL could spend the deploy owner's Anthropic credit and write
// rows with the service role key. It now requires a verified session, and
// the Anthropic key that pays is the caller's own, except for the owner and
// the accounts named in src/lib/testApp.js on the test app (see
// _lib/anthropicKey.js). A feedback review always uses the server's key.

import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { requireUser, isAdmin, adminEmail } from "./_lib/auth.js";
import { requireAnthropicKey, resolveAnthropicKey } from "./_lib/anthropicKey.js";
import { handleFeedbackRequest, supabaseFeedbackStore } from "./_lib/feedbackReview.js";
import { MAX_ANSWER_CHARS, askClaude, isDrillCard, verdictRow, handleAnswerChecks, supabaseAnswerStore } from "./_lib/answerChecks.js";
import { handleExerciseRequest, supabaseExerciseStore } from "./_lib/exercises.js";
import { askWhy } from "./_lib/cardWhy.js";
import { handleCardMark, supabaseCardAnswerStore } from "./_lib/cardMark.js";
import { allowIphoneApp } from "./_lib/cors.js";
import { claudeError } from "./_lib/podcasts.js";
import { decisionFor, decisionRow, saveDecision, DECIDED_RIGHT, DECIDED_WRONG } from "../src/lib/answerDecisions.js";

export const config = { maxDuration: 60 };

// Record an accepted answer as an alternate for THIS user.
//
// card_alternates was global: no user_id, written with the service role,
// read by every client with no filter. One person's accepted answer silently
// became everyone's. migration_008 adds the column; the write and the read
// are both scoped to the owner now.
// `table` is es_card_alternates for a Spanish card (the Spanish module,
// migration_020): the answer is kept with the Spanish deck.
async function recordAlternate({ userId, card_id, direction, user_answer, table = "card_alternates" }) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  // Nothing to keep without a card (or a database to keep it in): not a failure.
  if (!card_id || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return true;
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await admin.from(table).upsert(
    {
      user_id: userId,
      card_id,
      direction: direction || "fr",
      alternate_text: user_answer,
    },
    { onConflict: "user_id,card_id,direction,alternate_text" }
  );
  // Don't fail the request over it — the verdict is still worth returning.
  // Whether it was kept is returned, so the student is told when it wasn't.
  if (error) console.error("card_alternates write failed:", error.message);
  return !error;
}

export default async function handler(req, res) {
  if (allowIphoneApp(req, res)) return;
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const user = await requireUser(req, res);
  if (!user) return;

  if (req.body?.feedback) return feedbackReview(req, res, user);
  if (req.body?.answerChecks) return answerChecks(req, res, user);
  if (req.body?.exercise) return exercises(req, res, user);
  if (req.body?.why) return cardWhy(req, res, user);
  if (req.body?.cardMark) return cardMark(req, res, user);

  const {
    card_id,
    direction,
    french,
    english,
    user_answer,
    expected_answer,
    force,
    course,
    drill,
    marked,
  } = req.body || {};
  // A Spanish card (the Spanish module, 2026-10-22): judged as Spanish, an
  // accepted answer kept with the Spanish deck, and its verdict kept in
  // es_answer_reviews (migration_021), to be tested like the French ones (owner: "logged in the spanish module just as they are for the french
  // module").
  const spanish = course === "es";
  const language = spanish ? "Spanish" : "French";
  const alternatesTable = spanish ? "es_card_alternates" : "card_alternates";

  if (!user_answer || !expected_answer) {
    return res.status(400).json({ error: "Missing required fields" });
  }
  if (typeof user_answer !== "string" || user_answer.length > MAX_ANSWER_CHARS) {
    return res.status(400).json({ error: "That answer is too long to look at." });
  }

  // The owner's decided answers count for every student (owner, 2026-11-29:
  // "it's an objective question, not subjective per student"; see
  // src/lib/answerDecisions.js). A student's answer the owner has already
  // decided gets that decision, with no model call and nothing kept, and one
  // decided wrong can't be accepted anyway. The owner's own presses are their
  // decisions, so the owner is never stopped by an earlier one.
  const owner = isAdmin(user);
  const db = serviceDb();
  const course_ = spanish ? "es" : "fr";
  const card = { course: course_, kind: "card", item: card_id, back: english, direction, answer: user_answer };
  if (!owner && db && card_id) {
    const says = await decisionFor(db, card);
    if (says === "reject") {
      if (force === true) return res.status(409).json({ error: DECIDED_WRONG, decided: true });
      return res.status(200).json({ ok: true, verdict: "reject", reasoning: DECIDED_WRONG, decided: true });
    }
    if (says === "accept") {
      return res.status(200).json({ ok: true, verdict: "accept", reasoning: DECIDED_RIGHT, decided: true });
    }
  }
  // The owner's own press, kept as their decision for every student: Accept
  // anyway or Claude accepting means right, and a refusal means wrong unless
  // they then press Accept anyway, which replaces it (ownerCall in
  // _lib/answerChecks.js reads their presses the same way).
  const ownerDecides = async (says) => {
    if (!owner || !db || !card_id) return;
    // A refused press on an Almost decides nothing: the press can raise a
    // verdict, never lower one (owner, 2026-12-21).
    if (says === "reject" && marked === "close") return;
    const saved = await saveDecision(db, decisionRow({ ...card, says, from_table: spanish ? "es_answer_reviews" : "answer_reviews" }));
    if (saved.error) console.error("answer_decisions write failed:", saved.error);
  };

  // "Accept anyway" — the user overriding a reject. This is their own deck
  // and their own alternate, so it needs no model call and costs nothing.
  //
  // The client has always sent this flag and the server has always ignored
  // it: the override re-ran the same review, and when Claude rejected again
  // nothing was written — while the UI said "this answer will be
  // remembered". It wasn't. It is now.
  if (force === true) {
    const kept = await recordAlternate({ userId: user.id, card_id, direction, user_answer, table: alternatesTable });
    // Nothing else is recorded for an answer that wasn't kept: the student is
    // told it wasn't accepted, so no decision for everyone is saved from it.
    if (!kept) {
      return res.status(500).json({ error: "Your answer couldn't be saved, so it wasn't accepted. Try again in a moment." });
    }
    const overridden = await answerStore()?.overridden({ user_id: user.id, card_id, direction, typed: user_answer, course: spanish ? "es" : "fr" });
    if (overridden?.error) console.error("override not recorded:", overridden.error);
    await ownerDecides("accept");
    return res.status(200).json({
      ok: true,
      verdict: "accept",
      reasoning: "Accepted at your request.",
      forced: true,
    });
  }

  const apiKey = requireAnthropicKey(req, res, user);
  if (!apiKey) return;

  try {
    const { verdict, reasoning, readable } = await askClaude({
      apiKey, direction, french, english, expected: expected_answer, typed: user_answer, language,
      drill: isDrillCard({ direction, french, said: drill }),
    });

    // Kept whatever it says. Never holds up the answer: a failed save (or no
    // table before migration_015) is logged and the verdict still returned.
    const saved = await answerStore()?.save(verdictRow({
      user, card_id, direction, french, english, expected: expected_answer, typed: user_answer, verdict, reasoning,
      course: spanish ? "es" : "fr",
    }));
    if (saved?.error) console.error("answer_reviews write failed:", saved.error);

    // Guarded: an unparseable reply used to throw and surface as a 500 whose
    // message was a JSON syntax error.
    if (!readable) {
      return res.status(200).json({
        ok: true,
        verdict: "uncertain",
        reasoning: "Couldn't read a clear verdict — use “Accept anyway” if you're sure.",
      });
    }

    await ownerDecides(verdict === "accept" ? "accept" : "reject");

    let kept = true;
    if (verdict === "accept") {
      kept = await recordAlternate({ userId: user.id, card_id, direction, user_answer, table: alternatesTable });
    }

    return res.status(200).json({ ok: true, verdict, reasoning, ...(kept ? {} : { kept: false }) });
  } catch (err) {
    console.error("review-answer failed:", err);
    // A plain sentence, never Anthropic's raw error text (api/_lib/podcasts.js).
    const { status, json } = claudeError(err, "look at your answer");
    return res.status(status).json(json);
  }
}

// The database with the service role, or null when this deploy has none.
function serviceDb() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function answerStore() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;
  return supabaseAnswerStore(createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));
}

async function answerChecks(req, res, user) {
  try {
    const { status, json } = await handleAnswerChecks({
      body: req.body.answerChecks,
      isAdmin: isAdmin(user),
      store: answerStore(),
      adminEmail: adminEmail(),
    });
    return res.status(status).json(json);
  } catch (err) {
    console.error("answer checks failed:", err);
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: "Claude is busy. Try again in a minute." });
    }
    if (err instanceof Anthropic.AuthenticationError) {
      return res.status(401).json({ error: "Anthropic refused the server's key." });
    }
    return res.status(500).json({ error: err.message || "The answer checks failed." });
  }
}

// Exercises and Dialogues, for anyone signed in. The key that pays is worked out
// only if Claude has to mark the answer.
async function exercises(req, res, user) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  const db = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;
  try {
    const { status, json } = await handleExerciseRequest({
      body: req.body.exercise,
      user,
      store: db ? supabaseExerciseStore(db, req.body.exercise.course === "fr" ? "fr" : "es") : null,
      apiKey: () => resolveAnthropicKey(req, user),
      isOwner: isAdmin(user),
    });
    return res.status(status).json(json);
  } catch (err) {
    // The raw message is for the log, never for the page.
    console.error("exercise answer failed:", err);
    return res.status(500).json({ error: "Couldn’t mark that just now. Try again.", code: "server_error" });
  }
}

// A typed flashcard answer the page's key couldn't settle. The key that pays is
// worked out only if Claude has to mark it.
async function cardMark(req, res, user) {
  const db = serviceDb();
  try {
    const { status, json } = await handleCardMark({
      body: req.body.cardMark,
      user,
      store: db ? supabaseCardAnswerStore(db) : null,
      apiKey: () => resolveAnthropicKey(req, user),
    });
    return res.status(status).json(json);
  } catch (err) {
    console.error("card marking failed:", err);
    return res.status(500).json({ error: "Couldn’t mark that just now. Try again.", code: "server_error" });
  }
}

// "Why?" under a missed flashcard (_lib/cardWhy.js). Paid for as "My answer
// should be accepted" is: the caller's own key, or the server's for the owner
// and the test app's accounts.
async function cardWhy(req, res, user) {
  const body = req.body.why;
  if (!body || typeof body !== "object" || !String(body.typed || "").trim() || !String(body.expected || "").trim()) {
    return res.status(400).json({ error: "Missing required fields" });
  }
  const apiKey = requireAnthropicKey(req, res, user);
  if (!apiKey) return;
  try {
    const reason = await askWhy({ apiKey, body });
    if (!reason) return res.status(502).json({ error: "Claude gave no reason. Try again." });
    return res.status(200).json({ ok: true, reason });
  } catch (err) {
    console.error("card why failed:", err);
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: "Claude is busy. Try again in a minute." });
    }
    return res.status(500).json({ error: "Couldn’t get the reason just now. Try again." });
  }
}

async function feedbackReview(req, res, user) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY } = process.env;
  const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    const { status, json } = await handleFeedbackRequest({
      body: req.body.feedback,
      user,
      isAdmin: isAdmin(user),
      store: supabaseFeedbackStore(db),
      apiKey: ANTHROPIC_API_KEY || null,
    });
    return res.status(status).json(json);
  } catch (err) {
    console.error("feedback review failed:", err);
    if (err instanceof Anthropic.RateLimitError) {
      return res.status(429).json({ error: "Claude is busy. Try again in a minute." });
    }
    return res.status(500).json({ error: err.message || "The review failed." });
  }
}
