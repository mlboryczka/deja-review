// A French lesson's test (see LessonTestPage.jsx; 2026-12-01, owner: French
// and Spanish with "the same components at the same level of completion"),
// with French's sheets and dialogues: a lesson's every sheet and dialogue
// (Leçon 6 has three of each).
import LessonTestPage from "./LessonTestPage";
import { FRENCH_EXERCISES_PACK, FRENCH_DIALOGUES_PACK } from "./data/exercises/fr/packs.js";
import { FRENCH_SIDE } from "./lib/frenchMastery.js";

const SIDE = { ...FRENCH_SIDE, exercisesPack: FRENCH_EXERCISES_PACK, dialoguesPack: FRENCH_DIALOGUES_PACK };

export default function LessonTestPageFr(props) {
  return <LessonTestPage side={SIDE} {...props} />;
}
