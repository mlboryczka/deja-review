// The lesson test of sentences alone (owner, 2026-12-11): for a lesson with
// test sentences (src/data/exercises/es/pruebas.js), the test is 20 of them
// to translate into Spanish and nothing else.
//
// What must hold, in plain words:
//   - every bank has 40 sentences or more, each with English and Spanish, and
//     every word card of its lesson in at least two of them;
//   - a test asks 20, and between them every word card the bank uses; two
//     attempts don't ask the same 20;
//   - passing needs 16 of 20, and the test stops at the fifth wrong;
//   - a pass keeps the cards of the sentences got wrong in the daily cards,
//     though the lesson goes off, and only those;
//   - the sentences are the lesson's one row on Stats, and count for that
//     lesson;
//   - a lesson test passed before this keeps its result (owner, 2026-12-11:
//     "keep the log that i passed tests for lessons 1 and 2").
//
// No browser and no network.

import { checker } from "../check.mjs";
import { newTest, scoreTest, partsOf, missedCards, withFinish, keptInDaily, masteredOf, sectionPools, statsQuestions, testItems, endingLine, PER_PART } from "../../src/lib/lessonTest.js";
import { TEST_SHEETS, TEST_SHEET_OF } from "../../src/data/exercises/es/pruebas.js";
import { EXERCISES_BY_ID, EXERCISE_LESSONS } from "../../src/data/exercises/es/index.js";
import { findItem, markByKey, answersOf } from "../../src/lib/exerciseMarking.js";
import { lessonOfKey } from "../../src/lib/lessonMastery.js";
import { onCards } from "../../src/lib/lessonChoice.js";
import { SPANISH_SIDE } from "../../src/lib/spanishMastery.js";
import { SPANISH } from "../../src/data/lessons/es/index.js";
import { bankProblems } from "../../scripts/check-test-banks.mjs";

const ck = checker();
const seeded = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

console.log("\nThe banks");
{
  const problems = await bankProblems();
  ck(`every Spanish lesson has a bank, each of 40 or more, every word card in two or more`, TEST_SHEETS.map((s) => s.lesson).join() === SPANISH.LESSONS.map((l) => l.id).join() && problems.length === 0, problems.slice(0, 6).join("; "));
  ck("each bank is found as an exercise item, for marking, but isn't on the Exercises page's list",
    TEST_SHEETS.every((s) => EXERCISES_BY_ID[s.id] === s && findItem(EXERCISES_BY_ID, `${s.id}/1/1`)?.item === s.exercises[0].items[0])
    && !EXERCISE_LESSONS.some((l) => l.id.startsWith("prueba-")));
  const unright = TEST_SHEETS.flatMap((s) => s.exercises[0].items.flatMap((it) => answersOf(it).filter((a) => markByKey(it, a)?.verdict !== "right").map((a) => `${s.id}: ${a}`)));
  ck("the answer key marks every answer it holds as right", unright.length === 0, unright.slice(0, 4).join("; "));
  ck("its answers count for its lesson", lessonOfKey("prueba-leccion3/1/7") === "leccion3" && lessonOfKey("leccion8-anexo/2/1") === "leccion8");
  ck("Spanish lessons say which bank is theirs, and an id with no lesson has none", SPANISH_SIDE.testSheetOf("leccion2") === TEST_SHEET_OF.leccion2 && SPANISH_SIDE.testSheetOf("leccion12-2") === TEST_SHEET_OF["leccion12-2"] && SPANISH_SIDE.testSheetOf("leccion99") === null);
}

// A deck of the lesson's cards, with row ids.
async function deckOf(lesson) {
  const { LESSON } = await import(`../../src/data/lessons/es/${lesson}.js`);
  return LESSON.cards.map(([f, b], i) => ({ id: 1000 + i, row_id: 1000 + i, f, b, source: `lesson:${lesson}` }));
}

console.log("\nWhat is asked");
for (const sheet of TEST_SHEETS) {
  const cards = await deckOf(sheet.lesson);
  const used = new Set(testItems(sheet).flatMap((e) => e.item.words));
  let allCovered = true, allTwenty = true, cardsFound = true;
  const picks = [];
  for (let seed = 1; seed <= 40; seed++) {
    const t = newTest({ lessonId: sheet.lesson, cards, testSheet: sheet, now: Date.parse("2026-12-11T15:00:00Z"), rng: seeded(seed) });
    if (t.design !== "sentences" || t.items.length !== PER_PART || t.cards.length || t.sentences.length) allTwenty = false;
    const words = new Set(t.items.flatMap((e) => findItem(EXERCISES_BY_ID, e.k).item.words));
    if ([...used].some((w) => !words.has(w))) allCovered = false;
    for (const e of t.items) {
      const want = findItem(EXERCISES_BY_ID, e.k).item.words.map((w) => String(cards.find((c) => c.f === w)?.row_id));
      if (want.join() !== (e.c || []).join()) cardsFound = false;
    }
    picks.push(t.items.map((e) => e.k).sort().join());
  }
  ck(`${sheet.lesson}: 20 sentences and nothing else, every word card among them (40 draws)`, allTwenty && allCovered);
  ck(`${sheet.lesson}: each sentence keeps its word cards' row ids`, cardsFound);
  ck(`${sheet.lesson}: the draws differ`, new Set(picks).size > 30, `${new Set(picks).size} different of 40`);
}

console.log("\nPassing, and the cards kept");
{
  const sheet = TEST_SHEET_OF.leccion1;
  const cards = await deckOf("leccion1");
  const t = newTest({ lessonId: "leccion1", cards, testSheet: sheet, now: Date.parse("2026-12-11T15:00:00Z"), rng: seeded(3) });
  const keys = t.items.map((e) => e.k);
  const answers = (wrong) => (k) => ({ verdict: wrong.includes(k) ? "wrong" : "right" });
  const pass = scoreTest(t, answers(keys.slice(0, 4)));
  ck("one part, Sentences: 16 of 20 passes", partsOf("sentences").map((p) => p.label).join() === "Sentences"
    && Object.keys(pass.parts).join() === "text" && pass.complete && pass.passed && pass.parts.text.right === 16);
  const five = scoreTest({ ...t, items: t.items }, (k) => (keys.slice(0, 5).includes(k) ? { verdict: "wrong" } : null));
  ck("the fifth wrong stops it", five.failed && !five.complete && five.failedPart === "text"
    && endingLine(five, "sentences") === "That was your fifth wrong sentence, so you can’t reach the 16 you need.");
  const missed = missedCards(t, answers(keys.slice(0, 4)));
  const expect = new Set(t.items.slice(0, 4).flatMap((e) => e.c));
  ck("the cards of the 4 sentences got wrong are the ones kept", missed.length === expect.size && missed.every((id) => expect.has(id)));
  const done = withFinish({ test: t, att: [[Date.parse(t.started), 0]] }, pass, "sentences", Date.parse("2026-12-11T16:00:00Z"), missed);
  ck("the result keeps them, with the design", done.result.passed && done.result.design === "sentences" && done.result.keep.join() === missed.join() && done.test === null);
  const failed = withFinish({ test: t }, five, "sentences", Date.now(), missedCards(t, (k) => (keys.slice(0, 5).includes(k) ? { verdict: "wrong" } : null)));
  ck("a test not passed keeps none (the whole lesson stays)", !failed.result.passed && !failed.result.keep);
  const kept = keptInDaily({ leccion1: done, leccion2: failed });
  const card = cards.find((c) => String(c.row_id) === missed[0]);
  const other = cards.find((c) => !missed.includes(String(c.row_id)));
  const opts = { scope: "all", lessonsOn: new Set(), lessonIds: ["leccion1"], keptOn: kept.cards };
  ck("a kept card is dealt though Lesson 1 is off, and another Lesson 1 card isn't", onCards(card, opts) && !onCards(other, opts) && kept.sig.length > 0);
}

console.log("\nStats, and results kept from before");
{
  const sheet = TEST_SHEET_OF.leccion3;
  const cards = await deckOf("leccion3");
  const q = statsQuestions(sectionPools({ cards, sheets: SPANISH_SIDE.sheetsOf("leccion3"), dialogues: SPANISH_SIDE.dialoguesOf("leccion3"), testSheet: sheet }));
  ck("Stats counts the bank's sentences, and no Vocab or Grammar", q.vocab.length === 0 && q.grammar.length === 0 && q.sentenceCards.length === 0
    && q.sentenceKeys.join() === testItems(sheet).map((e) => e.k).join());
  // The owner's Lesson 1 and 2 passes, as kept on his account.
  const before = {
    leccion1: { result: { at: "2026-11-28T17:02:14.588Z", dailyOff: true, design: "kind", parts: { grammar: { right: 15, total: 16 }, text: { right: 19, total: 20 }, words: { right: 20, total: 20 } }, passed: true } },
    leccion2: { result: { at: "2026-11-28T17:16:12.878Z", dailyOff: true, parts: { grammar: { right: 17, total: 20 }, text: { right: 14, total: 16 }, words: { right: 18, total: 20 } }, passed: true } },
  };
  ck("Lessons 1 and 2 passed before stay Mastered, each with its sections as they were", masteredOf(before).has("leccion1") && masteredOf(before).has("leccion2")
    && partsOf("kind").filter((p) => before.leccion1.result.parts[p.id]).map((p) => p.label).join() === "Vocab,Grammar,Sentences"
    && partsOf(undefined).filter((p) => before.leccion2.result.parts[p.id]).map((p) => p.label).join() === "Vocab,Grammar,Text"
    && keptInDaily(before).sig === "");
}

ck.done();
