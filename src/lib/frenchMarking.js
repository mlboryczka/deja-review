// The answer key for French Exercises and Dialogues: the French rules
// (frenchKey.js) with the lists of real words a letter away from the sheets'
// words. As exerciseMarking.js is for Spanish: only the pages that mark
// exercises, their Stats and the server import this.

import { makeMarking } from "./markingKey.js";
import { FRENCH_KEY } from "./frenchKey.js";
import { NEAR_WORDS } from "../data/exercises/fr/nearWords.js";

export * from "./frenchKey.js";

export const FRENCH_RULES = { ...FRENCH_KEY, nearWords: NEAR_WORDS };
export const FRENCH_MARKING = makeMarking(FRENCH_RULES);
export const { isAnswered, markByKey, typedText, keyAnswer, keyReason, markedNow, acceptedNow, matchesAccepted, isAccepted } = FRENCH_MARKING;
