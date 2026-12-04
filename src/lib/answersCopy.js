// The browser's copy of a student's exercise and dialogue answers
// (2026-12-04).
//
// Exercises, Dialogues and a lesson's test showed nothing of the student's
// earlier answers until the server had sent them. On Exercises the questions
// looked unanswered, on Dialogues the sentences weren't there, and a test's
// Start button read "Loading your answers…": 1.3 s on an ordinary visit and
// about 3 s on the first of a day (owner, 2026-12-03: "it still has the
// loading screens that take several seconds"). So the answers are kept in
// this browser, as the deck is (useUserDeck.js): shown at once on the next
// visit, and replaced by the server's as soon as those arrive. The server's
// always win.
//
// Kept as the server gives them (exerciseApi's loadAnswers and loadAccepted),
// not as a page shows them, so a copy read back is marked under today's rules
// like any other answer.
//
// `kind` is "exercises" (each item's latest answer) or "dialogues" (every
// answer, oldest first); `course` is "es" or "fr". Everything here is
// wrapped: storage throws in private windows and when it is full.

const PREFIX = "answers-copy:";
const VERSION = 1;
// localStorage gives a site about 5 million characters, and a French deck of
// several thousand cards takes 1.8 million of them (useUserDeck.js). The
// owner's Spanish answers took 135,000 (exercises) and 60,000 (dialogues) on
// 2026-12-04. A copy longer than this isn't kept, so the four copies can
// never crowd the deck out.
const MAX_CHARS = 400_000;

const nameOf = (kind, course, userId) => `${PREFIX}${kind}:${course}:${userId}`;

// The accepted answers are Sets of lines (loadAccepted): kept as lists.
const SET = "\u0000set";
const pack = (_key, value) => (value instanceof Set ? { [SET]: [...value] } : value);
const unpack = (_key, value) => (value && typeof value === "object" && Array.isArray(value[SET]) ? new Set(value[SET]) : value);

// { answers, accepted } as kept, or null when there is no copy to show.
export function readAnswersCopy(kind, course, userId) {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(nameOf(kind, course, userId));
    if (!raw) return null;
    const kept = JSON.parse(raw, unpack);
    if (kept?.v !== VERSION || !Array.isArray(kept.answers)) return null;
    return { answers: kept.answers, accepted: kept.accepted && typeof kept.accepted === "object" ? kept.accepted : {} };
  } catch {
    return null;
  }
}

export function writeAnswersCopy(kind, course, userId, { answers, accepted }) {
  if (!userId) return;
  const name = nameOf(kind, course, userId);
  try {
    const text = JSON.stringify({ v: VERSION, answers, accepted: accepted || {} }, pack);
    if (text.length > MAX_CHARS) { localStorage.removeItem(name); return; }
    localStorage.setItem(name, text);
  } catch {
    // Full, or no storage. The copy only saves a wait: without it the page
    // waits for the server, as it always did.
    try { localStorage.removeItem(name); } catch { /* nothing to reach */ }
  }
}

// Signing out: one person's answers have no business staying in a browser
// that may not be theirs alone. Every kind and course, for that person.
export function clearAnswersCopies(userId) {
  try {
    for (const name of Object.keys(localStorage)) {
      if (name.startsWith(PREFIX) && (!userId || name.endsWith(`:${userId}`))) localStorage.removeItem(name);
    }
  } catch {
    // Storage unavailable. Nothing to clear that we can reach.
  }
}

// The fields of an answer as the server keeps it, without what a page adds
// for itself (its ticket, whether it is still being marked).
export const keptAnswer = (a) => ({
  key: a.key, typed: a.typed, verdict: a.verdict, markedBy: a.markedBy,
  note: a.note || "", correct: a.correct || "", answeredAt: a.answeredAt,
});
