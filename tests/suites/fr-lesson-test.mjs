// A French lesson's test, and French Stats by part (2026-12-01; owner: French
// and Spanish with "the same components at the same level of completion, same
// evaluation frameworks").
//
// What must hold, in plain words:
//   - every French exercise goes to exactly one place: left out (it needs the
//     lesson's text), the word list (the cards' job), Grammar or Sentences;
//     the ones the rules name go where they say;
//   - a French lesson's test draws on all its sheets and dialogues (Leçon 6
//     has three of each), and Leçon 7's annex is Leçon 7's;
//   - every French lesson gets a test with up to 20 questions a section and
//     nothing asked twice; the 12 lessons with nothing for a section have no
//     such section (owner: "Test the sections it has");
//   - passing needs 80% in each section the test has;
//   - French tests are kept under their own key, not Spanish's;
//   - a French answer's key leads to its lesson (Leçon 6's second dialogue
//     is Leçon 6), and Spanish's still to theirs;
//   - French Stats counts Exercises and Dialogues answers in Grammar and
//     Sentences, every sheet and dialogue of a lesson in its rows, and an
//     answer given in a test always counts.
//
// No browser and no network.

import { checker } from "../check.mjs";
import { newTest, scoreTest, sectionPools, sectionOfExercise, needsTheText, testsOf, testsKeyOf, TESTS_KEY, FR_TESTS_KEY, PER_PART, repeats, cardTexts, itemTexts } from "../../src/lib/lessonTest.js";
import { lessonOfKey, frenchLessonOf } from "../../src/lib/lessonMastery.js";
import { EXERCISE_LESSONS, EXERCISES_BY_ID } from "../../src/data/exercises/fr/index.js";
import { DIALOGUES_BY_ID } from "../../src/data/exercises/fr/dialogues.js";
import { FRENCH_SIDE, lessonRows } from "../../src/lib/frenchMastery.js";
import { catalogueFor } from "../../src/data/lessons/byCourse.js";
import { findItem } from "../../src/lib/exerciseMarking.js";
import { DIALOGUE_PREFIX } from "../../src/lib/dialogueRounds.js";

const ck = checker();
const LESSONS = catalogueFor("fr").LESSONS;
const lessonOf = (id) => LESSONS.find((l) => l.id === id);
const seeded = (s) => () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
// A student's deck holding every card of the lesson, as the app holds them.
const deckOf = (l) => l.cards.map(([f, b, category], i) => ({ id: i + 1, row_id: i + 1, f, b, category, source: `lesson:${l.id}#c${i}` }));
const sectionOfLesson = (l) => { const m = new Map(l.cards.map(([f, , , s]) => [f, s || ""])); return (c) => m.get(c.f) || ""; };
const testOf = (l, seed = 1) => newTest({
  lessonId: l.id, cards: deckOf(l), sectionOf: sectionOfLesson(l), sheets: FRENCH_SIDE.sheetsOf(l.id), dialogues: FRENCH_SIDE.dialoguesOf(l.id), course: "fr", rng: seeded(seed), now: 0,
});

console.log("\nWhere each French exercise goes");
{
  const where = {};
  const nowhere = [];
  for (const sheet of EXERCISE_LESSONS) for (const ex of sheet.exercises) {
    const w = sectionOfExercise(ex, "fr");
    where[`${sheet.id}/${ex.n}`] = w;
    if (!w) nowhere.push(`${sheet.id}/${ex.n} ${ex.title}`);
  }
  ck("every French exercise has a place", nowhere.length === 0, nowhere.join("; "));
  const is = (key, w, why) => ck(`${key} is ${w}: ${why}`, where[key] === w, where[key]);
  is("lecon1/1", "grammar", "Conjugaison, être in each gap");
  is("lecon1/3", "words", "\"Say each word or phrase in French\"");
  is("lecon1/4", "sentences", "Traduction, whole sentences");
  is("lecon1/5", "text", "true or false about the dialogue");
  is("lecon7/1", "grammar", "\"Conjuguer tous les verbes du dialogue\", but each item names its verb");
  is("lecon16/3", "text", "\"Relever tous les pronoms COD dans le texte\"");
  is("lecon15/3", "text", "\"Traduire le dialogue en anglais\"");
  is("lecon15-2/3", "grammar", "\"Transposer le texte suivant\": the exercise gives the text");
  is("lecon13/7", "grammar", "titled Traduction, but \"Rewrite each sentence with ne … que\"");
  is("lecon4/5", "grammar", "\"Say each one in French, with the right possessive\", as Spanish's Gramática");
  is("lecon12/3", "grammar", "\"Grammaire et traduction\", as Spanish's \"Gramática y traducción\"");
  is("imperatif/1", "grammar", "Basique, \"Turn each piece of advice into an order\"");
  is("imperatif/3", "sentences", "Intermédiaire, \"Translate each order into French\"");
  is("gerondif/1", "sentences", "\"Translate each sentence into English, then say whether…\"");
  is("lecon7-annexe/1", "sentences", "Lecture, sentences into English");
  is("communication/3", "sentences", "\"Say each sentence in French\"");
  ck("the French rules don't apply to Spanish: Spanish still reads its own words", needsTheText(EXERCISES_BY_ID.lecon7.exercises.find((e) => e.n === 1), "es") === false);
}

console.log("\nA lesson's sheets and dialogues");
{
  ck("Leçon 6 has its three sheets", FRENCH_SIDE.sheetsOf("lecon6").map((s) => s.id).join() === "lecon6-1,lecon6-2,lecon6-3");
  ck("and its three dialogues", FRENCH_SIDE.dialoguesOf("lecon6").map((d) => d.lesson).join() === "lecon6-1,lecon6-2,lecon6-3");
  ck("Leçon 7's annex is Leçon 7's", FRENCH_SIDE.sheetsOf("lecon7").map((s) => s.id).join() === "lecon7,lecon7-annexe");
  ck("Leçon 1 is not Leçon 10's or 11's", FRENCH_SIDE.sheetsOf("lecon1").map((s) => s.id).join() === "lecon1");
  ck("Leçon 14 has a sheet and no dialogue", FRENCH_SIDE.sheetsOf("lecon14").length === 1 && FRENCH_SIDE.dialoguesOf("lecon14").length === 0);
  ck("Adjectif ou adverbe ? has neither", FRENCH_SIDE.sheetsOf("adverbes").length === 0 && FRENCH_SIDE.dialoguesOf("adverbes").length === 0);
  const t = testOf(lessonOf("lecon6"));
  const fromDialogues = new Set(t.sentences.map((e) => e.k.split("/")[0]));
  ck("Leçon 6's test asks lines of more than one of its dialogues", fromDialogues.size > 1, [...fromDialogues].join());
}

console.log("\nEvery French lesson's test");
{
  const NO_GRAMMAR = ["lecon8", "lecon9", "lecon11", "lecon14", "adverbes", "voiepassive", "condition", "communication", "demonstratifs"];
  // A card of 5 words or more, a note in brackets aside, is a sentence card,
  // as in Spanish: these four have no other.
  const NO_VOCAB = ["pronomsrelatifs", "demonstratifs", "negation", "pronoms"];
  const bad = [];
  const sections = {};
  for (const l of LESSONS) {
    const cardOf = new Map(deckOf(l).map((c) => [String(c.row_id), c]));
    const textsOf = (e) => (e.k.includes(":")
      ? cardTexts(cardOf.get(e.k.split(":")[0]))
      : itemTexts(findItem(e.k.startsWith(DIALOGUE_PREFIX) ? DIALOGUES_BY_ID : EXERCISES_BY_ID, e.k)?.item));
    for (const seed of [1, 2]) {
      const t = testOf(l, seed);
      const score = scoreTest(t, () => null);
      sections[l.id] = Object.entries(score.parts).filter(([, p]) => p.total > 0).map(([id]) => id);
      if (Object.values(score.parts).some((p) => p.total > PER_PART)) bad.push(`${l.id}: a section over ${PER_PART}`);
      const keys = [...t.cards, ...t.items, ...t.sentences].map((e) => e.k);
      if (new Set(keys).size !== keys.length) bad.push(`${l.id}: a question twice`);
      if (keys.some((k) => !k.includes(":") && !findItem(k.startsWith(DIALOGUE_PREFIX) ? DIALOGUES_BY_ID : EXERCISES_BY_ID, k))) bad.push(`${l.id}: a key with no item`);
      // Grammar and Sentences repeat neither Vocab nor each other, as in
      // Spanish: a repeat is asked only in a section asked in full, with
      // nothing fresh left (Leçon 2's 15 grammar sentences include "Comment
      // ___ vas ?", a Vocab card too).
      const pools = sectionPools({ cards: deckOf(l), sectionOf: sectionOfLesson(l), sheets: FRENCH_SIDE.sheetsOf(l.id), dialogues: FRENCH_SIDE.dialoguesOf(l.id), course: "fr" });
      const inFull = {
        grammar: pools.rules.flat().length <= PER_PART,
        sentences: pools.lines.length + pools.sheetSentences.flat().length + pools.sentenceCards.length <= PER_PART,
      };
      const vocab = t.cards.filter((e) => !e.s).map(textsOf);
      const grammar = t.items.filter((e) => !e.s).map(textsOf);
      const sent = [...t.sentences, ...t.items.filter((e) => e.s), ...t.cards.filter((e) => e.s)].map(textsOf);
      const crossG = inFull.grammar ? 0 : grammar.filter((g) => vocab.some((v) => repeats(g, v))).length;
      const crossS = inFull.sentences ? 0 : sent.filter((x) => [...vocab, ...grammar].some((y) => repeats(x, y))).length;
      if (crossG + crossS > 0) bad.push(`${l.id}: ${crossG + crossS} questions repeat another section`);
    }
  }
  ck("no section over 20 questions, no question twice, every key an item, nothing repeated across sections", bad.length === 0, bad.join("; "));
  ck("all 34 French lessons get a test with at least one section", LESSONS.length === 34 && LESSONS.every((l) => sections[l.id].length > 0));
  ck("every lesson has Sentences", LESSONS.every((l) => sections[l.id].includes("text")));
  const noGrammar = LESSONS.filter((l) => !sections[l.id].includes("grammar")).map((l) => l.id).sort();
  ck("the 9 lessons with no grammar exercise have no Grammar section", noGrammar.join() === [...NO_GRAMMAR].sort().join(), noGrammar.join());
  const noVocab = LESSONS.filter((l) => !sections[l.id].includes("words")).map((l) => l.id).sort();
  ck("the 4 lessons with only sentence cards have no Vocab section", noVocab.join() === [...NO_VOCAB].sort().join(), noVocab.join());
  ck("12 lessons miss a section and 22 have all three", new Set([...NO_GRAMMAR, ...NO_VOCAB]).size === 12 && LESSONS.filter((l) => sections[l.id].length === 3).length === 22);
  ck("only Les démonstratifs is tested on Sentences alone", LESSONS.filter((l) => sections[l.id].length === 1).map((l) => l.id).join() === "demonstratifs");
  const s1 = scoreTest(testOf(lessonOf("lecon1")), () => null);
  ck("Leçon 1: Vocab 20, Grammar 16 (être, every sentence), Sentences 20", s1.parts.words.total === 20 && s1.parts.grammar.total === 16 && s1.parts.text.total === 20,
    `${s1.parts.words.total}, ${s1.parts.grammar.total}, ${s1.parts.text.total}`);
  const g = testOf(lessonOf("gerondif"));
  const gGrammar = g.items.filter((e) => !e.s);
  ck("Le gérondif's Grammar is its \"simultanéité ou manière\" blanks", gGrammar.length > 0 && gGrammar.every((e) => findItem(EXERCISES_BY_ID, e.k)?.item?.gaps), gGrammar.map((e) => e.k).join());
}

console.log("\nPassing a test with a section missing");
{
  const t = testOf(lessonOf("lecon8"));
  const s0 = scoreTest(t, () => null);
  ck("Leçon 8's test has Vocab and Sentences, no Grammar", s0.parts.words.total === 20 && s0.parts.grammar.total === 0 && s0.parts.text.total === 20, JSON.stringify(s0.parts));
  // Vocab: the first `vocabRight` cards right. Sentences: every written one
  // right (answerOf), and the first `cardsRight` sentence cards.
  const answered = (vocabRight, cardsRight) => {
    let v = 0, x = 0;
    return { ...t, cards: t.cards.map((e) => ({ ...e, r: e.s ? x++ < cardsRight : v++ < vocabRight })) };
  };
  const right = () => ({ verdict: "right" });
  const written = t.sentences.length + t.items.filter((e) => e.s).length;
  const cardsNeeded = Math.max(0, 16 - written);
  const pass = scoreTest(answered(16, cardsNeeded), right);
  ck("16 of 20 in Vocab and 16 of 20 in Sentences passes", pass.complete && pass.passed, JSON.stringify(pass.parts));
  const fail = scoreTest(answered(15, 99), right);
  ck("15 of 20 in Vocab fails, however good Sentences is", fail.complete && !fail.passed);
}

console.log("\nWhere French tests are kept");
{
  const user = { user_metadata: { [TESTS_KEY]: { leccion1: { result: { passed: true } } }, [FR_TESTS_KEY]: { lecon1: { result: { passed: true } } } } };
  ck("French tests have a key of their own", testsKeyOf("fr") === "lesson_tests" && testsKeyOf("es") === "es_lesson_tests");
  ck("French reads French's", Object.keys(testsOf(user, "fr")).join() === "lecon1");
  ck("Spanish reads Spanish's, as before", Object.keys(testsOf(user)).join() === "leccion1" && Object.keys(testsOf(user, "es")).join() === "leccion1");
}

console.log("\nWhich lesson an answer is");
{
  ck("a line of Leçon 6's second dialogue is Leçon 6's", lessonOfKey(`${DIALOGUE_PREFIX}lecon6-2/1/3`, "fr") === "lecon6");
  ck("an item of Leçon 7's annex is Leçon 7's", lessonOfKey("lecon7-annexe/2/1", "fr") === "lecon7");
  ck("Leçon 15's second sheet is Leçon 15's", frenchLessonOf("lecon15-2") === "lecon15");
  ck("a topic lesson is itself", lessonOfKey("subjonctifpasse/3/1", "fr") === "subjonctifpasse");
  ck("Spanish Lesson 7's part 1 is still a lesson of its own", lessonOfKey("leccion7-1/2/1") === "leccion7-1" && lessonOfKey(`${DIALOGUE_PREFIX}leccion7-1/1/1`) === "leccion7-1");
  ck("and Spanish Lesson 8's annex is Lesson 8's", lessonOfKey("leccion8-anexo/1/1") === "leccion8");
}

console.log("\nFrench Stats by part");
{
  const now = Date.parse("2026-12-01T12:00:00Z");
  const l6 = lessonOf("lecon6");
  const cards = deckOf(l6);
  const at = (d) => new Date(now - d * 86400000).toISOString();
  const pools = sectionPools({ cards, sectionOf: sectionOfLesson(l6), sheets: FRENCH_SIDE.sheetsOf("lecon6"), dialogues: FRENCH_SIDE.dialoguesOf("lecon6"), course: "fr" });
  const grammarKey = pools.rules.flat()[0].k;
  const lineKeys = pools.lines.map((q) => q.k);
  const secondDialogue = lineKeys.find((k) => k.startsWith(`${DIALOGUE_PREFIX}lecon6-2/`));
  const answers = [
    { key: grammarKey, verdict: "right", answeredAt: at(20), hints: 0 },
    { key: secondDialogue, verdict: "almost", answeredAt: at(20), hints: 0 },
    { key: lineKeys[0], verdict: "wrong", answeredAt: at(20), hints: 0 },
    // Redone the next day: doesn't count, as in Spanish (REDO_GAP_DAYS).
    { key: lineKeys[0], verdict: "right", answeredAt: at(19), hints: 0 },
  ];
  const rows = lessonRows({ answers, tests: {}, lessons: LESSONS, cards, now });
  const r = rows.lecon6;
  ck("Leçon 6 has Vocab, Grammar and Sentences rows", !!r && r.vocab.total > 0 && r.grammar.total > 0 && r.sentences.total > 0);
  ck("Grammar counts the French exercise answer", r.grammar.tried === 1 && r.grammar.right === 1, JSON.stringify(r.grammar));
  ck("Grammar is out of every grammar item of the three sheets", r.grammar.total === pools.rules.flat().length, `${r.grammar.total}`);
  ck("Sentences counts a line of Leçon 6's second dialogue, Almost as right", r.sentences.tried === 2 && r.sentences.almost === 1, JSON.stringify(r.sentences));
  ck("a redo the next day doesn't replace the first answer: 1 written sentence right", r.sentences.right < 2, String(r.sentences.right));
  // An answer given in a test always counts (owner, 2026-11-29), French too.
  const tests = { lecon6: { att: [[now - 19 * 86400000 - 3600000, now - 19 * 86400000 + 3600000]] } };
  const r2 = lessonRows({ answers, tests, lessons: LESSONS, cards, now }).lecon6;
  ck("the same redo, given in the lesson's test, counts", r2.sentences.right >= 2 && r2.sentences.right > r.sentences.right, `${r.sentences.right} then ${r2.sentences.right}`);
  ck("a lesson with no sheet or dialogue has no rows (Adjectif ou adverbe ?)", !rows.adverbes);
  ck("a lesson not in the deck has no rows: Stats doesn't show it", !rows.lecon1);
  // A lesson's questions are worked out once for the same cards; its cards'
  // schedules are read afresh every time, so Stats after a reset is right.
  const seenCards = cards.map((c) => ({ ...c, fsrs_state: 2, stability: 10, last_review: at(1) }));
  const before = lessonRows({ answers, tests: {}, lessons: LESSONS, cards: seenCards, now }).lecon6;
  const after = lessonRows({ answers, tests: {}, lessons: LESSONS, cards: seenCards.map((c) => ({ ...c, fsrs_state: 0, stability: null, last_review: null })), now }).lecon6;
  ck("a reset shows on Stats at once: every word card seen, then none", before.vocab.seen === before.vocab.total && after.vocab.seen === 0, `${before.vocab.seen} then ${after.vocab.seen} of ${before.vocab.total}`);
}

ck.done();
