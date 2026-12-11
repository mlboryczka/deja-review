// The Spanish Stats page's Grammar and Sentences figures, read from the
// answers kept for Exercises and Dialogues (es_exercise_answers). Loaded only
// when Spanish Stats opens, so French never downloads the exercises.
//
// The figures are worked out in lib/courseMastery.js, shared with French
// (lib/frenchMastery.js) since 2026-12-01; this file hands it Spanish's
// sheets and dialogues. Each answer is re-marked the way the pages show it,
// and one said in a live class keeps its verdict (lib/courseMastery.js).

import { EXERCISES_BY_ID } from "../data/exercises/es/index.js";
import { TEST_SHEET_OF } from "../data/exercises/es/pruebas.js";
import { DIALOGUES_BY_ID, DIALOGUE_OF } from "../data/exercises/es/dialogues.js";
import { SPANISH_MARKING } from "./exerciseMarking.js";
import { lessonRowsFor, answerForStatsOf, loadMastery } from "./courseMastery.js";

// A Spanish lesson's sheets: its own and any annex (Lesson 8's); its one
// dialogue.
export const SPANISH_SIDE = {
  course: "es",
  exercisesById: EXERCISES_BY_ID,
  dialoguesById: DIALOGUES_BY_ID,
  sheetsOf: (id) => [EXERCISES_BY_ID[id], EXERCISES_BY_ID[`${id}-anexo`]].filter(Boolean),
  dialoguesOf: (id) => [DIALOGUE_OF[id]].filter(Boolean),
  // A lesson's test sentences (data/exercises/es/pruebas.js), or null: its
  // test is then those sentences alone (lib/lessonTest.js).
  testSheetOf: (id) => TEST_SHEET_OF[id] || null,
  marking: SPANISH_MARKING,
};

// Each Spanish lesson's three rows on Stats (lib/courseMastery.js lessonRowsFor).
export const lessonRows = (args) => lessonRowsFor(SPANISH_SIDE, args);

// One kept row as Stats counts it.
export const answerForStats = (r, accepted) => answerForStatsOf(SPANISH_SIDE, r, accepted);

export const loadSpanishMastery = ({ supabase, userId }) => loadMastery(SPANISH_SIDE, { supabase, userId });
