// The Spanish Stats page's Grammar and Text figures, read from the answers
// kept for Exercises and Dialogues (es_exercise_answers). Loaded only when
// Spanish Stats opens, so French never downloads the exercises.
//
// Each answer is re-marked the way the Exercises and Dialogues pages show it
// (markedNow: the key's verdict under today's rules; acceptedNow: an answer
// accepted with "My answer should be accepted" is right), then
// lib/lessonMastery.js decides which answer counts.
//
// An answer said in a live class with Laura (marked_by 'class',
// migration_030) keeps its verdict as kept: it was settled from Laura's
// reaction, the answer key and the owner, and its typed line is what the
// recording heard, so re-marking it against the key would override that.

import { EXERCISES_BY_ID } from "../data/exercises/es/index.js";
import { DIALOGUES_BY_ID, DIALOGUE_OF } from "../data/exercises/es/dialogues.js";
import { markedNow, acceptedNow, findItem } from "./exerciseMarking.js";
import { DIALOGUE_PREFIX } from "./dialogueRounds.js";
import { loadAccepted } from "./exerciseApi.js";
import { masteryByLesson, answerDays, lessonRating, lessonOfKey } from "./lessonMastery.js";
import { sectionPools, statsQuestions, testSpans, inTest } from "./lessonTest.js";
import { summarize, retrievability } from "./progress.js";
import { sideOf, directionsOf } from "./directions.js";
import { lessonIdOf } from "./lessonSource.js";
import { State } from "./spacedRepetition.js";

const NO_SCORE = { total: 0, right: 0, almost: 0, tried: 0, hinted: 0, first: null, last: null };

// Each Spanish lesson's three rows on Stats (owner, 2026-11-29): the lesson
// test's own sections over the same questions (lib/lessonTest.js
// sectionPools), with every answer given in a test counting.
//   vocab      the word cards' seen / ~N remembered, as Words was (both ways
//              round for a word), and their row ids for the week's change
//   grammar    the conjugation and grammar items right, out of all of them
//   sentences  the dialogue's lines and the sheets' sentences right, plus each
//              sentence card's chance of being right into Spanish (the way the
//              test asks it), out of all of them
// `lessons` are the course's lessons (id and cards, as the catalogue has
// them), `cards` the student's deck, `tests` their lesson tests as kept.
export function lessonRows({ answers, tests, lessons, cards, now = Date.now() }) {
  const spans = testSpans(tests);
  const isTest = (a, at) => inTest(spans[lessonOfKey(a.key)], a.key, at);
  const deckOf = new Map();
  for (const c of cards || []) {
    const id = lessonIdOf(c);
    if (!id) continue;
    if (!deckOf.has(id)) deckOf.set(id, []);
    deckOf.get(id).push(c);
  }
  const questions = {};
  for (const l of lessons || []) {
    const sheets = [EXERCISES_BY_ID[l.id], EXERCISES_BY_ID[`${l.id}-anexo`]].filter(Boolean);
    const dialogue = DIALOGUE_OF[l.id] || null;
    if (!sheets.length && !dialogue) continue;
    const front = new Map((l.cards || []).map(([f, , , section]) => [f, section || ""]));
    questions[l.id] = statsQuestions(sectionPools({ cards: deckOf.get(l.id) || [], sectionOf: (c) => front.get(c.f) || "", sheets, dialogue }));
  }
  const scores = masteryByLesson({ exercisesById: EXERCISES_BY_ID, dialoguesById: DIALOGUES_BY_ID, answers, isTest, questions });
  const out = {};
  for (const [id, q] of Object.entries(questions)) {
    const s = scores[id] || {};
    let chance = 0, seen = 0;
    for (const c of q.sentenceCards) {
      const dirs = directionsOf(c);
      const side = sideOf(c, dirs.includes("en") ? "en" : dirs[0]);
      if ((side.fsrs_state ?? State.New) !== State.New) seen++;
      chance += retrievability(side, now);
    }
    const w = s.sentences || NO_SCORE;
    out[id] = {
      vocab: summarize(q.vocab, now),
      vocabIds: q.vocab.map((c) => c.row_id).filter((x) => x != null),
      grammar: s.grammar || NO_SCORE,
      sentences: { ...w, total: w.total + q.sentenceCards.length, right: w.right + chance, tried: w.tried + seen, cards: q.sentenceCards.length },
    };
  }
  return out;
}

const PAGE = 1000;
const missingColumn = (e) => e && (e.code === "42703" || /column/i.test(e.message || ""));

// Every answer, oldest first, with how much of the hint showed when the
// column is there (migration_026). null when they can't be read.
async function loadAll({ supabase, userId }) {
  for (const withHints of [true, false]) {
    const rows = [];
    let failed = null;
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from("es_exercise_answers")
        .select(`item_key, typed, verdict, marked_by, answered_at${withHints ? ", hints" : ""}`)
        .eq("user_id", userId)
        .order("answered_at", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) { failed = error; break; }
      rows.push(...(data || []));
      if (!data || data.length < PAGE) break;
    }
    if (!failed) return rows;
    if (!(withHints && missingColumn(failed))) return null;
  }
  return null;
}

// One kept row as Stats counts it.
export function answerForStats(r, accepted) {
  const a = { key: r.item_key, typed: r.typed, verdict: r.verdict, markedBy: r.marked_by, answeredAt: r.answered_at, hints: r.hints ?? null };
  if (r.marked_by === "class") return a;
  const found = findItem(r.item_key.startsWith(DIALOGUE_PREFIX) ? DIALOGUES_BY_ID : EXERCISES_BY_ID, r.item_key);
  return acceptedNow(markedNow(found?.item, a), accepted);
}

export async function loadSpanishMastery({ supabase, userId }) {
  const [rows, accepted] = await Promise.all([loadAll({ supabase, userId }), loadAccepted({ supabase, userId }).catch(() => ({}))]);
  if (!rows) return null;
  const answers = rows.map((r) => answerForStats(r, accepted));
  return {
    // The lessons' rows, worked out when Stats draws them: they change with
    // the deck and the tests (lessonRows above).
    rowsFor: ({ tests, lessons, cards, now }) => lessonRows({ answers, tests, lessons, cards, now }),
    days: answerDays(answers),
    rate: lessonRating,
  };
}
