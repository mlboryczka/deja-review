// The Exercises page's door to the server and to its saved answers (Spanish,
// test app, 2026-10-24).
//
// Marking an answer is POST /api/review-answer with { exercise: { action:
// "answer", key, typed, hints } }, `hints` being how much of the hint showed (api/_lib/exercises.js; the route is shared
// because Vercel's Hobby plan deploys at most twelve). The student's own
// Anthropic key goes with it, as with every request that may spend Claude
// credit; the server uses it only when the answer key doesn't settle the
// answer.
//
// The answers already given are read straight from es_exercise_answers
// (migration_022), which lets a student read only their own rows.
//
// French has the same pages since 2026-11-25 (owner: "extend the spanish
// dialogue and exercises modules to french"), with its answers in tables of
// its own, exercise_answers and exercise_disputes (migration_036): French
// tables carry no prefix, as with every French table (src/lib/course.js).
// `course` is "es" or "fr"; a Spanish request is sent exactly as before, and
// a French one says `course: "fr"`.
//
// The Supabase client is passed in, so this file can be loaded by a test in
// Node.

import { keyHeaders } from "./anthropicKey.js";
import { DIALOGUE_PREFIX } from "./dialogueRounds.js";
import { missingTable } from "./dealLog.js";
import { loadDecisions, itemAccepted, REJECTED, rejectedLinesOf } from "./answerDecisions.js";

export const EXERCISE_ENDPOINT = "/api/review-answer";

// Which tables a course's answers are in, and what a request says of it.
export const answersTable = (course) => (course === "fr" ? "exercise_answers" : "es_exercise_answers");
export const disputesTable = (course) => (course === "fr" ? "exercise_disputes" : "es_exercise_disputes");
const courseField = (course) => (course === "fr" ? { course: "fr" } : null);

export class ExerciseError extends Error {
  constructor(message, { status = 0, code = "" } = {}) {
    super(message);
    this.name = "ExerciseError";
    this.status = status;
    this.code = code;
  }
}

// One request to the server's exercises: its reply when it says `ok`, or
// throws ExerciseError with a plain sentence.
async function send(exercise, ok, { supabase, user, fetchImpl } = {}) {
  const doFetch = fetchImpl || globalThis.fetch;
  let token = "";
  try {
    const { data } = await supabase.auth.getSession();
    token = data?.session?.access_token || "";
  } catch { /* no session: said below */ }
  if (!token) throw new ExerciseError("Your session has ended. Sign in again.", { status: 401, code: "no_session" });

  let res;
  try {
    res = await doFetch(EXERCISE_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...keyHeaders(user?.id) },
      body: JSON.stringify({ exercise }),
    });
  } catch {
    throw new ExerciseError("Couldn’t reach the server. Check your connection and try again.", { code: "network" });
  }
  const raw = await res.text().catch(() => "");
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }
  if (res.ok && data && ok(data)) return data;
  const fallback = res.status === 504 ? "The server took too long. Try again in a minute." : `The server answered ${res.status}. Try again.`;
  throw new ExerciseError((data && typeof data.error === "string" && data.error) || fallback, {
    status: res.status,
    code: (data && typeof data.code === "string" && data.code) || "",
  });
}

// { answer, saved, missing? }, or throws ExerciseError with a plain sentence.
export const markAnswer = ({ key, typed, hints = 0, course }, opts) =>
  send({ action: "answer", key, typed, hints, ...courseField(course) }, (d) => !!d.answer, opts);

// "My answer should be accepted": { verdict: "accept"|"reject"|"uncertain",
// reasoning, forced?, saved, missing? }. `typed` is the answer as kept,
// `verdict` how it was marked; `force` is Accept anyway.
export const disputeAnswer = ({ key, typed, verdict, force = false, course }, opts) =>
  send({ action: "dispute", key, typed, verdict, force, ...courseField(course) }, (d) => typeof d.verdict === "string", opts);

// The answers the student has had accepted, as { [item key]: Set of lines as
// kept } (es_exercise_disputes, migration_027). Before that is run, none.
// The owner's decisions count for every student (migration_039,
// src/lib/answerDecisions.js): a line the owner accepted is in, and one the
// owner marked wrong is out, even if this student had it accepted.
export async function loadAccepted({ supabase, userId, course = "es" }) {
  const own = {};
  const [{ data, error }, { items }] = await Promise.all([
    supabase.from(disputesTable(course)).select("item_key, typed").eq("user_id", userId).eq("accepted", true),
    loadDecisions({ supabase, course }).catch(() => ({ items: {} })),
  ]);
  for (const r of error ? [] : data || []) (own[r.item_key] ||= new Set()).add(r.typed);
  const accepted = {};
  for (const key of new Set([...Object.keys(own), ...Object.keys(items)])) {
    const lines = itemAccepted(own[key], items, key);
    if (lines.size) accepted[key] = lines;
  }
  // And the lines the owner marked wrong, for the pages' re-marking.
  const rejected = rejectedLinesOf(items);
  if (Object.keys(rejected).length) accepted[REJECTED] = rejected;
  return accepted;
}

const PAGE = 1000;

// Every answer the student has given, oldest first, as the page keeps them:
// { key, typed, verdict, markedBy, note, correct, answeredAt }. `missing`
// when the table isn't there yet (migration_022 not run). The Dialogues page's
// answers are in the same table: `dialogues` reads those instead of the
// exercises'.
export async function loadAnswers({ supabase, userId, dialogues = false, course = "es" }) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const mine = supabase
      .from(answersTable(course))
      .select("item_key, typed, verdict, marked_by, note, correct, answered_at")
      .eq("user_id", userId);
    const { data, error } = await (dialogues
      ? mine.like("item_key", `${DIALOGUE_PREFIX}%`)
      : mine.not("item_key", "like", `${DIALOGUE_PREFIX}%`))
      .order("answered_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) {
      const missing = missingTable(error);
      return { answers: rows, missing, error: missing ? null : error };
    }
    for (const r of data || []) {
      // An answer said in a live class with Laura (marked_by 'class',
      // migration_030) counts on Stats only: these pages show what the
      // student typed in the app.
      if (r.marked_by === "class") continue;
      rows.push({
        key: r.item_key, typed: r.typed, verdict: r.verdict, markedBy: r.marked_by,
        note: r.note || "", correct: r.correct || "", answeredAt: r.answered_at,
      });
    }
    if (!data || data.length < PAGE) break;
  }
  return { answers: rows, missing: false, error: null };
}
