// How well each Spanish lesson is known (2026-11-25): Grammar and Text from
// the Exercises and Dialogues answers, and the lesson's rating.
//
// What must hold, in plain words:
//   - an item's first answer counts; a redo replaces it only a week or more
//     later, so a next-day redo changes nothing;
//   - in a dialogue round, the second try after a miss never counts;
//   - Almost counts as right and is counted; an answer typed after Hint is
//     not right; an answer kept before hints were recorded counts as typed
//     without one;
//   - Grammar and Text are out of every item and sentence, tried or not;
//   - Lesson 8's time-and-date sheet counts toward Lesson 8;
//   - the rating is Not started with nothing answered, Learned only when every
//     part is at 80% or more, Learning otherwise;
//   - study days come from every answer, split into items and sentences;
//   - an answer said in a live class (marked_by 'class') keeps its verdict:
//     Stats never re-marks it against the key, as it does other answers.
//
// No browser and no network.

import { checker } from "../check.mjs";
import { countedAnswers, masteryByLesson, lessonRating, answerDays, lessonOfExercises, REDO_GAP_DAYS } from "../../src/lib/lessonMastery.js";
import { EXERCISES_BY_ID } from "../../src/data/exercises/es/index.js";
import { DIALOGUES_BY_ID } from "../../src/data/exercises/es/dialogues.js";
import { answerForStats } from "../../src/lib/spanishMastery.js";
import { keyAnswer, findItem } from "../../src/lib/exerciseMarking.js";

const ck = checker();
const at = (iso) => new Date(iso).toISOString();
const ans = (key, verdict, when, hints = 0) => ({ key, verdict, answeredAt: at(when), hints });

console.log("\nWhich answer counts");
{
  const c = countedAnswers([
    ans("leccion10/3/1", "wrong", "2026-11-01T15:00"),
    ans("leccion10/3/1", "right", "2026-11-02T15:00"),
  ]);
  ck("a next-day redo doesn't replace the first answer", c.get("leccion10/3/1").verdict === "wrong");
  const c2 = countedAnswers([
    ans("leccion10/3/1", "wrong", "2026-11-01T15:00"),
    ans("leccion10/3/1", "right", "2026-11-02T15:00"),
    ans("leccion10/3/1", "right", "2026-11-12T15:00"),
  ]);
  ck(`a redo ${REDO_GAP_DAYS} or more days later replaces it`, c2.get("leccion10/3/1").verdict === "right");
  const c3 = countedAnswers([
    ans("leccion10/3/1", "wrong", "2026-11-01T15:00"),
    ans("leccion10/3/1", "right", "2026-11-07T15:00"),
  ]);
  ck("six days later is not enough", c3.get("leccion10/3/1").verdict === "wrong");
  const c4 = countedAnswers([{ key: "leccion10/3/1", verdict: "right", answeredAt: at("2026-11-01T15:00"), pending: true }]);
  ck("an answer still being marked doesn't count", !c4.has("leccion10/3/1"));
}

console.log("\nGrammar and Text for a lesson");
{
  const l10 = EXERCISES_BY_ID.leccion10;
  const items = l10.exercises.reduce((n, e) => n + e.items.length, 0);
  const e = l10.exercises[0];
  const k = (i) => `leccion10/${e.n}/${i}`;
  const m = masteryByLesson({
    exercisesById: EXERCISES_BY_ID, dialoguesById: DIALOGUES_BY_ID,
    answers: [ans(k(1), "right", "2026-11-01T15:00"), ans(k(2), "almost", "2026-11-01T15:01"), ans(k(3), "right", "2026-11-01T15:02", 1), ans(k(4), "wrong", "2026-11-01T15:03"), { ...ans(k(5), "right", "2026-11-01T15:04"), hints: null }],
  }).leccion10.grammar;
  ck("out of every item in the lesson", m.total === items, `${m.total} vs ${items}`);
  ck("tried counts the items answered", m.tried === 5);
  ck("right counts Right and Almost, without hints", m.right === 3, `got ${m.right}`);
  ck("Almost is counted", m.almost === 1);
  ck("a hinted answer is tried but not right", m.hinted === 1);

  const d = DIALOGUES_BY_ID["dialogo-leccion13"];
  const dk = (i) => `dialogo-leccion13/1/${i}`;
  const t = masteryByLesson({
    exercisesById: {}, dialoguesById: DIALOGUES_BY_ID,
    answers: [ans(dk(1), "wrong", "2026-11-15T15:00"), ans(dk(2), "right", "2026-11-15T15:01"), ans(dk(1), "right", "2026-11-15T15:05")],
  }).leccion13.text;
  ck("Text is out of every sentence", t.total === d.exercises[0].items.length);
  ck("the second try after a miss in a round doesn't count", t.right === 1 && t.tried === 2);
}

console.log("\nLesson 8's time-and-date sheet");
{
  ck("leccion8-anexo counts toward leccion8", lessonOfExercises("leccion8-anexo") === "leccion8");
  const m = masteryByLesson({ exercisesById: EXERCISES_BY_ID, dialoguesById: {}, answers: [] });
  const total = (id) => EXERCISES_BY_ID[id].exercises.reduce((n, e) => n + e.items.length, 0);
  ck("its items are added to Lesson 8's", m.leccion8.grammar.total === total("leccion8") + total("leccion8-anexo"));
  ck("no row of its own", !m["leccion8-anexo"]);
}

console.log("\nRating");
{
  const g = (right, tried, total = 10) => ({ total, right, tried });
  ck("nothing answered: Not started", lessonRating({ words: { total: 10, seen: 0, remembered: 0 }, grammar: g(0, 0), text: g(0, 0) }) === "not-started");
  ck("one part under 80%: Learning", lessonRating({ words: { total: 10, seen: 10, remembered: 9 }, grammar: g(7, 10), text: g(9, 10) }) === "learning");
  ck("an untried part holds it back", lessonRating({ words: { total: 10, seen: 10, remembered: 9 }, grammar: g(9, 10), text: g(0, 0) }) === "learning");
  ck("every part at 80% or more: Learned", lessonRating({ words: { total: 10, seen: 10, remembered: 8 }, grammar: g(8, 10), text: g(9, 10) }) === "learned");
  ck("a lesson with no text is rated on the rest", lessonRating({ words: { total: 10, seen: 10, remembered: 9 }, grammar: g(9, 10) }) === "learned");
}

console.log("\nStudy days");
{
  const days = answerDays([ans("leccion10/3/1", "right", "2026-11-01T15:00"), ans("dialogo-leccion13/1/1", "right", "2026-11-01T16:00"), ans("leccion10/3/2", "right", "2026-11-02T03:00")]);
  ck("items and sentences are counted apart", days["2026-11-01"]?.sentences === 1);
  ck("an answer before 4am belongs to the day before", days["2026-11-01"]?.items === 2 && !days["2026-11-02"], JSON.stringify(days));
}

console.log("\nAnswers said in class");
{
  // An item whose key answer, kept as a line, the key marks Right.
  const key = "leccion13/9/1";
  const line = keyAnswer(findItem(EXERCISES_BY_ID, key).item);
  const row = (marked_by, verdict) => ({ item_key: key, typed: line, verdict, marked_by, answered_at: at("2026-11-18T17:00"), hints: 0 });
  ck("the test line is one the key marks Right", answerForStats(row("claude", "wrong"), {}).verdict === "right", line);
  ck("a class answer marked Wrong stays Wrong though its words match the key", answerForStats(row("class", "wrong"), {}).verdict === "wrong");
  ck("a class answer stays Wrong though the student had it accepted", answerForStats(row("class", "wrong"), { [key]: new Set([line]) }).verdict === "wrong");
  ck("a class answer marked Right stays Right", answerForStats({ ...row("class", "right"), typed: "algo distinto" }, {}).verdict === "right");
  const m = masteryByLesson({ exercisesById: EXERCISES_BY_ID, dialoguesById: DIALOGUES_BY_ID, answers: [answerForStats(row("class", "wrong"), {}), answerForStats({ ...row("class", "right"), item_key: "dialogo-leccion13/1/3" }, {})] }).leccion13;
  ck("class answers count in Grammar and Text", m.grammar.tried === 1 && m.grammar.right === 0 && m.text.tried === 1 && m.text.right === 1);
}

// Owner, 2026-11-29: "doing the tests should count towards the stats", "i
// should always be able to take the test", and Stats rows "become the test's
// three sections, covering the same questions".
console.log("\nA lesson test's answers always count");
{
  const { testSpans, inTest, withAttemptStarted, withAttemptEnded, attemptsOf } = await import("../../src/lib/lessonTest.js");
  const { lessonOfKey } = await import("../../src/lib/lessonMastery.js");
  const ms = (iso) => Date.parse(iso);
  const spans = testSpans({ leccion1: { att: [[ms("2026-11-28T16:57:50Z"), ms("2026-11-28T17:02:14Z")]] } });
  const isTest = (a, t) => inTest(spans[lessonOfKey(a.key)], a.key, t);
  const c = countedAnswers([ans("leccion1/1/1", "wrong", "2026-11-27T21:00Z"), ans("leccion1/1/1", "right", "2026-11-28T17:00Z")], { isTest });
  ck("a test answer the next day replaces the one that counted", c.get("leccion1/1/1").verdict === "right");
  const c2 = countedAnswers([ans("leccion1/1/1", "wrong", "2026-11-27T21:00Z"), ans("leccion1/1/1", "right", "2026-11-28T18:00Z")], { isTest });
  ck("an answer on the Exercises page after the test still waits a week", c2.get("leccion1/1/1").verdict === "wrong");
  const c3 = countedAnswers([ans("dialogo-leccion1/1/2", "wrong", "2026-11-26T12:53Z"), ans("dialogo-leccion1/1/2", "right", "2026-11-28T17:01Z")], { isTest });
  ck("a dialogue line answered in the test counts too", c3.get("dialogo-leccion1/1/2").verdict === "right");
  const c4 = countedAnswers([ans("leccion1/1/1", "right", "2026-11-28T17:00Z"), ans("leccion1/1/1", "wrong", "2026-11-28T17:01Z")], { isTest });
  ck("the latest test answer wins, right or wrong", c4.get("leccion1/1/1").verdict === "wrong");

  const open = testSpans({ leccion3: { test: { started: "2026-11-28T23:59:16Z", items: [{ k: "leccion3/1/1" }], sentences: [] } } });
  const isOpen = (a, t) => inTest(open[lessonOfKey(a.key)], a.key, t);
  const c5 = countedAnswers([
    ans("leccion3/1/1", "wrong", "2026-11-28T10:00Z"), ans("leccion3/1/1", "right", "2026-11-29T10:00Z"),
    ans("leccion3/1/2", "wrong", "2026-11-28T10:00Z"), ans("leccion3/1/2", "right", "2026-11-29T10:00Z"),
  ], { isTest: isOpen });
  ck("a test under way takes answers to its own questions", c5.get("leccion3/1/1").verdict === "right");
  ck("but not to the lesson's other questions", c5.get("leccion3/1/2").verdict === "wrong");

  let att = withAttemptStarted([], "2026-11-28T13:39:04Z");
  att = withAttemptStarted(att, "2026-11-28T16:37:01Z");
  att = withAttemptEnded(att, ms("2026-11-28T17:02:14Z"));
  ck("a restart and then a finish keep one span", att.length === 1 && att[0][0] === ms("2026-11-28T13:39:04Z") && att[0][1] === ms("2026-11-28T17:02:14Z"));
  att = withAttemptStarted(att, "2026-12-03T10:00:00Z");
  ck("a test days later is a span of its own, under way", att.length === 2 && att[1][1] === 0);
  ck("a test begun before attempts were kept gets one", attemptsOf({ test: { started: "2026-11-28T23:59:16Z" } }).length === 1);
}

console.log("\nStats counts the test's own questions");
{
  const { sectionPools, statsQuestions } = await import("../../src/lib/lessonTest.js");
  const { DIALOGUE_OF } = await import("../../src/data/exercises/es/dialogues.js");
  const q = statsQuestions(sectionPools({ cards: [], sheets: [EXERCISES_BY_ID.leccion1], dialogue: DIALOGUE_OF.leccion1 }));
  ck("Lesson 1's Grammar is Sheet 1's 16 conjugation items", q.grammar.length === 16 && q.grammar.every((k) => k.startsWith("leccion1/1/")), q.grammar.length);
  ck("its Sentences are the dialogue's lines and Sheet 4's sentences",
    q.sentenceKeys.some((k) => k.startsWith("dialogo-leccion1/")) && q.sentenceKeys.some((k) => k.startsWith("leccion1/4/")) &&
    q.sentenceKeys.every((k) => k.startsWith("dialogo-leccion1/") || k.startsWith("leccion1/4/")));
  ck("the word list and the true-or-false questions count in no row",
    ![...q.grammar, ...q.sentenceKeys].some((k) => k.startsWith("leccion1/3/") || k.startsWith("leccion1/5/")));
  const m = masteryByLesson({ exercisesById: EXERCISES_BY_ID, dialoguesById: DIALOGUES_BY_ID, answers: [], questions: { leccion1: q } }).leccion1;
  ck("and Stats counts exactly those", m.grammar.total === 16 && m.sentences.total === q.sentenceKeys.length && !m.text);
  const rated = lessonRating({ words: { total: 10, seen: 10, remembered: 9 }, grammar: { total: 16, right: 15, tried: 16 }, sentences: { total: 30, right: 20, tried: 25 } });
  ck("the rating takes Sentences as its third part", rated === "learning");
}

const n = ck.fails();
console.log(n ? `\n  FAILED: ${n}` : "\n  all checks passed");
process.exit(n ? 1 : 0);
