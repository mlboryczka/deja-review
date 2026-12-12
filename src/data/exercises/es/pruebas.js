// A lesson's test sentences (owner, 2026-12-11). The lesson test is 20
// sentences to translate into Spanish and nothing else: "the point is to
// actually pass the module and remove the cards. that means 'mastered'", and
// knowing the lesson is writing sentences with its words and its grammar,
// not reciting its dialogue (owner: "design tests that integrate all the
// vocab into a number of sentences that a student would be expected to be
// able to write with that lesson in mind"; "don't keep vocab and grammar,
// it's a waste of time").
//
// Each bank (pruebas/<lesson>.js) is about 40 sentences written for the test:
// only that lesson's and earlier lessons' words and grammar, "you" marked
// (tú), (usted) or (ustedes), and every word card of the lesson in at least
// two sentences, so that each test can pick a different 20 and still use
// every one (lib/lessonTest.js newTestBySentences). An item's `words` are the
// lesson's word cards it uses, as their Spanish fronts: a missed sentence
// keeps those cards in the daily cards when the test is passed. Written by
// a helper and checked by an independent native-teacher reader;
// scripts/check-test-banks.mjs checks the coverage.
//
// Each bank is a sheet of one exercise, "prueba-<lesson>", so its sentences
// are marked and kept as any exercise item is (api/_lib/exercises.js), with
// keys "prueba-leccion1/1/7". It is in EXERCISES_BY_ID for that, and not in
// the Exercises page's list. lib/lessonMastery.js lessonOfExercises gives
// its lesson. Every Spanish lesson has one: Lessons 1 to 4 since 2026-12-11,
// Lessons 5 to 23 since 2026-12-12 (owner: "fix the rest of the lessons for
// spanish"). French lessons have none, and keep the test by kind.

import { TITLES } from "./titles.js";
import leccion1 from "./pruebas/leccion1.js";
import leccion2 from "./pruebas/leccion2.js";
import leccion3 from "./pruebas/leccion3.js";
import leccion4 from "./pruebas/leccion4.js";
import leccion5 from "./pruebas/leccion5.js";
import leccion6 from "./pruebas/leccion6.js";
import leccion7_1 from "./pruebas/leccion7-1.js";
import leccion7_2 from "./pruebas/leccion7-2.js";
import leccion7_3 from "./pruebas/leccion7-3.js";
import leccion8 from "./pruebas/leccion8.js";
import leccion9 from "./pruebas/leccion9.js";
import leccion10 from "./pruebas/leccion10.js";
import leccion11 from "./pruebas/leccion11.js";
import leccion12_1 from "./pruebas/leccion12-1.js";
import leccion12_2 from "./pruebas/leccion12-2.js";
import leccion13 from "./pruebas/leccion13.js";
import leccion14 from "./pruebas/leccion14.js";
import leccion15 from "./pruebas/leccion15.js";
import leccion16 from "./pruebas/leccion16.js";
import leccion17 from "./pruebas/leccion17.js";
import leccion18 from "./pruebas/leccion18.js";
import leccion19 from "./pruebas/leccion19.js";
import leccion20 from "./pruebas/leccion20.js";
import leccion21 from "./pruebas/leccion21.js";
import leccion22 from "./pruebas/leccion22.js";
import leccion23 from "./pruebas/leccion23.js";

const BANKS = {
  leccion1, leccion2, leccion3, leccion4, leccion5, leccion6,
  "leccion7-1": leccion7_1, "leccion7-2": leccion7_2, "leccion7-3": leccion7_3, leccion8, leccion9, leccion10,
  leccion11, "leccion12-1": leccion12_1, "leccion12-2": leccion12_2, leccion13, leccion14, leccion15,
  leccion16, leccion17, leccion18, leccion19, leccion20, leccion21,
  leccion22, leccion23,
};

export const TEST_SHEETS = Object.entries(BANKS).map(([lesson, items]) => ({
  id: `prueba-${lesson}`,
  lesson,
  title: TITLES[lesson] || lesson,
  textOf: lesson,
  exercises: [{
    n: 1,
    number: 1,
    title: "Prueba",
    instruction: "Traducir al español.",
    english: "Translate into Spanish.",
    items,
  }],
}));

// A lesson's test sheet, or none.
export const TEST_SHEET_OF = Object.fromEntries(TEST_SHEETS.map((s) => [s.lesson, s]));
