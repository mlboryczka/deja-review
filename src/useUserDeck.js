import { useState, useEffect, useCallback, useRef } from "react";
import { packCards, unpackCards } from "./lib/deckCopy.js";
import { supabase } from "./supabase";
import { CAT_DB_TO_UI } from "./lib/cardCategories";
import { isArchived } from "./lib/archive";
import { withLocalAnswers } from "./lib/directions";
import { missingColumn } from "./lib/reviewLog";
import { missingTable } from "./lib/dealLog";

// Since migration_016 a card out of study says why (archived_reason), which
// the lesson sync needs: a lesson card the student removed stays removed
// (lib/lessonSync.js). Asked for only while the database has the column.
// Before the migration the request is refused, and the deck is fetched again
// without it, once per page.
let askReasons = true;
// Since migration_019 a card says how often its French is said, per million
// words of French film and TV subtitles (said_per_million): the order new
// cards come in reads it (lib/sessionQueue.js). Asked for the same way: while
// the database has the column, and dropped first when a column is refused.
let askSaid = true;

// Loads the user's flashcard deck from user_cards.
//
// Returned card shape:
//   { f, b, cat, dates, freq, id, row_id, flagged, batch_id,
//     next_due_at, lapses, stability, difficulty, fsrs_state, reps, last_review }
//   id        — lowercase trimmed front.
//   row_id    — user_cards.id (bigint), used for edits / flagging / deletes.
//   next_due_at, lapses, stability, difficulty, fsrs_state, reps,
//   last_review — FSRS scheduling state (migration_006), for the card shown
//               French side up. The same eight with an en_ prefix are the
//               English-side state (migration_010). Read them through sideOf()
//               in lib/directions.js, never by name.

// Last-known deck, kept so a fresh page can paint one immediately.
//
// The app shows a bare "Loading…" until the deck arrives, and that is what
// flashes when you come back to a backgrounded tab: Chrome discards tabs under
// memory pressure and reloads them on return, so the app boots from scratch and
// waits on a round trip before it has anything to draw. Nothing about that is
// wrong, it is just visible.
//
// So the deck is written to localStorage on every successful load and read back
// synchronously on the next mount. The network fetch still runs and still wins;
// the cache only decides what is on screen for the few hundred milliseconds
// before it lands, and the alternative to a slightly stale deck is no deck.
//
// Everything here is wrapped: storage throws in private windows and when the
// quota is full, and a deck of several thousand cards is not small.
const CACHE_PREFIX = "deck-cache:";
// 2: cards carry the English-side state (migration_010). A version-1 deck has
// none, and would read every English-side question as never answered.
// 3 (2026-12-03): the field names are written once and each card as a list
// of its values. A French deck of several thousand cards written as objects
// passed MAX_CACHE_BYTES, so it was never kept and every visit began with
// "Loading…". The cards read back are the same, field for field.
const CACHE_VERSION = 3;


// How many rows the last load fetched, so the next asks for all its pages at
// once instead of one after another.
const COUNT_PREFIX = CACHE_PREFIX + "rows:";
function knownRows(storeId) {
  try { return Number(localStorage.getItem(COUNT_PREFIX + storeId)) || 0; } catch { return 0; }
}
function rememberRows(storeId, n) {
  try { if (storeId) localStorage.setItem(COUNT_PREFIX + storeId, String(n)); } catch {}
}

function readCache(userId) {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + userId);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.v !== CACHE_VERSION) return null;
    return unpackCards(parsed.cards);
  } catch {
    return null;
  }
}

// localStorage gives an origin about 5MB. A deck in the thousands serialises
// past that, so the write throws, the key is cleared, and every load repeats
// the attempt for nothing. Above the cap the cache simply opts out — `loaded`
// no longer depends on it either way.
const MAX_CACHE_BYTES = 2_500_000;

function writeCache(userId, cards) {
  if (!userId) return;
  try {
    const payload = JSON.stringify({ v: CACHE_VERSION, cards: packCards(cards) });
    if (payload.length > MAX_CACHE_BYTES) {
      try { localStorage.removeItem(CACHE_PREFIX + userId); } catch {}
      return;
    }
    localStorage.setItem(CACHE_PREFIX + userId, payload);
  } catch {
    // Over quota or storage unavailable. The cache is an optimisation; losing
    // it costs a loading state, not correctness.
    try { localStorage.removeItem(CACHE_PREFIX + userId); } catch {}
  }
}

// The deck is one person's whole vocabulary. It has no business surviving in
// a browser after they sign out of it.
export function clearDeckCache(userId) {
  try {
    if (userId) localStorage.removeItem(CACHE_PREFIX + userId);
    else {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith(CACHE_PREFIX)) localStorage.removeItem(k);
      }
    }
  } catch {
    // Storage unavailable. Nothing to clear that we can reach.
  }
}

// One user_cards row, as the app uses it. Shared by the load and by add(), so
// a card added from the tutor has exactly the shape of one fetched.
function shapeRow(row) {
  return {
    f: row.front,
    b: row.back,
    cat: CAT_DB_TO_UI[row.category] || "vocab",
    dates: Array.isArray(row.dates) ? row.dates : [],
    freq: Array.isArray(row.dates) ? row.dates.length : 0,
    id: row.front.toLowerCase().trim(),
    row_id: row.id,
    flagged: row.flagged_for_review === true,
    // Null for legacy cards that predate the upload-batches migration.
    batch_id: row.batch_id || null,
    // Where the card came from: "cahier-upload", "tutor-chat", or
    // "lesson:<id>" for a card added from the Lessons catalogue.
    source: row.source || null,
    // When the card was added. Only read for tutor chat cards, which
    // came up in no class and are dated by this instead.
    created_at: row.created_at || null,
    // How often its French is said, per million words (migration_019); 0 or
    // null when it can't be counted, and the card keeps its place.
    said: Number.isFinite(row.said_per_million) ? row.said_per_million : null,
    // FSRS scheduling state (migration_006). Nulls are legitimate:
    // a never-reviewed card has no stability and no last review.
    next_due_at: row.next_due_at || null,
    lapses: row.lapses ?? 0,
    stability: row.stability ?? null,
    difficulty: row.difficulty ?? null,
    fsrs_state: row.fsrs_state ?? 0,
    reps: row.reps ?? 0,
    last_review: row.last_review || null,
    // null = unknown (pre-FSRS row); false = missed on the last attempt.
    last_answer_correct: row.last_answer_correct ?? null,
    // The same, asked English side up (migration_010).
    en_next_due_at: row.en_next_due_at || null,
    en_lapses: row.en_lapses ?? 0,
    en_stability: row.en_stability ?? null,
    en_difficulty: row.en_difficulty ?? null,
    en_fsrs_state: row.en_fsrs_state ?? 0,
    en_reps: row.en_reps ?? 0,
    en_last_review: row.en_last_review || null,
    en_last_answer_correct: row.en_last_answer_correct ?? null,
  };
}

// `table` and `store` are the Spanish module's (src/lib/course.js): its deck
// is es_user_cards, kept in this browser under "es:<user id>". The French
// deck is user_cards under the user id, as it always was.
export function useUserDeck(user, { table = "user_cards", store = user?.id } = {}) {
  // Depend on the ID, not the object. supabase-js hands back a NEW user object
  // every time it refreshes the token — roughly hourly — and keying the effect
  // on the object meant every refresh re-downloaded the whole deck. The id is
  // what actually identifies whose deck this is.
  const userId = user?.id ?? null;
  const storeId = userId ? store : null;
  // Seeded from the cache so the very first render already has a deck. Lazy
  // initialisers, so the read happens once rather than on every render.
  const [cards, setCards] = useState(() => readCache(storeId) || []);
  const [loaded, setLoaded] = useState(() => readCache(storeId) !== null);
  // The table isn't there: the Spanish deck before migration_020 is run.
  const [missing, setMissing] = useState(false);
  const [reloadCounter, setReloadCounter] = useState(0);
  // The deck could not be read, and it is tried again (5s, 10s, 20s ... up to
  // five minutes). While this is set the deck on screen may be the browser's
  // old copy, so FlashcardApp says so.
  const [loadFailed, setLoadFailed] = useState(false);
  const loadFailures = useRef(0);
  const retryTimer = useRef(null);
  // The user whose deck is currently on screen. A refetch for that same user
  // (reload() after an edit, a delete, an upload, a card added from the tutor
  // chat) is a *background* refetch: it must not flip `loaded` back off.
  // FlashcardApp renders a bare "Loading…" whenever !loaded, which unmounts
  // the entire tree — including whichever panel just triggered the reload.
  const loadedForUser = useRef(null);
  // Every fetch that has landed, and when the latest one set off. FlashcardApp
  // deals a block from this deck, and deals again when a fetch lands after the
  // block was dealt: the deck it was dealt from may have been the copy saved in
  // the browser, days old, or one that missed answers given on another device.
  const [fetched, setFetched] = useState({ seq: 0, at: null });
  // The cards out of study (archived), from the latest fetch only, never the
  // browser's copy: just enough of each, and why it is out, for the lesson
  // sync to know which cards the student removed, so it doesn't put them back
  // (lib/lessonSync.js, 2026-10-06).
  const [archived, setArchived] = useState([]);
  // Answers given on this page in the last hour: row_id -> { cols, at }. A
  // fetch can read a row before its answer's save lands; these are laid back
  // over it (see withLocalAnswers).
  const localAnswers = useRef(new Map());

  useEffect(() => {
    let cancelled = false;
    if (!userId) {
      setCards([]);
      setArchived([]);
      setLoaded(true);
      loadedForUser.current = null;
      return;
    }
    // A cached deck counts as loaded: the refetch below is then a background
    // refresh, exactly like a reload after an edit.
    // Only on the first load for this user: a reload (an edit, "Check
    // again") must keep the deck in memory, answers given since the last
    // fetch included, until the refetch lands. The browser's copy is only as
    // new as that fetch.
    const known = loadedForUser.current === userId;
    const cached = known ? null : readCache(storeId);
    if (cached) {
      setCards(cached);
      setLoaded(true);
      loadedForUser.current = userId;
    } else if (!known) {
      setLoaded(false);
    }
    (async () => {
      const startedAt = Date.now();
      // Supabase caps responses at 1000 rows per request (server-side,
      // regardless of .limit()). Paginate with .range() to fetch all cards.
      const PAGE = 1000;
      let allRows = [];
      let from = 0;
      // Every page the last load needed, asked for together: a deck of
      // several thousand cards took one trip to the database after another,
      // about 0.4 s each. A deck that has grown past them is read on, a page
      // at a time, as before.
      let together = Math.max(1, Math.ceil((knownRows(storeId) + 1) / PAGE));
      const page = (start) => supabase
          .from(table)
          .select(
            "id, front, back, category, dates, flagged_for_review, batch_id, source, " +
              "next_due_at, lapses, stability, difficulty, fsrs_state, reps, " +
              "last_review, last_answer_correct, created_at, " +
              "en_next_due_at, en_lapses, en_stability, en_difficulty, en_fsrs_state, " +
              "en_reps, en_last_review, en_last_answer_correct" +
              (askReasons ? ", archived_reason" : "") +
              (askSaid ? ", said_per_million" : "")
          )
          .eq("user_id", userId)
          // ORDER BY is not decoration here. A deck of several thousand cards
          // takes nine of these requests, and SQL makes no promise about row
          // order without one — so nothing guaranteed page 2 began where page 1
          // stopped. Grading a card or adding one from the tutor writes to this
          // table, and a write landing mid-paging could shift rows across the
          // boundary: a card fetched twice, or silently not fetched at all. A
          // card that isn't fetched isn't scheduled, and nothing says so.
          .order("id", { ascending: true })
          .range(start, start + PAGE - 1);
      while (true) {
        const pages = await Promise.all(Array.from({ length: together }, (_, i) => page(from + i * PAGE)));
        const error = pages.find((p) => p.error)?.error || null;

        if (cancelled) return;
        if (error && askSaid && missingColumn(error)) {
          askSaid = false;
          allRows = [];
          from = 0;
          continue;
        }
        if (error && askReasons && missingColumn(error)) {
          askReasons = false;
          allRows = [];
          from = 0;
          continue;
        }
        if (missingTable(error)) setMissing(true);
        if (error) {
          console.error("Failed to load user deck:", error);
          // Keep whatever is already on screen. Blanking a cached deck over a
          // transient error emptied the study view AND convinced the lesson
          // sync the user owned none of their lesson cards, so it re-inserted
          // all of them. An empty deck is only the truth on a first load.
          setCards((prev) => (prev.length ? prev : []));
          setLoaded(true);
          loadedForUser.current = userId;
          setLoadFailed(true);
          clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(() => setReloadCounter((n) => n + 1),
            Math.min(300000, 5000 * 2 ** loadFailures.current));
          loadFailures.current += 1;
          return;
        }
        // A page with fewer than PAGE rows is the last one.
        let more = true;
        for (const { data } of pages) {
          allRows = allRows.concat(data || []);
          if (!data || data.length < PAGE) { more = false; break; }
        }
        if (!more) break;
        from += together * PAGE;
        together = 1;
      }
      rememberRows(storeId, allRows.length);

      if (cancelled) return;
      // Archived cards are out of circulation: not studied, listed or counted.
      // See lib/archive.js.
      const shaped = allRows.filter((row) => !isArchived(row)).map(shapeRow);
      setArchived(allRows.filter(isArchived).map((row) => ({
        f: row.front, b: row.back, source: row.source, row_id: row.id, reason: row.archived_reason ?? null,
      })));
        // Most-said first. buildSession keeps missed cards in this order and
        // cuts at the set size, so when missed cards outnumber the set, the
        // ones said most often make it (see lib/sessionQueue.js).
        shaped.sort((a, b) => b.freq - a.freq);
      const hourAgo = Date.now() - 60 * 60 * 1000;
      const mine = new Map();
      for (const [rowId, w] of localAnswers.current) {
        if (w.at < hourAgo) localAnswers.current.delete(rowId);
        else mine.set(rowId, w.cols);
      }
      loadFailures.current = 0;
      setLoadFailed(false);
      setCards(withLocalAnswers(shaped, mine));
      setFetched((f) => ({ seq: f.seq + 1, at: startedAt }));
      setLoaded(true);
      loadedForUser.current = userId;
      setMissing(false);
      writeCache(storeId, shaped);
    })();

    return () => {
      cancelled = true;
      clearTimeout(retryTimer.current);
    };
  }, [userId, storeId, table, reloadCounter]);

  const reload = useCallback(() => setReloadCounter((n) => n + 1), []);

  // Apply a write the app has just sent to one card, without refetching.
  //
  // Grading a card writes its new FSRS state to Supabase fire-and-forget. The
  // next block is built from this deck, straight after the last answer —
  // before that write has necessarily landed — so refetching to build it could
  // hand back the card's OLD state, deal it again as still due, and record a
  // second review. Patching the local copy means the deck the app builds from
  // is always at least as new as what it has written.
  const patch = useCallback((rowId, fields) => {
    if (rowId == null) return;
    if (fields && ("last_review" in fields || "en_last_review" in fields)) {
      const had = localAnswers.current.get(rowId);
      localAnswers.current.set(rowId, { cols: { ...(had?.cols || {}), ...fields }, at: Date.now() });
    }
    setCards((prev) => prev.map((c) => (c.row_id === rowId ? { ...c, ...fields } : c)));
  }, []);

  // An answer given here that another device got to first: the next load's
  // schedule stands.
  const forget = useCallback((rowId) => localAnswers.current.delete(rowId), []);

  // Add one card the app has just written, without refetching.
  //
  // Adding a card from the tutor used to refetch the entire deck — thousands of
  // rows per click — and a refetch mid-session can return a just-answered card
  // with its old state (see patch). The insert returns the row; this puts it in
  // the deck the way the load would have. A row already present is replaced.
  const add = useCallback((row) => {
    if (!row || row.id == null || isArchived(row)) return;
    const card = shapeRow(row);
    setCards((prev) => [...prev.filter((c) => c.row_id !== card.row_id), card]);
  }, []);

  // Take out one card the app has just removed, without refetching, for the
  // same reasons as add: the tutor's Remove (2026-10-28). The next load lists
  // it among the cards out of study.
  const drop = useCallback((rowId) => {
    if (rowId == null) return;
    setCards((prev) => prev.filter((c) => c.row_id !== rowId));
  }, []);

  // Apply the same fields to every card: "Reset all progress", once its write
  // has succeeded. The cache is dropped rather than rewritten — the next load
  // writes it from the server.
  const patchAll = useCallback((fields) => {
    // A reset: no answer from before it may be laid back over the next fetch.
    localAnswers.current.clear();
    setCards((prev) => prev.map((c) => ({ ...c, ...fields })));
    try { if (storeId) localStorage.removeItem(CACHE_PREFIX + storeId); } catch {}
  }, [storeId]);

  return { cards, archived, loaded, missing, reload, patch, forget, patchAll, add, drop, freshSeq: fetched.seq, fetchedAt: fetched.at, loadFailed };
}
