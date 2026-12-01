// A Spanish lesson's test (see LessonTestPage.jsx), with Spanish's sheets and
// dialogues. A file of its own so that a test loads one course's sheets and
// not the other's, as ExercisesPageEs does.
import LessonTestPage from "./LessonTestPage";
import { SPANISH_EXERCISES_PACK, SPANISH_DIALOGUES_PACK } from "./data/exercises/es/packs.js";
import { SPANISH_SIDE } from "./lib/spanishMastery.js";

const SIDE = { ...SPANISH_SIDE, exercisesPack: SPANISH_EXERCISES_PACK, dialoguesPack: SPANISH_DIALOGUES_PACK };

export default function LessonTestPageEs(props) {
  return <LessonTestPage side={SIDE} {...props} />;
}
