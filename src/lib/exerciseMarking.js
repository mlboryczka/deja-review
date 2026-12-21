// The answer key for Spanish Exercises and Dialogues: the key every place marks
// by (markingKey.js), with the lists of real words a letter away from the
// sheets' words. Everything the key has is here too.
//
// The lists are large, so what the app opens with imports markingKey.js, and
// only the pages that mark exercises, their Stats and the server import this
// (2026-12-21). Flashcards leave a letter off to the server (cardMarking.js).

import { makeMarking, SPANISH_KEY } from "./markingKey.js";
import { NEAR_WORDS } from "../data/lessons/es/nearWords.js";

export * from "./markingKey.js";

export const SPANISH_RULES = { ...SPANISH_KEY, nearWords: NEAR_WORDS };
export const SPANISH_MARKING = makeMarking(SPANISH_RULES);
export const { isAnswered, markByKey, typedText, keyAnswer, keyReason, markedNow, acceptedNow, matchesAccepted, isAccepted } = SPANISH_MARKING;
