// Whether a card has been answered, and whether it is Mastered. Pure.
//
// Apart from progress.js, which counts with them, so that the choice of cards
// for a set (sessionQueue.js, which progress.js reads) can ask the same thing:
// a recent card keeps its place in the sets until it is Mastered.

import { State } from "./spacedRepetition.js";
import { sideOf, isTwoWay } from "./directions.js";

const DAY_MS = 86400000;

export const isSeenSide = (side) => (side.fsrs_state ?? State.New) !== State.New;
export const isSeen = (card) =>
  isSeenSide(sideOf(card, "fr")) || (isTwoWay(card) && isSeenSide(sideOf(card, "en")));

// Mastered, as the owner's Users table counts it: every way round it is asked,
// its last answer put the next one at least 21 days later.
export const MASTERED_DAYS = 21;
const isMasteredSide = (side) =>
  isSeenSide(side) && Date.parse(side.next_due_at ?? "") - Date.parse(side.last_review ?? "") >= MASTERED_DAYS * DAY_MS;
export const isMastered = (card) =>
  isMasteredSide(sideOf(card, "fr")) && (!isTwoWay(card) || isMasteredSide(sideOf(card, "en")));
