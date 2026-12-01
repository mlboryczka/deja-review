// The French Stats page's Grammar and Sentences figures (2026-12-01, owner:
// French and Spanish with "the same components at the same level of
// completion, same evaluation frameworks"), read from the answers kept for
// French Exercises and Dialogues (exercise_answers, migration_036). Until
// then French Stats counted flashcards only, so those answers counted
// nowhere. Loaded only when French Stats opens, so Spanish never downloads
// the French sheets. The figures are worked out in lib/courseMastery.js, as
// Spanish's are.
//
// A French lesson can have several sheets and dialogues, each named after it
// (lessonMastery.js frenchLessonOf): Leçon 6's three parts, Leçon 7's annex,
// Leçon 15's second sheet. Its rows count all of them.

import { EXERCISE_LESSONS, EXERCISES_BY_ID } from "../data/exercises/fr/index.js";
import { DIALOGUES, DIALOGUES_BY_ID } from "../data/exercises/fr/dialogues.js";
import { FRENCH_MARKING } from "./frenchMarking.js";
import { frenchLessonOf } from "./lessonMastery.js";
import { lessonRowsFor, answerForStatsOf, loadMastery } from "./courseMastery.js";

export const FRENCH_SIDE = {
  course: "fr",
  exercisesById: EXERCISES_BY_ID,
  dialoguesById: DIALOGUES_BY_ID,
  sheetsOf: (id) => EXERCISE_LESSONS.filter((s) => frenchLessonOf(s.id) === id),
  dialoguesOf: (id) => DIALOGUES.filter((d) => frenchLessonOf(d.lesson) === id),
  marking: FRENCH_MARKING,
};

// Each French lesson's three rows on Stats (lib/courseMastery.js lessonRowsFor).
export const lessonRows = (args) => lessonRowsFor(FRENCH_SIDE, args);

// One kept row as Stats counts it.
export const answerForStats = (r, accepted) => answerForStatsOf(FRENCH_SIDE, r, accepted);

export const loadFrenchMastery = ({ supabase, userId }) => loadMastery(FRENCH_SIDE, { supabase, userId });
