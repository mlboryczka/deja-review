// Spaced-repetition block builder. Pure: no React, no Supabase.
//
// Inputs are the candidate cards (the whole deck, or one lesson's or one
// type's cards when the student has narrowed it) plus tuning knobs. Output is
// one BLOCK: up to `target` cards (BLOCK_SIZE, 50, unless the student chose
// 20, 30 or 100), after which the student sees how it went and can
// carry on with the next.
//
// A block is made of ITEMS: a card asked one way round. A word or phrase card
// is two items, "la pomme → ?" and "apple → ?", each with its own FSRS state
// (lib/directions.js); a grammar or pronunciation card is one. Every rule
// below — due, missed last time, new, well known, answered today — reads the
// item's own direction. The direction setting chooses which items of two-way
// cards are candidates: FR→EN the French-shown ones, EN→FR the English-shown
// ones, Mixed both. One-way cards are candidates in every setting.
//
// FSRS decides when a card the student has seen comes back. It has no opinion
// on which new card comes next or how many — those are this file's decisions,
// agreed with the owner on 2026-09-12 (see the context doc's History).
//
// What goes in, in this order:
//   1. Lapses       missed last time, due today.
//   2. Reviews      due today, most overdue first.
//   3. New          ONLY once the due cards run out. A student who isn't
//                   keeping up with reviews gets no new cards on top; one
//                   who learned a lot yesterday gets review-heavy blocks
//                   until those are done. That is the whole of the new-card
//                   limit — no daily number, no forecast.
//
// That is the order inside a lesson. On Cards, both languages, most of a set
// goes to RECENT cards first (the owner, 2026-12-30, "Build with a month"):
// 30 of a set of 50 for cards from the last month's classes, or added in it,
// at least 10 of the 30 never asked. The other 20 are filled in the order
// above, from the older cards. See `recentPlaces` and `isRecentCard`.
//
// There are no spot-checks. Two well-known cards used to ride along in every
// block, ignoring their due date, as insurance against FSRS being
// over-confident. In the six-month simulation (2026-09-25) they were answered
// right 97% of the time and took about 3% of study time; without them a
// student knew about 3% more for the same time. FSRS's own schedule is the
// check: a card it misjudges comes back and is missed.
//
// "Due today" means due any time before the end of the student's own day, so
// the day's work doesn't grow while they study.
//
// This replaces the old rule of reserving new-card slots BEFORE due work.
// That rule existed so a 1,300-card backlog wouldn't starve new material; the
// owner's call is that a backlog is exactly when new material should wait.
// Since 2026-12-30 that holds for the older cards only: a recent card no
// longer waits for the backlog (above).
//
// ORDER within the block is then randomised. Priority decides *which* cards
// make the block; presenting them in fixed runs (all lapses, then all new) is
// blocked practice, which tests worse than interleaved practice for long-term
// retention. So: pick by priority, then shuffle.
//
// Both of a new word's items are new from the start (agreed with the owner,
// 2026-09-14 — which way is harder differs per student), but a word is asked
// one way a day. Once a card has been answered one way today — a first
// meeting or a review — its other way waits for tomorrow, and a block never
// deals both ways of one card. The second answer the same day comes just
// after seeing the word, and FSRS would take an echo for a recall: on the
// owner's record (2026-10-14), a review whose other way had been answered
// earlier that day was right 90% of the time where FSRS expected 81% (63
// answers); otherwise 79% where it expected 82% (549). So the owner agreed to
// keep a word's two ways apart (2026-10-14); until then only its two FIRST
// meetings were. Of a card's two ways due on one day, the one the order below
// reaches first is dealt (missed last time, else the more overdue); the other
// is dealt tomorrow.
//
// This decides only when an item is shown; FSRS schedules nothing until it
// has been answered.
//
// Each entry is { ...card, shownDir: "fr" | "en", flippable, _bucket: "lapse" |
// "review" | "new" }, or "practice" in a lesson gone through again
// (practiceSession, below). FlashcardApp uses _bucket for the counter, and
// never counts a practice answer; otherwise scoring is driven entirely by FSRS
// state in applyAnswer().

import { State, scheduleAnswer } from "./spacedRepetition.js";
import { endOfLocalDay, localISODate, localISODateDaysAgo, reviewedToday, startOfLocalDay } from "./studyDay.js";
import { lessonIdOf } from "./lessonSource.js";
import { sideOf, sideColumns, directionsOf, isTwoWay, otherDirection, itemKey } from "./directions.js";
import { isSeen, isMastered } from "./mastered.js";

// A block — the set of cards between checkpoints — is this many answers by
// default; `target` is the student's own choice (20, 30, 50 or 100).
export const BLOCK_SIZE = 50;

// Stats' "Last two weeks of class" (progress.js). Not what a set calls recent:
// that is RECENT_DAYS.
export const RECENT_CLASS_DAYS = 14;

// What a set calls recent: a class in the last month (the owner, 2026-12-28:
// "should recent perhaps mean a month?"). This file was replayed on the owner's
// own notebook: 12 weeks from six past dates, 2 study days a week. With 14
// days, a month or two months, 46 or 47 recent cards became Mastered (17 by the
// rules before), but with a month 33 of them came up in more than one class,
// against 29 with 14 days. A month also covers a break, or a spell on the other
// language.
export const RECENT_DAYS = 30;

// A recent card that has been asked keeps its places after the month is over,
// until it is Mastered. This is where that starts: the oldest class a card
// could come from and still be recent on 2026-12-30, the day the rule began.
// Without it, every older card answered before then and not yet Mastered would
// count as recent, which is the backlog the places are there to get past.
export const RECENT_KEPT_SINCE = "2026-11-30";

// The places of a set kept for recent cards, and how many of those are for
// ones never asked: 30 and 10 of a set of 50, the same shares of another size.
// In the replay, with 15 for never-asked cards 34 became Mastered, and with 10,
// 47: more of the ones already started got their reviews. These places replaced
// the Spanish sets' 10 for new class cards (2026-12-08).
const RECENT_SHARE = 0.6;
const RECENT_NEW_SHARE = 0.2;
export const recentPlaces = (setSize) => {
  const size = Number.isFinite(setSize) && setSize > 0 ? setSize : 0;
  return { recent: Math.round(size * RECENT_SHARE), fresh: Math.round(size * RECENT_NEW_SHARE) };
};

// Whether a card is one of the recent ones: in no lesson, and its latest class
// (or the day the student added it) is in the last `recentDays`; or it was, has
// been asked since, and isn't Mastered yet.
export function isRecentCard(card, { now = Date.now(), recentDays = RECENT_DAYS, since = localISODateDaysAgo(recentDays, new Date(now)) } = {}) {
  if (lessonIdOf(card)) return false;
  let latest = "";
  for (const d of classDaysOf(card)) if (d > latest) latest = d;
  if (!latest) return false;
  return latest >= since || (latest >= RECENT_KEPT_SINCE && isSeen(card) && !isMastered(card));
}

const DEFAULTS = Object.freeze({
  target: BLOCK_SIZE,
  // What the student is being taught right now, so its words come before the
  // older pile.
  recentDays: RECENT_DAYS,
});

// These three read one direction's state: sideOf(card, dir), not the card.
function isNewCard(card) {
  // Never answered. fsrs_state is the only authority.
  //
  // This used to also require an empty `dates` array, on the assumption that
  // dates recorded past reviews. They don't — they're the LESSON dates a word
  // appeared on in the cahier, so every parsed card has them and no card ever
  // qualified as new. migration_007 fixes the stored data; this fixes the reader.
  return (card.fsrs_state ?? State.New) === State.New;
}

function dueMs(card) {
  if (!card.next_due_at) return 0;
  const t = new Date(card.next_due_at).getTime();
  return Number.isFinite(t) ? t : 0;
}

// The candidates' items under a direction setting ("fr" | "en" | "mix").
function itemDirections(card, direction) {
  const dirs = directionsOf(card);
  if (dirs.length === 1 || direction === "mix") return dirs;
  return [direction === "en" ? "en" : "fr"];
}

// This card was answered today the OTHER way round, for the first time or
// not. Its item this way waits for tomorrow — see the header.
function answeredOtherWayToday(card, dir, now) {
  if (!isTwoWay(card)) return false;
  const other = sideOf(card, otherDirection(dir));
  if ((other.fsrs_state ?? State.New) === State.New) return false;
  // Asked about a day already over (leftDueCards asks about yesterday), an
  // other way answered since then no longer says whether it was answered that
  // day. It is taken as answered: a way held back yesterday whose other way
  // was answered again this morning was counted as left undone, and
  // "Automatic" eased the target for it (2026-12-03).
  const last = other.last_review ? new Date(other.last_review).getTime() : NaN;
  return reviewedToday(other.last_review, new Date(now)) || last > new Date(now).getTime();
}

function shuffleInPlace(arr, rng = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

// A card the student added themselves, from the tutor chat ("tutor-chat"),
// with "Add to my cards" under a podcast passage ("podcast:<episode id>",
// 2026-10-09), or by approving a card proposed from an Instagram video they
// saved ("instagram:<the post's code>", 2026-12-27, scripts/instagram-saves.mjs).
// None came up in a class, so none has class dates, and
// they are treated alike everywhere the app asks: dated by the day they were
// added (classDaysOf below, and so Stats' areas), left alone by "Replace my
// existing deck" (lib/replaceDeck.js), and given no uncertain class dates by
// the Flashcards check's new-card order (lib/statusChecks.js). One test, so a
// fourth way of adding a card can't be missed in one of those places.
export const addedByStudent = (card) =>
  card?.source === "tutor-chat" ||
  (typeof card?.source === "string" && (card.source.startsWith("podcast:") || card.source.startsWith("instagram:")));

// The classes a card came up in, as YYYY-MM-DD strings.
//
// Notes cards carry them in `dates`. A card the student added themselves
// (addedByStudent: the tutor chat, a podcast passage) came up in no class, so
// it is dated by the day it was added: it counts as recent for a month, then
// joins the older pile as a word seen once.
export function classDaysOf(card, dayOf = localISODate) {
  if (addedByStudent(card) && card.created_at) {
    const t = new Date(card.created_at);
    if (!Number.isNaN(t.getTime())) return [dayOf(t)];
  }
  return (Array.isArray(card?.dates) ? card.dates : []).filter(
    (d) => typeof d === "string" && ISO_DAY.test(d)
  );
}

// How often a card's French is said, per million words; 0 when it can't be
// counted, or hasn't been.
export const saidOf = (card) => (Number.isFinite(card?.said) && card.said > 0 ? card.said : 0);

// The order a student meets never-seen cards in.
//
// Inside a lesson: the lesson's teaching order, via `lessonRank`.
//
// Otherwise, from their notes:
//   1. Recent cards (isRecentCard). First the other way round of the ones
//      already asked one way, so that a card once started is finished. Then
//      the ones never asked: lines from more than one class first, newest class
//      first, because a line written twice is over twice as likely to come up
//      again (13% against 5% within 60 days, on the owner's notebook). Two of
//      those for each card the student added themselves, newest first.
//   2. Earlier notes, most said first (2026-10-14, the owner): a card's
//      `said` is how often its French is said, as a whole phrase, per million
//      words of French film and TV subtitles (scripts/count-phrases.mjs,
//      migration_019). The cards that have one take the places the old order
//      gives the counted cards, most said first; a card without one — most
//      full sentences, grammar drills, a card not counted yet — keeps its
//      place. The old order: the words that came up in the most classes
//      first, the older class first on a tie. Undated cards last.
//   3. Then unseen lesson cards, in lesson order. A student with notes will
//      rarely get this far; one with no notes yet still has something to
//      learn in normal study instead of an empty screen.
//
// Cards still tied after that are in random order (shuffled, then a stable
// sort), so two words from the same class don't always arrive in the same
// sequence.
export function orderNewCards(fresh, {
  now = Date.now(),
  lessonMode = false,
  lessonRank = () => null,
  recentDays = DEFAULTS.recentDays,
  rng = Math.random,
} = {}) {
  const pool = shuffleInPlace([...fresh], rng);
  const rankOf = (c) => {
    const r = lessonRank(c);
    return Number.isFinite(r) ? r : Infinity;
  };
  if (lessonMode) return pool.sort((a, b) => rankOf(a) - rankOf(b));

  const since = localISODateDaysAgo(recentDays, new Date(now));
  const started = [];
  const fromClass = [];
  const added = [];
  const otherWays = [];
  const met = new Set();
  const earlier = [];
  const undated = [];
  const lessons = [];
  for (const c of pool) {
    if (lessonIdOf(c)) { lessons.push(c); continue; }
    const days = classDaysOf(c);
    if (days.length === 0) { undated.push(c); continue; }
    const sorted = [...new Set(days)].sort();
    const entry = { c, first: sorted[0], latest: sorted[sorted.length - 1], count: sorted.length };
    if (!isRecentCard(c, { now, since })) earlier.push(entry);
    else if (isSeen(c)) started.push(entry);
    // A set asks one way of a card, so each card is counted once below: its
    // second way here, waiting for another day, comes after them all.
    else if (met.has(c.row_id ?? c.id)) otherWays.push(entry);
    else {
      met.add(c.row_id ?? c.id);
      (addedByStudent(c) ? added : fromClass).push(entry);
    }
  }
  const newest = (a, b) => (a.latest < b.latest ? 1 : a.latest > b.latest ? -1 : 0);
  fromClass.sort((a, b) => (b.count > 1) - (a.count > 1) || newest(a, b));
  added.sort(newest);
  const recent = [...started];
  for (let i = 0, j = 0; i < fromClass.length || j < added.length; i += 2, j++) {
    recent.push(...fromClass.slice(i, i + 2), ...added.slice(j, j + 1));
  }
  recent.push(...otherWays);
  earlier.sort((a, b) => b.count - a.count || (a.first < b.first ? -1 : a.first > b.first ? 1 : 0));
  const places = earlier.flatMap((e, i) => (saidOf(e.c) > 0 ? [i] : []));
  const mostSaid = places.map((i) => earlier[i]).sort((a, b) => saidOf(b.c) - saidOf(a.c));
  places.forEach((i, k) => { earlier[i] = mostSaid[k]; });
  lessons.sort((a, b) => rankOf(a) - rankOf(b));
  return [
    ...recent.map((e) => e.c),
    ...earlier.map((e) => e.c),
    ...undated,
    ...lessons,
  ];
}

// `opts.direction` is the direction setting ("mix" when omitted).
//
// `opts.inBlock` is for re-dealing the rest of a block when the setting
// changes mid-block: the entries staying in it. None of them is dealt again,
// and a card whose new item is among them gets no second new item.
//
// `opts.places` is recentPlaces of the WHOLE set's size: how many of its
// places are kept for recent cards, and how many of those for never-asked ones
// (none kept when it is left out). They are filled first: the never-asked ones
// take their share, and recent cards due today take the others, missed last
// time first and then most overdue. A place either can't fill goes to the
// other. A recent card that is Mastered is reviewed among the older cards. The
// cards in these places are marked `_recent`. The rest of the set is the older
// cards due, then recent ones still due, then new cards. A card with a way due
// today keeps its place among the due cards: its review matters more than its
// other way's first meeting. Entries in `inBlock` already marked count towards
// the places, so re-dealing the rest of a set keeps no more than its share.
// Never inside a lesson, which has its own teaching order.
export function buildSession(cards, opts = {}) {
  const { target, recentDays } = { ...DEFAULTS, ...opts };
  const now = opts.now ?? Date.now();
  const rng = opts.rng ?? Math.random;
  const direction = opts.direction ?? "mix";
  const endOfToday = endOfLocalDay(new Date(now));
  const inBlock = opts.inBlock || [];
  const taken = new Set(inBlock.map(itemKey));
  const cardKey = (c) => c.row_id ?? c.id;
  // The cards with a way in this block: their other way waits for tomorrow.
  const cardsTaken = new Set(inBlock.map(cardKey));

  const lapses = [];
  const reviews = [];
  const fresh = [];

  for (const card of cards) {
    const flippable = isTwoWay(card);
    for (const dir of itemDirections(card, direction)) {
      const item = { ...card, shownDir: dir, flippable };
      if (taken.has(itemKey(item))) continue;
      if (answeredOtherWayToday(card, dir, now)) continue;
      const side = sideOf(card, dir);
      const state = side.fsrs_state ?? State.New;
      if (isNewCard(side)) {
        fresh.push(item);
      } else if (dueMs(side) <= endOfToday) {
        // A card you missed last time. FSRS's Relearning state would say this
        // for us, but it only exists with minute-scale relearning steps turned
        // on, which this app doesn't use — so applyAnswer records the miss on
        // the row instead. (State is still checked for robustness in case the
        // scheduler config ever changes.)
        const missedLastTime =
          side.last_answer_correct === false ||
          state === State.Relearning ||
          state === State.Learning;
        (missedLastTime ? lapses : reviews).push({ item, due: dueMs(side) });
      }
    }
  }

  // Most overdue first, so the oldest reviews survive the cut.
  reviews.sort((a, b) => a.due - b.due);
  const due = [
    ...lapses.map(({ item }) => ({ ...item, _bucket: "lapse" })),
    ...reviews.map(({ item }) => ({ ...item, _bucket: "review" })),
  ];
  // A card counts once towards today's work, whether this block takes it or a
  // later one does.
  const dueCards = new Set(due.map(cardKey));
  let dueToday = 0;
  for (const k of dueCards) if (!cardsTaken.has(k)) dueToday++;

  let ordered = null;
  const newOrder = () => (ordered ??= orderNewCards(fresh, {
    now,
    lessonMode: !!opts.lessonMode,
    lessonRank: opts.lessonRank,
    recentDays,
    rng,
  }));

  // One way of a card a day: of two that could be dealt, the first in the
  // order below.
  const room = Math.max(0, target);
  const tagged = [];
  const fill = (items, upTo, extra) => {
    for (const item of items) {
      if (tagged.length >= upTo) return;
      if (cardsTaken.has(cardKey(item))) continue;
      cardsTaken.add(cardKey(item));
      tagged.push({ ...item, ...extra });
    }
  };

  // The places kept for recent cards, less the ones this set already filled.
  const places = opts.lessonMode ? null : opts.places;
  let olderDue = due;
  let recentDue = [];
  if (places) {
    const since = localISODateDaysAgo(recentDays, new Date(now));
    const isRecent = (c) => isRecentCard(c, { now, since });
    const filled = inBlock.filter((c) => c._recent && !c._retry);
    const recentRoom = Math.min(room, Math.max(0, places.recent - filled.length));
    olderDue = [];
    for (const item of due) (isRecent(item) && !isMastered(item) ? recentDue : olderDue).push(item);
    if (recentRoom > 0) {
      const recentNew = [];
      const seen = new Set([...cardsTaken, ...dueCards]);
      for (const item of newOrder()) {
        // orderNewCards puts recent cards first: past them, none is left.
        if (recentNew.length >= recentRoom || !isRecent(item)) break;
        if (seen.has(cardKey(item))) continue;
        seen.add(cardKey(item));
        recentNew.push({ ...item, _bucket: "new" });
      }
      const freshRoom = Math.min(recentNew.length, recentRoom, Math.max(0, places.fresh - filled.filter((c) => c._bucket === "new").length));
      fill(recentDue, recentRoom - freshRoom, { _recent: true });
      fill(recentNew, recentRoom, { _recent: true });
      fill(recentDue, recentRoom, { _recent: true });
    }
  }
  fill(olderDue, room);
  fill(recentDue, room);
  const dueTaken = tagged.filter((c) => c._bucket !== "new").length;
  // New cards only in the room the due cards left — and never a card that
  // already has a way in the block.
  if (tagged.length < room) fill(newOrder(), room, { _bucket: "new" });

  // Interleave: selection above was by priority, presentation is mixed.
  shuffleInPlace(tagged, rng);

  return {
    queue: tagged,
    counts: countBuckets(tagged),
    // How much due work is left beyond this block, counted in items (a
    // card's other way, waiting for tomorrow, isn't today's work), and how
    // many new items could still be dealt. The lesson cards read the due count
    // (a target of 0 deals nothing); the study screen does not, and both are
    // copied into dealt_sets by lib/dealLog.js for the record.
    dueRemaining: dueToday - dueTaken,
    newAvailable: fresh.length,
  };
}

// Whether the student left due cards undone before today: a way of a card
// due before today began that the app would still have dealt the day before.
// `cards` are the cards a set is dealt from (on Cards, the lessons switched
// on), `direction` the direction setting. A word's other way, held back for
// the next day because one way was answered (one way a day), isn't counted,
// and nor is a card in a lesson switched off. Until 2026-11-13 both were, so
// "Automatic" eased the target for a student who had done every card dealt.
// Used by "How much to remember" (useFsrsSettings) and the simulated student.
export function leftDueCards(cards, { now = Date.now(), direction = "mix" } = {}) {
  const endOfYesterday = startOfLocalDay(new Date(now)) - 1;
  return buildSession(cards, { now: endOfYesterday, direction, target: 0 }).dueRemaining > 0;
}

// Going through a lesson again, once nothing in it is due and none of its
// cards is new (the owner, 2026-10-27: "should be able to reset after getting
// through all cards"). Every card of the lesson, one way round each, whatever
// FSRS says about when it is next due.
//
// These answers are practice (`_bucket: "practice"`, which a retry keeps): they
// are recorded, and never counted, so going through a lesson again changes no
// card's schedule. Counting them would have FSRS take answers to cards that
// weren't due, which the status check rightly faults ("Nothing was asked
// before it was due"); its other checks read the set's record and know these
// cards were practice (lib/statusChecks.js).
//
// A lesson bigger than the set is gone through a set at a time, as it was the
// first time: `done` is the cards already gone through again, which wait for
// the next time round. A card shows the way round the direction setting says;
// under Mixed, the way it was last answered, which is the one the student has
// just been learning. `avoid` is the card answered last, which never comes
// first: the same word twice running.
export function practiceSession(cards, opts = {}) {
  const target = opts.target ?? BLOCK_SIZE;
  const rng = opts.rng ?? Math.random;
  const direction = opts.direction ?? "mix";
  const done = opts.done || new Set();
  const cardKey = (c) => c.row_id ?? c.id;
  const lastAt = (card, dir) => {
    const t = Date.parse(sideOf(card, dir).last_review ?? "");
    return Number.isFinite(t) ? t : -Infinity;
  };
  const items = [];
  for (const card of cards) {
    if (done.has(cardKey(card))) continue;
    const dirs = itemDirections(card, direction);
    let dir = dirs[0];
    if (dirs.length > 1) {
      const [a, b] = dirs.map((d) => lastAt(card, d));
      dir = a > b ? dirs[0] : b > a ? dirs[1] : dirs[Math.floor(rng() * dirs.length)];
    }
    items.push({ ...card, shownDir: dir, flippable: isTwoWay(card), _bucket: "practice" });
  }
  shuffleInPlace(items, rng);
  const queue = items.slice(0, Math.max(0, target));
  if (opts.avoid != null && queue.length > 1 && cardKey(queue[0]) === opts.avoid) {
    [queue[0], queue[queue.length - 1]] = [queue[queue.length - 1], queue[0]];
  }
  return { queue, counts: countBuckets(queue), dueRemaining: 0, newAvailable: 0 };
}

// What a block is made of, for the counter. Retries are the block's own cards
// again, not more of them.
export function countBuckets(entries) {
  const counts = { lapse: 0, review: 0, new: 0 };
  for (const c of entries) if (!c._retry && c._bucket in counts) counts[c._bucket]++;
  return counts;
}

// Where a missed card goes for its retry, inside the block.
//
// A block is `target` ANSWERS (50 by default), retries included. The missed card comes back `offset`
// cards later, or at the end of the block if fewer are left, and it takes the
// place of the last card in the block not yet shown — which is simply dealt
// in the next block instead, since it is still unanswered. An older card gives
// up its place before one of the recent cards does (`_recent`, 2026-12-30):
// over a quarter of the owner's answers are repeats, and taken from either kind
// they left fewer than 30 recent cards asked. So the block never
// grows and the checkpoint always comes after the block's own length.
//
// This replaces appending retries to the end. With blocks of 50, every miss
// after card 30 landed past the end, so a block with 21 misses ran to 71
// cards and read "Retry 1 of 21" before its checkpoint (2026-09-14, the
// owner's own deck).
//
// No retry when there is no room: the missed card is the last one, or every
// card still to come is itself a retry. It isn't lost — a miss is due again
// tomorrow and goes to the front of that day's first block.
//
// A block shorter than the set size (`room`) is the exception: the retry is
// added and nothing is pushed out, until the block reaches the set size. A
// lesson with 52 cards to give, dealt into a set of 100, used to lose a card
// to the next set with every miss: 14 misses, 14 of its cards never reached
// (the owner's Lesson 8, 2026-10-27). Such a retry is marked `_added`, so
// withdrawRetry takes it out without putting anything back.
//
// `deck` is the block, `idx` the position of the card just missed, `room` the
// set size (the block's own length when not given). Returns a new array, or
// the same array if there is no room. A retry that pushed a card out carries
// it (`_displaced`), for withdrawRetry. The retry of a card gone through again
// for practice is practice too (practiceSession).
export function placeRetry(deck, idx, card, offset = 20, room = deck.length) {
  const bucket = card._bucket === "practice" ? "practice" : "lapse";
  // Still one other card between the miss and its retry, as below.
  if (deck.length < room && deck.length - 1 - idx >= 1) {
    const next = [...deck];
    next.splice(Math.min(idx + 1 + offset, next.length), 0, { ...card, _retry: true, _bucket: bucket, _added: true, _displaced: undefined });
    return next;
  }
  // The last card not yet shown, but one of the older cards before a recent
  // one: the places kept for recent cards are for cards that get asked.
  let displace = -1;
  for (let j = deck.length - 1; j > idx; j--) {
    if (deck[j]._retry) continue;
    if (displace === -1) displace = j;
    if (!deck[j]._recent) { displace = j; break; }
  }
  // Keep at least one other card between the miss and its retry: straight
  // back is massed practice, and proves nothing.
  if (displace === -1 || deck.length - 1 - idx < 2) return deck;
  const next = [...deck];
  const [pushedOut] = next.splice(displace, 1);
  const insertAt = Math.min(idx + 1 + offset, next.length);
  next.splice(insertAt, 0, { ...card, _retry: true, _bucket: bucket, _added: undefined, _displaced: pushedOut });
  return next;
}

// A miss changed to right with Previous card takes its retry back out. It used
// to stay: the card came back later in the block although its answer was now
// right, and "retries to come" never went down (2026-09-27). The card the
// retry pushed out goes back in, at the end, so the block keeps its length.
// With nothing to put back — a block kept from before retries recorded it, or
// that card already back in the block — the retry stays, as it always did,
// rather than the block coming up a card short. A retry added to a block with
// room (`_added`, see placeRetry) pushed nothing out: it just comes out.
//
// `key` is the itemKey of the card at `idx`; only a retry still to come is
// taken out. Returns a new array, or the same array if nothing changes.
export function withdrawRetry(deck, idx, key) {
  const at = deck.findIndex((c, j) => j > idx && c._retry && itemKey(c) === key);
  if (at === -1) return deck;
  if (deck[at]._added) return deck.filter((_, j) => j !== at);
  const back = deck[at]._displaced;
  if (!back || deck.some((c) => !c._retry && itemKey(c) === itemKey(back))) return deck;
  return [...deck.filter((_, j) => j !== at), back];
}

// Compute the new scheduling state for a card after an answer.
//
// The app grades binary — you typed it right or you didn't — so we map onto
// two of FSRS's four ratings: Again for a miss, Good for a hit. Hard and Easy
// exist for apps where the user self-rates their own recall; here the typing
// check is the grade, and inventing a confidence signal the user never gave
// would only feed FSRS noise.
//
// `dir` is the way round the card was shown, and the answer is recorded to
// that direction's state only; it defaults to the item's own shownDir.
//
// Returns that direction's columns, exactly as user_cards accepts them, so
// callers can use the same object for the DB update and the optimistic
// in-memory patch.
// `sched` is the scheduler to use, the one in use when left out: a mastered
// lesson's card got right is scheduled at its lower target (lib/lessonTest.js).
export function applyAnswer(card, got, nowMs = Date.now(), dir = card?.shownDir ?? "fr", sched = undefined) {
  return sideColumns(scheduleAnswer(sideOf(card, dir), got, nowMs, sched), dir);
}

// A lesson test's cards (lib/lessonTest.js): the ones still to ask, each the
// way round the test chose. Until 2026-11-29 they were dealt as practice; now
// as "test", whose answers can count (FlashcardApp testCards.record). Before,
// as practice, so their answers are kept and
// change no schedule (practiceSession). `keys` are "<row id>:<way>".
export function testSession(cards, keys) {
  const byRow = new Map((cards || []).map((c) => [String(c.row_id ?? c.id), c]));
  const queue = [];
  for (const k of keys || []) {
    const [row, dir] = String(k).split(":");
    const card = byRow.get(row);
    if (!card || !directionsOf(card).includes(dir)) continue;
    // "test", not "practice", since 2026-11-29: a test's answers can count
    // (FlashcardApp testCards.record), and the status check needs to know a
    // set was a test's to allow a card asked before it was due.
    queue.push({ ...card, shownDir: dir, flippable: isTwoWay(card), _bucket: "test" });
  }
  return { queue, counts: countBuckets(queue), dueRemaining: 0, newAvailable: 0 };
}

// Whether FSRS counts an answer to one way of a card, given now: the day's
// first answer to it, and since 2026-10-14 (the owner) the repeat after a
// miss counted today — a retry whose way was last answered today, wrong.
// Anything else shown again the same day is practice. `side` is that way's
// state as it stands when the answer is given (sideOf(card, dir)).
export function countsAnswer(side, { retry = false } = {}, nowMs = Date.now()) {
  if (!reviewedToday(side.last_review, new Date(nowMs))) return true;
  return retry && side.last_answer_correct === false;
}
