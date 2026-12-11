// A course's Stats figures for each lesson, read from the answers kept for
// Exercises and Dialogues: Spanish's since 2026-11-25 (lib/spanishMastery.js),
// French's since 2026-12-01 (lib/frenchMastery.js; owner: French and Spanish
// with "the same components at the same level of completion, same evaluation
// frameworks"). Each course's file hands this one its own sheets and
// dialogues (a `side`), so a course downloads only its own.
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
//
// A side is:
//   course          "es" or "fr"
//   exercisesById   the course's sheets by id
//   dialoguesById   its dialogues by the id their answers are kept under
//   sheetsOf(id)    a lesson's sheets ([] when none)
//   dialoguesOf(id) a lesson's dialogues, in order ([] when none)
//   marking         the course's marking (SPANISH_MARKING, FRENCH_MARKING), whose
//                   markedNow and acceptedNow re-mark an answer

import { findItem } from "./exerciseMarking.js";
import { DIALOGUE_PREFIX } from "./dialogueRounds.js";
import { loadAccepted, answersTable } from "./exerciseApi.js";
import { masteryByLesson, answerDays, lessonRating, lessonOfKey, lessonOfSheet } from "./lessonMastery.js";
import { sectionPools, statsQuestions, testSpans, inTest } from "./lessonTest.js";
import { summarize, retrievability } from "./progress.js";
import { sideOf, directionsOf } from "./directions.js";
import { lessonIdOf } from "./lessonSource.js";
import { State } from "./spacedRepetition.js";

const NO_SCORE = { total: 0, right: 0, almost: 0, tried: 0, hinted: 0, first: null, last: null };

// A lesson's questions on Stats (lib/lessonTest.js statsQuestions), worked
// out once for the same cards: which items, sentences and cards they are
// changes only when a card of the lesson is added, removed or reworded, not
// when one is answered. Kept as keys and card ids, and the cards looked up
// again each time, so their schedules are always the latest.
const QUESTIONS_KEPT = 200;
const keptQuestions = new Map();
const cardKey = (c) => String(c.row_id ?? c.id);
function questionsOf(course, lesson, deck, sheets, dialogues, testSheet = null) {
  const sig = `${course}|${lesson.id}|${testSheet ? "sentences|" : ""}${deck.map((c) => `${cardKey(c)}=${c.f}`).join("\u0001")}`;
  let kept = keptQuestions.get(sig);
  if (!kept) {
    const front = new Map((lesson.cards || []).map(([f, , , section]) => [f, section || ""]));
    const q = statsQuestions(sectionPools({ cards: deck, sectionOf: (c) => front.get(c.f) || "", sheets, dialogues, testSheet, course }));
    kept = { vocab: q.vocab.map(cardKey), grammar: q.grammar, sentenceKeys: q.sentenceKeys, sentenceCards: q.sentenceCards.map(cardKey) };
    keptQuestions.set(sig, kept);
    if (keptQuestions.size > QUESTIONS_KEPT) keptQuestions.delete(keptQuestions.keys().next().value);
  }
  const byKey = new Map(deck.map((c) => [cardKey(c), c]));
  const cardsOf = (keys) => keys.map((k) => byKey.get(k)).filter(Boolean);
  return { vocab: cardsOf(kept.vocab), grammar: kept.grammar, sentenceKeys: kept.sentenceKeys, sentenceCards: cardsOf(kept.sentenceCards) };
}

// Each lesson's three rows on Stats (owner, 2026-11-29): the lesson test's
// own sections over the same questions (lib/lessonTest.js sectionPools), with
// every answer given in a test counting.
//   vocab      the word cards' seen / ~N remembered, as Words was (both ways
//              round for a word), and their row ids for the week's change
//   grammar    the conjugation and grammar items right, out of all of them
//   sentences  the dialogue's lines and the sheets' sentences right, plus each
//              sentence card's chance of being right into the course's
//              language (the way the test asks it), out of all of them
// `lessons` are the course's lessons (id and cards, as the catalogue has
// them), `cards` the student's deck, `tests` their lesson tests as kept.
export function lessonRowsFor(side, { answers, tests, lessons, cards, now = Date.now() }) {
  const { course } = side;
  const spans = testSpans(tests);
  const isTest = (a, at) => inTest(spans[lessonOfKey(a.key, course)], a.key, at);
  const deckOf = new Map();
  for (const c of cards || []) {
    const id = lessonIdOf(c);
    if (!id) continue;
    if (!deckOf.has(id)) deckOf.set(id, []);
    deckOf.get(id).push(c);
  }
  const questions = {};
  for (const l of lessons || []) {
    // Only a lesson in the deck: Stats shows no other. Working out every
    // lesson took French Stats about a second each time the page drew
    // (2026-12-01), long enough on GitHub's machines to hold up Reset's
    // warning past the moment its test looks for it.
    const deck = deckOf.get(l.id);
    if (!deck) continue;
    const sheets = side.sheetsOf(l.id);
    const dialogues = side.dialoguesOf(l.id);
    if (!sheets.length && !dialogues.length) continue;
    // A lesson with test sentences (data/exercises/es/pruebas.js) has them as
    // its one row, Sentences, as its test is them alone (lib/lessonTest.js).
    questions[l.id] = questionsOf(course, l, deck, sheets, dialogues, side.testSheetOf?.(l.id) || null);
  }
  const scores = masteryByLesson({
    exercisesById: side.exercisesById, dialoguesById: side.dialoguesById, answers, isTest, questions, lessonOf: lessonOfSheet(course),
  });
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
async function loadAll({ supabase, userId, course }) {
  for (const withHints of [true, false]) {
    const rows = [];
    let failed = null;
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from(answersTable(course))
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
export function answerForStatsOf(side, r, accepted) {
  const a = { key: r.item_key, typed: r.typed, verdict: r.verdict, markedBy: r.marked_by, answeredAt: r.answered_at, hints: r.hints ?? null };
  if (r.marked_by === "class") return a;
  const found = findItem(r.item_key.startsWith(DIALOGUE_PREFIX) ? side.dialoguesById : side.exercisesById, r.item_key);
  return side.marking.acceptedNow(side.marking.markedNow(found?.item, a, accepted), accepted);
}

export async function loadMastery(side, { supabase, userId }) {
  const { course } = side;
  const [rows, accepted] = await Promise.all([
    loadAll({ supabase, userId, course }),
    loadAccepted({ supabase, userId, course }).catch(() => ({})),
  ]);
  if (!rows) return null;
  const answers = rows.map((r) => answerForStatsOf(side, r, accepted));
  return {
    // The lessons' rows, worked out when Stats draws them: they change with
    // the deck and the tests (lessonRowsFor above).
    rowsFor: ({ tests, lessons, cards, now }) => lessonRowsFor(side, { answers, tests, lessons, cards, now }),
    days: answerDays(answers),
    rate: lessonRating,
  };
}
