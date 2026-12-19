// A student's answers as FSRS histories. Pure. Read by the server
// (api/fsrs-fit.js): the fitting learns the student's settings from these, and
// every card's memory estimate is worked out from its own history again
// whenever the settings change.
//
// A history is one card asked one way round, from card_reviews: only the
// answers FSRS counted (the first of each day, and since 2026-10-14 the repeat
// after a miss), in the order they were given.

import { createEmptyCard } from "ts-fsrs";
import { toFsrsTime, scheduler as current, Rating, State, nextCard } from "./spacedRepetition.js";

const DAY_MS = 86400000;

// The student's day an answer falls on, as a whole number: days 4am to 4am in
// their own time zone (lib/studyDay.js). Two answers' difference is the number
// of days FSRS counts between them.
export const studyDayNumber = (ms, timeZone) => Math.floor(toFsrsTime(ms, timeZone) / DAY_MS);

// card_reviews rows → [{ key, cardId, dir, fresh, seed, answers: [{ at, got }] }]
//
// `fresh`: the history starts at the card's very first answer. Only those can
// teach the fitting, which needs to see a card from the beginning.
//
// A card answered before the app kept every answer (2026-09-14) starts from
// the state it had then, read off its first recorded answer (`seed`). And
// "Reset all progress" puts a card back to never answered while keeping its
// answers on record, so its history starts again at the last answer it was
// given as a new card.
export function buildHistories(rows) {
  const byItem = new Map();
  for (const r of rows || []) {
    if (!r || !r.counted) continue;
    const at = Date.parse(r.answered_at);
    if (!Number.isFinite(at)) continue;
    const dir = r.direction === "en" ? "en" : "fr";
    const key = `${r.card_id}:${dir}`;
    if (!byItem.has(key)) byItem.set(key, []);
    byItem.get(key).push({ r, at });
  }
  const out = [];
  for (const [key, list] of byItem) {
    list.sort((a, b) => a.at - b.at);
    let start = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].r.state_before === State.New) { start = i; break; }
    }
    const first = list[start].r;
    const fresh = (first.state_before ?? State.New) === State.New;
    out.push({
      key,
      cardId: first.card_id,
      dir: key.endsWith(":en") ? "en" : "fr",
      fresh,
      seed: fresh ? null : {
        state: first.state_before,
        stability: first.stability_before,
        difficulty: first.difficulty_before,
        last_review: first.last_review_before,
      },
      // `seen`: when the card was last answered before this one, as recorded
      // with it. A lesson test's answer (2026-11-29) is scored from the
      // card's last answer of any kind, practice included, which can be later
      // than its last counted one; for every other answer they are the same.
      // `zone`: the time zone it was given in, which decides its study day.
      answers: list.slice(start).map(({ r, at }) => ({ at, got: !!r.correct, seen: Date.parse(r.last_review_before ?? ""), zone: r.time_zone || null })),
    });
  }
  return out;
}

// What the fitting is given: each fresh history as right/wrong grades (3 / 1)
// with the days between them. The first answer's gap is 0. A second answer on
// the same day is the repeat after a miss, which FSRS counts since 2026-10-14
// (lib/spacedRepetition.js), at a gap of 0 days; before then such answers
// weren't counted, so no history holds one.
//
// The gap is from when the student last saw the card, as the app scored the
// answer: the last counted answer, or a practice one after it (lastSeen). Days
// are counted in the time zone each answer was given in, and `timeZone` only
// where an old answer didn't keep one. Both went by the last counted answer and
// today's zone until 2026-12-19, which made some gaps too long.
const lastSeen = (counted, seen) => (Number.isFinite(seen) && !(seen <= counted + 1000) ? seen : counted);

export function fittingSequences(histories, timeZone) {
  const seqs = [];
  for (const h of histories) {
    if (!h.fresh) continue;
    const reviews = [];
    let prev = null;
    for (const a of h.answers) {
      const day = (ms) => studyDayNumber(ms, a.zone || timeZone);
      const gap = prev === null ? 0 : day(a.at) - day(lastSeen(prev, a.seen));
      if (gap < 0) continue;
      reviews.push({ rating: a.got ? 3 : 1, deltaT: gap, at: a.at });
      prev = a.at;
    }
    if (reviews.length >= 2) seqs.push(reviews);
  }
  return seqs;
}

// A history's memory estimate under a set of settings: its answers played
// through FSRS in order, exactly as the app schedules them one at a time.
// Returns { stability, difficulty, lastAnswerAt }.
export function replayHistory(h, { sched = current, timeZone } = {}) {
  const t = (ms, a) => new Date(toFsrsTime(ms, a.zone || timeZone));
  const first = h.answers[0];
  let card = createEmptyCard(t(first.at, first));
  let last = NaN;
  if (!h.fresh) {
    last = h.seed.last_review ? Date.parse(h.seed.last_review) : NaN;
    card = {
      ...card,
      state: h.seed.state ?? State.Review,
      stability: h.seed.stability ?? 0,
      difficulty: h.seed.difficulty ?? 0,
      reps: 1,
      last_review: undefined,
    };
  }
  for (const a of h.answers) {
    // Scored from when the student last saw the card, in the time zone this
    // answer was given in, as the app does.
    if (Number.isFinite(last) && card.state !== State.New) card = { ...card, last_review: t(lastSeen(last, a.seen), a) };
    card = nextCard(card, t(a.at, a), a.got ? Rating.Good : Rating.Again, sched);
    last = a.at;
  }
  return { stability: card.stability, difficulty: card.difficulty, lastAnswerAt: h.answers[h.answers.length - 1].at };
}
