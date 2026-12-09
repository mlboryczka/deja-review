// The Exercises module (Spanish, test app; owner 2026-10-24: "create a new
// module only in the spanish module for quizzing me on the exercises you put
// together for each lesson"), and French since 2026-11-25 (owner: "extend the
// spanish dialogue and exercises modules to french").
//
// Which course it shows is its `pack` (src/data/exercises/<course>/
// exercisesPack.js): the sheets, their stages and texts, the marking and the
// words that differ. The shell loads the page with its course's pack, so
// French never downloads the Spanish sheets, nor Spanish the French. French
// answers are kept in exercise_answers and exercise_disputes (migration_036).
//
// Two pages: Exercises, the lessons with how far you are in each, and a
// lesson's exercises, the sheet's written exercises one under another, each
// item answered in place. Type an answer and press Enter: the answer key
// marks it at once (src/lib/exerciseMarking.js), Claude marks anything the
// key doesn't have (api/_lib/exercises.js), and the next item is ready to
// type. Every answer is kept (es_exercise_answers, migration_022); an item
// shows its latest one from today, so every exercise starts fresh each day
// (owner, 2026-10-27: "reset all exercise answers at the end of a day"). The
// day is the app's study day, from 4am. An answered item stays answered: its
// "Try again" went (owner, 2026-11-02: "get rid of try again, it's not
// useful"). "Start again" on an exercise adds answers, it never removes any.
// "Hint" on an item still to answer shows the key's answer a
// letter at a time (hintText in exerciseMarking.js); how much of it showed is
// kept with the answer (owner, 2026-11-07: "Yes, record hints"), and it
// doesn't change the marking.
//
// The shell (FlashcardApp) owns which page is showing, so the sidebar can
// mark it and the page opens where you left it.
//
// The tutor (2026-10-26) is told the exercise being worked on, as Podcasts
// tells it the episode: a lesson's page hands it up (onTutorContext). Under a
// miss, "My answer should be accepted" replaced "Ask the tutor" (owner,
// 2026-11-07: "the same ... button as we have for the flashcards"):
// useAnswerDispute.js. An accepted answer shows as Right, counts as right, and
// is right from then on (es_exercise_disputes, migration_027).
//
// "Lesson notes" (2026-11-01) opens the lesson's notes beside the exercises,
// the same panel Flashcards opens beside the cards. The shell owns it, as it
// owns the tutor, so the page makes room for it the same way (`notes`).
// The "Lesson text" button beside it went (owner, 2026-11-03: "remove lesson
// text from exercises"); the tutor and Claude's marking still get the text
// when an exercise is about it.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, Fragment } from "react";
import { supabase } from "./supabase";
import { T } from "./theme";
import { stageIds } from "./data/lessons/es/stages.js";
import { aboutTheText, lessonTextOf, itemKey, kindOf, hintText, hintLevels, findItem, countsAsRight } from "./lib/exerciseMarking.js";
import { lineRejected } from "./lib/answerDecisions.js";
import { markAnswer, loadAnswers, loadAccepted } from "./lib/exerciseApi.js";
import { readAnswersCopy, writeAnswersCopy, keptAnswer } from "./lib/answersCopy.js";
import { useAnswerDispute, acceptedLine } from "./useAnswerDispute";
import { VerdictMark, VERDICT_INK, MARKED_STYLE as M } from "./VerdictMark";
import { BYOK_REQUIRED, BAD_KEY } from "./lib/anthropicKey";
import { startOfLocalDay } from "./lib/studyDay";
import MasteredBadge from "./MasteredBadge";

// ── The course on show ───────────────────────────────────────────────────
// The pack the page was last drawn with. The app shows one course at a time
// (App.jsx mounts it afresh for each), so the helpers below can read it here
// rather than be handed it at every turn. What the page holds is kept per
// course and user (storeFor), so nothing of one course shows in the other.
let P = null;
const isAnswered = (...a) => P.marking.isAnswered(...a);
const markByKey = (...a) => P.marking.markByKey(...a);
const typedText = (...a) => P.marking.typedText(...a);
const keyAnswer = (...a) => P.marking.keyAnswer(...a);
const keyReason = (...a) => P.marking.keyReason(...a);
const markedNow = (...a) => P.marking.markedNow(...a);
const acceptedNow = (...a) => P.marking.acceptedNow(...a);
const isAccepted = (...a) => P.marking.isAccepted(...a);

// ── The answers, kept per user for as long as the page is open ───────────
// Outside React, so a mark still on its way lands when it comes back, even if
// the page was left meanwhile, and coming back doesn't read them all again.
//
// The browser keeps a copy of them too (lib/answersCopy.js, 2026-12-04), so
// the next visit shows them at once and not when the server has sent them:
// each item's latest answer as the server keeps it (`kept`), and the accepted
// answers. The server's replace the copy's when they arrive.
const stores = new Map();
function storeFor(userId) {
  const id = `${P.course}:${userId}`;
  if (!stores.has(id)) {
    const course = P.course, byId = P.EXERCISES_BY_ID;
    const s = { latest: {}, accepted: {}, loading: true, missing: false, error: null, listeners: new Set(), version: 0, started: false,
      kept: {}, keptHere: {}, acceptedHere: {}, fromCopy: false };
    s.emit = () => { s.version++; s.listeners.forEach((l) => l()); };
    s.keepCopy = () => { if (!s.missing) writeAnswersCopy("exercises", course, userId, { answers: Object.values(s.kept), accepted: s.accepted }); };
    // An answer given on this page carries a ticket, newer ones higher: a
    // result that comes back after the item was answered again is dropped.
    s.record = (answer) => {
      if (!answer?.key) return;
      const prev = s.latest[answer.key];
      if (prev?.ticket && answer.ticket && answer.ticket < prev.ticket) return;
      s.latest = { ...s.latest, [answer.key]: answer };
      // One the server has saved goes into the browser's copy as well.
      if (answer.unsaved === false && !s.missing) {
        s.kept[answer.key] = s.keptHere[answer.key] = keptAnswer(answer);
        s.keepCopy();
      }
      s.emit();
    };
    // What the page shows of the answers as the server keeps them, oldest
    // first, so each item ends on its latest: from the browser's copy when
    // the page opens, then from the server. One kept under an earlier rule
    // shows the verdict the key gives it now (markedNow), and one accepted
    // since shows as Right (acceptedNow). An answer given on this page (it
    // carries a ticket) is newer than any of them, and an answer accepted on
    // this page stays accepted.
    s.show = (answers, accepted) => {
      const all = { ...accepted };
      for (const [k, lines] of Object.entries(s.acceptedHere)) all[k] = new Set([...(all[k] || []), ...lines]);
      s.accepted = all;
      const kept = {};
      for (const a of answers) kept[a.key] = a;
      const latest = {};
      for (const a of Object.values(kept)) {
        const now = acceptedNow(markedNow(findItem(byId, a.key)?.item, a, s.accepted), s.accepted);
        // "Start again", pressed while the copy was on the page, still hides
        // the same answer when the server sends it.
        const was = s.latest[a.key];
        latest[a.key] = was?.cleared && was.answeredAt === a.answeredAt ? { ...now, cleared: true } : now;
      }
      for (const [k, a] of Object.entries(s.latest)) if (a.ticket) latest[k] = a;
      s.latest = latest;
      s.kept = { ...kept, ...s.keptHere };
    };
    // "Start again": this page stops showing what it holds for one exercise,
    // but for an answer still being marked. The saved rows stay; shownAnswer
    // hides them. The answers stay in the store, marked `cleared`, because a
    // lesson's test reads the same store: taking them out made an open test
    // lose its answers to that exercise (2026-12-03).
    s.clearExercise = (prefix) => {
      const kept = {};
      for (const [k, a] of Object.entries(s.latest)) kept[k] = !k.startsWith(prefix) || a.pending ? a : { ...a, cleared: true };
      s.latest = kept;
      s.emit();
    };
    // An answer accepted with "My answer should be accepted": right now, and
    // the key takes it from now on.
    // `how` is "kept" or, when the server could not keep it, "missing" or
    // "unkept": then it shows as Right here but is not added to what marks
    // answers, so it is asked about again once the page is read afresh.
    s.accept = (key, line, how = "kept") => {
      if (how !== "kept") {
        if (s.latest[key]) s.latest = { ...s.latest, [key]: { ...s.latest[key], verdict: "right", accepted: how } };
        s.emit();
        return;
      }
      s.accepted = { ...s.accepted, [key]: new Set([...(s.accepted[key] || []), line]) };
      s.acceptedHere[key] = new Set([...(s.acceptedHere[key] || []), line]);
      if (s.latest[key]) s.latest = { ...s.latest, [key]: acceptedNow(s.latest[key], s.accepted) };
      s.keepCopy();
      s.emit();
    };
    s.forget = (key, ticket) => {
      if (s.latest[key]?.ticket !== ticket) return;
      const { [key]: _gone, ...rest } = s.latest;
      s.latest = rest;
      s.emit();
    };
    // The browser's copy, on the page from its first drawing.
    const copy = readAnswersCopy("exercises", course, userId);
    if (copy) {
      s.show(copy.answers, copy.accepted);
      s.fromCopy = true;
      s.loading = false;
    }
    stores.set(id, s);
  }
  return stores.get(id);
}
function useAnswers(userId) {
  const s = storeFor(userId);
  useSyncExternalStore(
    useCallback((l) => { s.listeners.add(l); return () => s.listeners.delete(l); }, [s]),
    () => s.version
  );
  useEffect(() => {
    if (s.started || !userId) return;
    s.started = true;
    const course = P.course;
    Promise.all([loadAnswers({ supabase, userId, course }), loadAccepted({ supabase, userId, course }).catch(() => ({}))]).then(([{ answers, missing, error }, accepted]) => {
      // The server's couldn't be read: what the browser kept stays on the page.
      if (error && !missing && s.fromCopy) {
        s.error = "Your latest answers couldn’t be loaded, so these are the ones this browser kept. Reload the page to try again.";
        s.emit();
        return;
      }
      s.missing = missing;
      s.show(answers, accepted);
      s.error = error ? "Your earlier answers couldn’t be loaded. Reload the page to try again." : null;
      s.loading = false;
      s.emit();
      // Kept in the browser for the next visit.
      if (!error && !missing) s.keepCopy();
    });
  }, [s, userId]);
  return s;
}
// Signing out drops what this page holds in memory, the answers and the
// unsent ones. (Its place and its "Start again" times, kept in the browser,
// go with Podcasts' place: clearPodcastsPlace in FlashcardApp.) Here rather
// than in App.jsx's sign-out, which would load this page, and every sheet
// with it, for everyone.
supabase.auth.onAuthStateChange((event) => {
  if (event !== "SIGNED_OUT") return;
  stores.clear();
  drafts.clear();
  hintsKept.clear();
});

// What has been typed and not yet checked, so leaving the page loses nothing.
const drafts = new Map();
// How far the hint went for each typed answer, kept beside the draft until the
// answer is marked, so leaving the lesson keeps it.
const hintsKept = new Map();

// "Start again" on an exercise: answers given before it are kept, but no
// longer shown. Kept in this browser, per course and user: "es-exercises-again:"
// or "fr-exercises-again:" (the pack's againKey).
function readAgain(userId) {
  try {
    const v = JSON.parse(localStorage.getItem(P.againKey + userId) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch { return {}; }
}
function writeAgain(userId, value) {
  try { localStorage.setItem(P.againKey + userId, JSON.stringify(value)); } catch {}
}

// An item's answer as the page shows it: its latest, unless it was given
// before today (the page starts fresh each day) or the exercise was started
// again after it. One still being marked is always shown.
const at = (iso) => Date.parse(iso) || 0;
const shownAnswer = (latest, again, lessonId, n, key, today = startOfLocalDay()) => {
  const a = latest[key];
  if (!a) return null;
  if (a.pending) return a;
  if (a.cleared) return null;
  const from = again[`${lessonId}/${n}`];
  return at(a.answeredAt) < today || (from && at(a.answeredAt) <= at(from)) ? null : a;
};

function tally(lesson, latest, again) {
  let items = 0, answered = 0, right = 0;
  for (const ex of lesson.exercises) {
    ex.items.forEach((_, i) => {
      items++;
      const a = shownAnswer(latest, again, lesson.id, ex.n, itemKey(lesson.id, ex.n, i));
      if (a && !a.pending) { answered++; if (countsAsRight(a.verdict)) right++; }
    });
  }
  return { items, answered, right };
}

const countLine = ({ items, answered, right }) =>
  answered ? `${items} questions · ${answered} answered, ${right} right` : `${items} questions`;

// ── What the tutor is told ───────────────────────────────────────────────
// The exercise being worked on: the one whose item has the cursor, else the
// one answered last, else the lesson's first. Every item goes, numbered as on
// the page, with the key's answer and whether it has been answered; the tutor
// doesn't give an answer away before then (api/chat.js, "An exercise"). Shape:
// lib/deckContext.js, exerciseContext.
const plainLine = (s) => String(s ?? "").replace(/\[\[([^\]]*)\]\]/g, "$1").replace(/\s*\n\s*/g, " / ").trim();
const exerciseOfKey = (lesson, key) =>
  key ? lesson.exercises.find((ex) => String(key).startsWith(`${lesson.id}/${ex.n}/`)) || null : null;
// Why a miss was a miss, as "Why?" shows it: Claude's sentence, or for a miss
// the key marked, the key's.
const missReason = (item, a) => (a.verdict === "right" ? "" : a.note || keyReason(item, a.typed));

function tutorExercise(lesson, latest, again, focusKey) {
  const shownOf = (ex, i) => shownAnswer(latest, again, lesson.id, ex.n, itemKey(lesson.id, ex.n, i));
  const doneAt = (a) => (a && !a.pending ? at(a.answeredAt) || 1 : 0);
  let ex = exerciseOfKey(lesson, focusKey);
  if (!ex) {
    let when = 0;
    for (const e of lesson.exercises) e.items.forEach((_, i) => {
      const t = doneAt(shownOf(e, i));
      if (t > when) { when = t; ex = e; }
    });
  }
  ex = ex || lesson.exercises[0];
  if (!ex) return null;
  let last = 0, lastAt = 0;
  const items = ex.items.map((item, i) => {
    const a = shownOf(ex, i);
    const t = doneAt(a);
    if (t && t >= lastAt) { lastAt = t; last = i + 1; }
    return {
      number: i + 1,
      prompt: plainLine(item.prompt),
      answer: plainLine(keyAnswer(item)),
      answered: !!t,
      ...(t ? { typed: plainLine(a.typed), verdict: a.verdict, correct: a.verdict === "right" ? "" : plainLine(a.correct || keyAnswer(item)), why: plainLine(missReason(item, a)) } : null),
    };
  });
  const focus = exerciseOfKey(lesson, focusKey) === ex ? Number(String(focusKey).split("/").pop()) || 0 : 0;
  // The lesson's text goes when the exercise is about it (true or false
  // about the dialogue, translating the text).
  const text = aboutTheText(ex) ? lessonTextOf(P.LESSON_TEXTS[lesson.textOf || lesson.id]) : "";
  return {
    key: `ex:${lesson.id}/${ex.n}${focus ? `/${focus}` : ""}`,
    word: P.exerciseWord,
    lesson: lesson.title,
    number: ex.number,
    title: ex.title,
    instruction: plainLine(ex.instruction),
    english: ex.english,
    ...(ex.example ? { example: plainLine(ex.example) } : null),
    items,
    ...(focus ? { focus } : null),
    ...(last ? { last } : null),
    ...(text ? { text } : null),
  };
}

// ── The page ─────────────────────────────────────────────────────────────
// `mastered`: the lessons whose test was passed (lib/lessonTest.js), shown
// with a Mastered badge on the list and on the lesson's own page.
export default function ExercisesPage({ pack, user, view, setView, onNeedKey, onTutorContext, openChat, notes = null, mastered = null }) {
  P = pack;
  const store = useAnswers(user?.id);
  const [again, setAgain] = useState(() => readAgain(user?.id));
  const startAgain = (lessonId, n) => {
    const next = { ...again, [`${lessonId}/${n}`]: new Date().toISOString() };
    setAgain(next);
    writeAgain(user?.id, next);
    store.clearExercise(`${lessonId}/${n}/`);
  };
  const lesson = view?.lesson ? P.EXERCISES_BY_ID[view.lesson] || null : null;
  const scrollRef = useRef(null);
  useEffect(() => { scrollRef.current?.scrollTo?.(0, 0); }, [view?.lesson]);
  // On the list of lessons no exercise is on screen.
  useEffect(() => { if (!lesson) onTutorContext?.(null); }, [lesson, onTutorContext]);
  // The stages folded on that list: each folds on its own, open until it's pressed.
  const [closedStages, setClosedStages] = useState(() => new Set());
  const toggleStage = (title) => setClosedStages((prev) => {
    const next = new Set(prev);
    if (next.has(title)) next.delete(title); else next.add(title);
    return next;
  });

  return (
    <div style={S.scroll} ref={scrollRef} data-exercises-page={lesson ? "lesson" : "list"}>
      <div style={S.page}>
        {store.missing && (
          <p style={S.notice} data-exercises-missing>
            Your answers are marked but not kept yet: the database needs one update. Run {P.migration} in Supabase, then reload.
          </p>
        )}
        {store.error && <p style={S.notice}>{store.error}</p>}
        {lesson ? (
          <LessonExercises
            key={lesson.id}
            user={user}
            lesson={lesson}
            store={store}
            again={again}
            startAgain={startAgain}
            mastered={!!mastered?.has(P.lessonOf(lesson.id))}
            onBack={() => setView({ lesson: null })}
            onNeedKey={onNeedKey}
            onTutorContext={onTutorContext}
            openChat={openChat}
            notes={notes}
          />
        ) : (
          <>
            {/* No intro line under the heading (owner, 2026-11-26). */}
            <h1 style={S.h1}>Exercises</h1>
            {/* Under the course's four stages, as the Lessons page on
                Flashcards is (owner, 2026-11-07). */}
            {P.EXERCISE_GROUPS.map((stage) => {
              const closed = closedStages.has(stage.title);
              return (
                <Fragment key={stage.title}>
                  <button type="button" style={S.stage} onClick={() => toggleStage(stage.title)} aria-expanded={!closed} data-exercise-stage={stage.title}>
                    {stage.title}
                    <span style={closed ? S.stageChevron : { ...S.stageChevron, ...S.stageChevronOpen }} aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                    </span>
                  </button>
                  {!closed && stageIds(stage).map((id) => {
                    const l = P.EXERCISES_BY_ID[id];
                    const t = tally(l, store.latest, again);
                    return (
                      <button key={l.id} type="button" className="ex-row" style={S.row} onClick={() => setView({ lesson: l.id })} data-exercise-lesson={l.id}>
                        <span style={S.rowMain}>
                          <span style={S.rowTitle}>
                            {l.title}
                            {mastered?.has(P.lessonOf(l.id)) && <MasteredBadge small style={{ marginLeft: 8 }} />}
                          </span>
                          <span style={S.rowCount}>{store.loading ? `${t.items} questions` : countLine(t)}</span>
                        </span>
                        <span style={S.bar} aria-hidden="true">
                          <span style={{ ...S.barFill, width: `${t.items ? Math.round((100 * t.answered) / t.items) : 0}%` }} />
                        </span>
                      </button>
                    );
                  })}
                </Fragment>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

// ── One lesson's exercises ───────────────────────────────────────────────
function LessonExercises({ user, lesson, store, again, startAgain, mastered = false, onBack, onNeedKey, onTutorContext, openChat, notes }) {
  const t = tally(lesson, store.latest, again);
  const listRef = useRef(null);

  // The item with the cursor, which the tutor is told about with its
  // exercise. Kept when the cursor goes to the tutor's own box.
  const [focusKey, setFocusKey] = useState(null);
  const onFocusItem = (e) => {
    const key = e.target?.closest?.("[data-ex-item]")?.dataset?.exItem;
    if (!key) return;
    setFocusKey(key);
  };
  const tutorFor = useCallback(
    (key) => tutorExercise(lesson, store.latest, again, key),
    [lesson, store.latest, again]
  );
  const tutorCtx = useMemo(() => tutorFor(focusKey), [tutorFor, focusKey]);
  const tellRef = useRef(onTutorContext);
  tellRef.current = onTutorContext;
  const sentRef = useRef("");
  const tellTutor = useCallback((ctx) => {
    const sig = ctx ? JSON.stringify(ctx) : "";
    if (sig === sentRef.current) return;
    sentRef.current = sig;
    tellRef.current?.(ctx);
  }, []);
  useEffect(() => { tellTutor(tutorCtx); }, [tutorCtx, tellTutor]);
  // Leaving the lesson leaves no exercise on screen. What was sent is
  // forgotten too, so the lesson opened again sends its exercise afresh.
  useEffect(() => () => { sentRef.current = ""; tellRef.current?.(null); }, []);

  // After an answer is sent, the next item still to answer gets the cursor.
  const focusNext = useCallback((fromKey) => {
    const items = [...(listRef.current?.querySelectorAll("[data-ex-item]") || [])];
    const at = items.findIndex((el) => el.dataset.exItem === fromKey);
    const next = items.slice(at + 1).find((el) => el.dataset.exState === "open");
    const input = next?.querySelector("input, textarea, button[data-truth]");
    if (input) {
      input.focus({ preventScroll: true });
      input.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    }
  }, []);

  return (
    <>
      <button type="button" style={S.back} onClick={onBack} data-exercises-back>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        All exercises
      </button>
      <h1 style={S.h1}>
        {lesson.title}
        {mastered && <MasteredBadge style={{ marginLeft: 10, position: "relative", top: -3 }} />}
      </h1>
      <div style={S.byline}>
        <span data-exercises-count>{countLine(t)}</span>
        {notes && (
          <button
            type="button"
            ref={notes.toggleRef}
            style={notes.open ? { ...S.textBtn, ...S.textBtnOn } : S.textBtn}
            onClick={notes.onToggle}
            aria-expanded={notes.open}
            title="The lesson's rules, beside the exercises"
            data-exercises-notes-toggle
          >
            Lesson notes
          </button>
        )}
      </div>
      <div ref={listRef} onFocus={onFocusItem}>
        {lesson.exercises.map((ex) => (
          <ExerciseBlock
            key={ex.n}
            user={user}
            lesson={lesson}
            exercise={ex}
            store={store}
            again={again}
            onStartAgain={() => startAgain(lesson.id, ex.n)}
            focusNext={focusNext}
            onNeedKey={onNeedKey}
          />
        ))}
      </div>
    </>
  );
}

// ── A lesson test's exercise items (lib/lessonTest.js) ───────────────────
// The answers, as this page keeps them, for the test page to sample from and
// to mark with: the same store, so an item answered there shows here too.
export const useExerciseAnswers = useAnswers;
// The lesson test (Spanish only) draws these pieces without the page, so it
// names their course first.
export const setExercisesPack = (pack) => { P = pack; };

// The first answer to an item given at or after `since` (the test's start):
// the store holds each item's latest, and an item answered in the test isn't
// asked again there, so its latest is that answer unless it was answered
// again on this page since.
export function testAnswer(store, key, since) {
  const a = store.latest[key];
  if (!a) return null;
  if (a.pending) return a;
  return at(a.answeredAt) >= at(since) ? a : null;
}

// The sampled items in sheet order, answered as on a lesson's page but with
// no Hint. One list numbered 1 to 20, with each exercise's instruction above
// its first item, and no box or Ejercicio heading per exercise (owner,
// 2026-11-28: "Grammar should be one section (and stop keeping the numbers
// from the original exercise, they should obviously be sequential for the
// test)").
// `noteOf`, for the Sentences section, whose one instruction is at its top
// (owner, 2026-12-09: "one fucking instruction at the fucking top!"): no
// exercise's instruction is shown, and each item shows instead what its
// exercise asks beyond translating, if anything (lib/lessonTest.js
// sentenceNote), under its sentence.
export function TestExerciseItems({ user, keys, since, onNeedKey, start = 1, noteOf = null }) {
  const store = useAnswers(user?.id);
  const listRef = useRef(null);
  const focusNext = useCallback((fromKey) => {
    const items = [...(listRef.current?.querySelectorAll("[data-ex-item]") || [])];
    const i = items.findIndex((el) => el.dataset.exItem === fromKey);
    const next = items.slice(i + 1).find((el) => el.dataset.exState === "open");
    const input = next?.querySelector("input, textarea, button[data-truth]");
    if (input) {
      input.focus({ preventScroll: true });
      input.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    }
  }, []);
  const groups = [];
  let number = start - 1;
  for (const key of keys) {
    const found = findItem(P.EXERCISES_BY_ID, key);
    if (!found) continue;
    const id = `${found.lesson.id}/${found.exercise.n}`;
    let g = groups[groups.length - 1];
    if (!g || g.id !== id) { g = { id, exercise: found.exercise, entries: [] }; groups.push(g); }
    g.entries.push({ key, item: found.item, number: ++number });
  }
  if (store.loading) return <p style={S.intro}>Loading your answers…</p>;
  const item = (e, exercise) => (
    <Item
      key={e.key}
      user={user}
      item={e.item}
      itemKeyValue={e.key}
      number={e.number}
      answer={testAnswer(store, e.key, since)}
      store={store}
      focusNext={focusNext}
      onNeedKey={onNeedKey}
      gapW={gapWidth(exercise.items)}
      noHint
      inTest
      note={noteOf ? noteOf(exercise) : ""}
    />
  );
  if (noteOf) {
    return (
      <div ref={listRef} data-test-exercise-sentences>
        <ol style={{ ...S.testItems, marginTop: 0 }}>
          {groups.flatMap(({ exercise, entries }) => entries.map((e) => item(e, exercise)))}
        </ol>
      </div>
    );
  }
  return (
    <div ref={listRef}>
      {groups.map(({ id, exercise, entries }, gi) => (
        <div key={id} data-test-exercise={id}>
          <div style={gi === 0 ? S.testInstr : { ...S.testInstr, ...S.testInstrNext }}>
            <div style={S.exInstr}><Rich text={exercise.instruction} /></div>
            <div style={S.exEnglish}>{exercise.english}</div>
            {exercise.example && <div style={S.exExample}><Rich text={exercise.example} /></div>}
          </div>
          <ol style={S.testItems}>
            {entries.map((e) => item(e, exercise))}
          </ol>
        </div>
      ))}
    </div>
  );
}

// Underlining on the sheet is kept as [[…]], and line breaks as \n.
function Rich({ text }) {
  const parts = String(text || "").split(/(\[\[[^\]]*\]\])/);
  return parts.map((p, i) => {
    const u = /^\[\[([^\]]*)\]\]$/.exec(p);
    const body = u ? u[1] : p;
    const lines = body.split("\n");
    const out = lines.map((ln, j) => <Fragment key={j}>{j > 0 && <br />}{ln}</Fragment>);
    return u ? <u key={i}>{out}</u> : <Fragment key={i}>{out}</Fragment>;
  });
}

function ExerciseBlock({ user, lesson, exercise, store, again, onStartAgain, focusNext, onNeedKey }) {
  let answered = 0, right = 0;
  const keys = exercise.items.map((_, i) => itemKey(lesson.id, exercise.n, i));
  const shown = keys.map((k) => shownAnswer(store.latest, again, lesson.id, exercise.n, k));
  const gapW = gapWidth(exercise.items);
  for (const a of shown) if (a && !a.pending) { answered++; if (countsAsRight(a.verdict)) right++; }
  return (
    <section style={S.ex} data-exercise={exercise.n}>
      <div style={S.exHead}>
        <span style={S.exNum}>{P.exerciseWord} {exercise.number}</span>
        <span style={S.exTitle}>{exercise.title}</span>
        {answered > 0 && (
          <span style={S.exScore} data-exercise-score>{`${right} of ${exercise.items.length} right`}</span>
        )}
      </div>
      <div style={S.exInstr}><Rich text={exercise.instruction} /></div>
      <div style={S.exEnglish}>{exercise.english}</div>
      {exercise.example && <div style={S.exExample}><Rich text={exercise.example} /></div>}
      <ol style={S.items}>
        {exercise.items.map((item, i) => (
          <Fragment key={keys[i]}>
            {item.heading && <li style={S.heading} aria-hidden="true">{item.heading}</li>}
            <Item
              user={user}
              item={item}
              itemKeyValue={keys[i]}
              number={i + 1}
              answer={shown[i]}
              store={store}
              focusNext={focusNext}
              onNeedKey={onNeedKey}
              gapW={gapW}
            />
          </Fragment>
        ))}
      </ol>
      {exercise.footnote && <div style={S.footnote}>{exercise.footnote}</div>}
      {answered > 0 && (
        <button type="button" style={S.again} onClick={onStartAgain} title="Your earlier answers are kept" data-exercise-again>
          Start this exercise again
        </button>
      )}
    </section>
  );
}

const emptyTyped = (item) => {
  const kind = kindOf(item);
  return kind === "gaps" ? item.gaps.map(() => "") : kind === "truth" ? { truth: null, text: "" } : "";
};

// Every short gap is the same width, so its size doesn't give the answer
// away; a long answer gets the room it needs.
// away; a long answer gets the room it needs. Every blank of an exercise is
// the width of its widest answer, so a wider one never tells which blank
// needs the personal a (code check 2026-11-07, no. 44).
const gapWidth = (items) => `${Math.max(9, Math.min(24, Math.max(0, ...items.flatMap((it) => (Array.isArray(it.gaps) ? it.gaps.flat() : [])).map((s) => String(s).length)) + 2))}ch`;

let ticketSeq = 0;

// `noHint`: no Hint button, in a lesson test (lib/lessonTest.js). `inTest`:
// the number sits on the line of the sentence's first words, as it should
// (owner, 2026-11-28: "fix the janky element alignments"), not above them.
function Item({ user, item, itemKeyValue: key, number, answer, store, focusNext, onNeedKey, gapW, noHint = false, inTest = false, note = "" }) {
  const kind = kindOf(item);
  const draftKey = `${user?.id}|${key}`;
  const [typed, setTypedState] = useState(() => drafts.get(draftKey) ?? emptyTyped(item));
  const setTyped = (v) => { drafts.set(draftKey, v); setTypedState(v); };
  const [problem, setProblem] = useState(null);
  // How much of the hint shows: none, then one more letter of each word per
  // press. It goes once the item is answered.
  const [hint, setHintState] = useState(() => hintsKept.get(draftKey) ?? 0);
  const setHint = (h) => setHintState((cur) => {
    const next = typeof h === "function" ? h(cur) : h;
    if (next) hintsKept.set(draftKey, next); else hintsKept.delete(draftKey);
    return next;
  });
  const levels = hintLevels(item);
  const itemRef = useRef(null);
  const open = !answer;

  // The cursor stays where it was typing; pressed from outside the item, it
  // goes to the item's first empty box.
  const moreHint = () => {
    setHint((h) => Math.min(h + 1, levels));
    const li = itemRef.current;
    if (li && !li.contains(document.activeElement)) {
      const boxes = [...li.querySelectorAll("input, textarea")];
      (boxes.find((el) => !el.value.trim()) || boxes[0])?.focus({ preventScroll: true });
    }
  };

  const check = async () => {
    if (!isAnswered(item, typed)) return;
    setProblem(null);
    setHint(0);
    const hints = hint;
    const ticket = ++ticketSeq;
    const now = new Date().toISOString();
    const line = typedText(item, typed);
    // An answer accepted before is right, as the key's own are.
    // One the owner marked wrong for every student is wrong unless the key
    // itself takes it, as the server will say.
    const keyed = markByKey(item, typed);
    const byKey = isAccepted(store.accepted, key, line) ? { verdict: "right" }
      : keyed && keyed.verdict !== "right" && lineRejected(store.accepted, key, line) ? { ...keyed, verdict: "wrong" } : keyed;
    // The key's verdict is shown at once; Claude's is waited for.
    store.record(byKey
      ? { key, typed: line, verdict: byKey.verdict, markedBy: "key", note: "", correct: byKey.correct || "", answeredAt: now, ticket }
      : { key, typed: line, pending: true, answeredAt: now, ticket });
    const sent = typed;
    drafts.delete(draftKey);
    setTypedState(emptyTyped(item));
    focusNext(key);
    try {
      const { answer: a, saved, missing } = await markAnswer({ key, typed: sent, hints, course: P.course }, { supabase, user });
      if (missing) { store.missing = true; }
      store.record({ ...a, answeredAt: a.answeredAt || now, ticket, unsaved: !saved && !missing });
    } catch (e) {
      if (byKey) {
        store.record({ key, typed: line, verdict: byKey.verdict, markedBy: "key", note: "", correct: byKey.correct || "", answeredAt: now, ticket, unsaved: true, unsavedWhy: e?.message || "" });
      } else {
        // Nothing was marked: the answer goes back in the box to try again,
        // with the hint as it was.
        store.forget(key, ticket);
        setHint(hints);
        drafts.set(draftKey, sent);
        setTypedState(sent);
        setProblem({ message: e?.message || "Couldn’t mark that. Try again.", code: e?.code || "" });
      }
    }
  };

  const onEnter = (e) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (item.long && !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    if (kind === "gaps") {
      const i = Number(e.currentTarget.dataset.gap);
      if (!typed[i]?.trim()) return;
      // The next empty blank after this one, else the first empty one before it.
      let empty = typed.findIndex((v, j) => j > i && !v.trim());
      if (empty < 0) empty = typed.findIndex((v) => !v.trim());
      if (empty >= 0) {
        e.currentTarget.parentElement?.querySelectorAll("input[data-gap]")?.[empty]?.focus();
        return;
      }
    }
    check();
  };

  const state = !open ? (answer.pending ? "checking" : "done") : "open";
  return (
    <li ref={itemRef} style={inTest ? S.testItem : S.item} data-ex-item={key} data-ex-state={state} data-ex-kind={kind}>
      <span style={inTest ? S.testItemNum : S.itemNum} data-ex-number>{number}</span>
      <div style={S.itemBody}>
        {open ? (
          <>
            {/* A sentence with blanks is its own answer box: its Check sits
                on the sentence's row, greyed until every blank is filled, as
                beside an answer box (owner, 2026-11-02, choosing the mockup
                with Hint under the answer). It used to appear under the
                sentence only once something was typed. */}
            {kind === "gaps" ? (
              <div style={S.gapRow}>
              <div style={S.gapPrompt}>
                {String(item.prompt).split("___").map((part, i, all) => (
                  <Fragment key={i}>
                    <Rich text={part} />
                    {i < all.length - 1 && (
                      <input                        style={{ ...S.gap, width: gapW }}
                        value={typed[i] || ""}
                        onChange={(e) => setTyped(typed.map((v, j) => (j === i ? e.target.value : v)))}
                        onKeyDown={onEnter}
                        data-gap={i}
                        aria-label={`Blank ${i + 1}`}
                        autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                        lang={P.lang}
                      />
                    )}
                  </Fragment>
                ))}
              </div>
                <button
                  type="button"
                  style={{ ...S.btn, ...(isAnswered(item, typed) ? null : S.btnOff) }}
                  disabled={!isAnswered(item, typed)}
                  onClick={check}
                  data-ex-check
                >
                  Check
                </button>
              </div>
            ) : (
              <div style={S.prompt}><Rich text={item.prompt} /></div>
            )}
            {/* In a test's Sentences: what the item's exercise asks beyond
                translating ("With the imperfect."), as the section's one
                instruction at its top doesn't say it (TestExerciseItems). */}
            {note && <div style={S.itemNote} data-ex-note>{note}</div>}
            {kind === "truth" && (
              <div style={S.truthRow}>
                {[[true, P.truth.yes], [false, P.truth.no]].map(([v, label]) => (
                  <button
                    key={label}                    type="button"
                    data-truth={String(v)}
                    aria-pressed={typed.truth === v}
                    style={{ ...S.truthBtn, ...(typed.truth === v ? S.truthBtnOn : S.truthBtnOff) }}
                    onClick={() => setTyped({ ...typed, truth: v })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {kind !== "gaps" && (
              <div style={S.ansRow}>
                {item.long ? (
                  <textarea                    style={S.textarea}
                    rows={6}
                    value={typed}
                    placeholder="Your answer (⌘ Enter to check)"
                    onChange={(e) => setTyped(e.target.value)}
                    onKeyDown={onEnter}
                    lang={P.lang}
                    autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                    aria-label="Your answer"
                  />
                ) : (
                  <input                    style={S.input}
                    value={kind === "truth" ? typed.text : typed}
                    placeholder={kind === "truth" ? "A sentence that confirms or corrects it" : "Your answer"}
                    onChange={(e) => setTyped(kind === "truth" ? { ...typed, text: e.target.value } : e.target.value)}
                    onKeyDown={onEnter}
                    autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                    lang={P.lang}
                    aria-label="Your answer"
                  />
                )}
                <button
                  type="button"
                  style={{ ...S.btn, ...(item.long ? null : { alignSelf: "stretch" }), ...(isAnswered(item, typed) ? null : S.btnOff) }}
                  disabled={!isAnswered(item, typed)}
                  onClick={check}
                  data-ex-check
                >
                  Check
                </button>
              </div>
            )}
            {/* Hint under the answer, at its left edge, and what it shows on
                the same line (owner, 2026-11-02: "what about Hint bottom left
                aligned to your answer type space"). It goes once the whole
                answer shows. */}
            {!noHint && <div style={kind === "gaps" ? S.hintRow : { ...S.hintRow, ...S.hintRowUnder }}>
              {hint < levels && (
                <button
                  type="button"
                  style={S.hintBtn}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={moreHint}
                  title="Shows the first letter of each word of the answer, then one more letter each time"
                  data-ex-hint-btn
                >
                  {hint ? "Show more" : "Hint"}
                </button>
              )}
              {hint > 0 && (
                <span style={S.hintLine} data-ex-hint>
                  <b>Hint:</b> <span style={S.hintText}>{hintText(item, hint)}</span>
                </span>
              )}
            </div>}
            {problem && (
              <div style={S.inlineError} role="alert">
                {problem.message}
                {(problem.code === BYOK_REQUIRED || problem.code === BAD_KEY) && onNeedKey && (
                  <button type="button" style={S.errorAction} onClick={onNeedKey}>
                    {problem.code === BAD_KEY ? "Update your key" : "Connect Claude account"}
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <Marked item={item} answer={answer} user={user} store={store} />
        )}
      </div>
    </li>
  );
}


// The answer as typed, the blanks' words picked out.
function TypedLine({ text }) {
  // Underlining from the sheet ([[…]]) is left to Rich.
  const parts = String(text || "").split(/(\[\[[^\]]*\]\]|\[[^\]]*\])/);
  return parts.map((p, i) => {
    const m = !p.startsWith("[[") && /^\[([^\]]*)\]$/.exec(p);
    return m ? <b key={i} style={S.typedGap}>{m[1]}</b> : <Fragment key={i}><Rich text={p} /></Fragment>;
  });
}

function Marked({ item, answer, user, store }) {
  const kind = kindOf(item);
  const [why, setWhy] = useState(false);
  const dispute = useAnswerDispute({ user, answer, course: P.course, onAccepted: (line, how) => store.accept(answer.key, line, how) });
  if (answer.pending) {
    return (
      <>
        {kind !== "gaps" && <div style={S.prompt}><Rich text={item.prompt} /></div>}
        <div style={S.mine}><TypedLine text={answer.typed} /></div>
        <div style={S.checking} data-ex-checking>Claude is checking this answer…</div>
      </>
    );
  }
  const v = answer.verdict;
  // The verdict alone, and under a miss one line, the answer corrected (owner,
  // 2026-10-25: "get rid of the description after the right/wrong tag", "only
  // need corrected, not the answer. change to correct:"). The two used to
  // differ: "Corrected: alrededor del mundo", "The answer: por el mundo". It
  // is Claude's correction of what was typed, or, where there is none (an
  // accent the key caught, a true-or-false pressed the wrong way), the key's
  // answer. Claude's sentence saying why is still kept with the answer, and
  // shows under a miss only when "Why?" is pressed (owner, 2026-10-26:
  // "there should also be a "why was my answer wrong" option"); for a miss
  // the key marked, the key says why (keyReason). The correct answer comes
  // first, under yours, then the verdict and why (owner, 2026-11-02:
  // "correct answer should be first and then almost/correct/wrong and why").
  // Since 2026-11-07 (owner, from a mockup: VerdictMark.jsx) the verdict is a
  // mark before the answer, in its colour, and the correct answer is in
  // italics with no "Correct:" before it.
  const correct = v === "right" ? "" : answer.correct || keyAnswer(item);
  const reason = missReason(item, answer);
  const showWhy = v !== "right" && !!reason && !why;
  const showDispute = v !== "right" && (!dispute.state || dispute.state.step === "error");
  const reviewing = dispute.state?.step === "reviewing";
  return (
    <>
      {kind !== "gaps" && <div style={S.prompt}><Rich text={item.prompt} /></div>}
      <div style={{ ...M.answer, color: VERDICT_INK[v] }} data-ex-typed data-ex-verdict={v}><VerdictMark verdict={v} /><span><TypedLine text={answer.typed} /></span></div>
      {correct && <div style={M.correct} data-ex-correct><Rich text={correct} /></div>}
      {(showWhy || showDispute || reviewing) && (
        <div style={M.links}>
          {showWhy && <button type="button" style={S.link} onClick={() => setWhy(true)} data-ex-why>Why?</button>}
          {showDispute && <button type="button" style={S.link} onClick={() => dispute.send()} data-ex-dispute>My answer should be accepted</button>}
          {reviewing && <span style={M.reviewing}>Reviewing your answer…</span>}
        </div>
      )}
      {why && reason && (
        <div style={M.says} data-ex-reason><b>Why:</b> {reason}</div>
      )}
      {dispute.state?.step === "declined" && (
        <div style={M.says} data-ex-dispute-reason>
          {dispute.state.reasoning}{" "}
          {!dispute.state.decided && <button type="button" style={S.link} onClick={() => dispute.send(true)} data-ex-accept-anyway>Accept anyway</button>}
        </div>
      )}
      {(dispute.state?.step === "accepted" || answer.accepted) && (
        <div style={M.quiet} data-ex-accepted>{acceptedLine(dispute.state, answer)}</div>
      )}
      {dispute.state?.step === "error" && <div style={M.error} role="alert">{dispute.state.message}</div>}
      {answer.unsaved && <div style={M.quiet}>This answer was marked but not saved, so it won’t be here next time.{answer.unsavedWhy ? ` ${answer.unsavedWhy}` : ""}</div>}
    </>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────
// The Podcasts page's look (src/PodcastsPage.jsx): the same page width,
// headings, verdict colours and buttons.
const LINE = "rgba(3,22,50,0.07)";
const OK_INK = "#2f6f5e";

// A small underlined button that reads as a link: "Hint", "Why?".
const LINK = { padding: 0, border: "none", background: "transparent", fontFamily: T.font.sans, fontSize: 11.5, fontWeight: 600, color: T.color.onSurfaceVariant, cursor: "pointer", textDecoration: "underline", textDecorationColor: "rgba(3,22,50,0.25)", textUnderlineOffset: 2 };

const S = {
  scroll: { flex: 1, minHeight: 0, overflowY: "auto", boxSizing: "border-box" },
  page: { maxWidth: 760, marginTop: 0, marginRight: "auto", marginBottom: 0, marginLeft: "auto", paddingTop: 36, paddingRight: 32, paddingBottom: 90, paddingLeft: 32, boxSizing: "border-box", fontFamily: T.font.sans, color: T.color.onSurface },
  h1: { fontFamily: T.font.serif, fontWeight: 600, fontSize: 30, color: T.color.primary, letterSpacing: "-0.02em", margin: "0 0 20px", lineHeight: 1.2, paddingRight: 56 },
  intro: { margin: "-6px 0 22px", fontSize: 14, lineHeight: 1.55, color: T.color.onSurfaceVariant, maxWidth: 600 },
  notice: { margin: "0 0 18px", padding: "14px 18px", background: T.color.surfaceLowest, border: `1px solid ${LINE}`, borderRadius: T.radius.xl, fontSize: 13.5, lineHeight: 1.55, color: T.color.primary },

  // A stage's heading, the same as a heading on the Lessons page.
  stage: { display: "flex", alignItems: "center", gap: 10, padding: 0, border: "none", background: "transparent", cursor: "pointer", fontSize: 20, fontWeight: 600, color: T.color.primary, fontFamily: T.font.serif, margin: "32px 0 14px", textAlign: "left" },
  stageChevron: { display: "flex", opacity: 0.6, transition: "transform 0.2s" },
  stageChevronOpen: { transform: "rotate(180deg)" },

  row: { display: "flex", alignItems: "center", gap: 18, width: "100%", padding: "14px 18px", background: T.color.surfaceLowest, borderWidth: 1, borderStyle: "solid", borderColor: LINE, borderRadius: T.radius.xl, marginBottom: 8, cursor: "pointer", textAlign: "left", fontFamily: T.font.sans, boxSizing: "border-box" },
  rowMain: { display: "block", flex: 1, minWidth: 0 },
  rowTitle: { display: "block", fontFamily: T.font.serif, fontSize: 15, fontWeight: 600, color: T.color.primary, lineHeight: 1.35 },
  rowCount: { display: "block", marginTop: 4, fontSize: 12, color: T.color.onSurfaceVariant, fontVariantNumeric: "tabular-nums" },
  bar: { position: "relative", display: "block", width: 90, height: 6, flexShrink: 0, background: T.color.surfaceHigh, borderRadius: 3, overflow: "hidden" },
  barFill: { position: "absolute", left: 0, top: 0, bottom: 0, background: T.color.secondary, borderRadius: 3 },

  back: { display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 14px 6px 11px", marginBottom: 18, background: "transparent", borderWidth: 1, borderStyle: "solid", borderColor: LINE, borderRadius: T.radius.full, cursor: "pointer", fontFamily: T.font.sans, fontSize: 11.5, color: T.color.onSurface, fontWeight: 700, letterSpacing: "0.01em" },
  byline: { display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", fontSize: 13, color: T.color.onSurfaceVariant, margin: "-12px 0 20px", fontVariantNumeric: "tabular-nums" },
  textBtn: { padding: "5px 12px", borderWidth: 1, borderStyle: "solid", borderColor: "rgba(3,22,50,0.15)", borderRadius: T.radius.full, background: T.color.surfaceLowest, fontFamily: T.font.sans, fontSize: 11.5, fontWeight: 700, color: T.color.primary, cursor: "pointer" },
  textBtnOn: { background: T.color.primary, borderColor: T.color.primary, color: T.color.onPrimary },

  ex: { padding: "20px 22px 18px", background: T.color.surfaceLowest, borderWidth: 1, borderStyle: "solid", borderColor: LINE, borderRadius: T.radius.xl, marginBottom: 16 },
  exHead: { display: "flex", alignItems: "baseline", gap: 10, marginBottom: 8 },
  exNum: { fontSize: 11, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: T.color.secondary },
  exTitle: { fontFamily: T.font.serif, fontSize: 16, fontWeight: 600, color: T.color.primary },
  exScore: { marginLeft: "auto", fontSize: 12, fontWeight: 700, color: OK_INK, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },
  exInstr: { fontFamily: T.font.serif, fontSize: 14.5, fontStyle: "italic", color: T.color.primary, lineHeight: 1.5 },
  exEnglish: { fontSize: 12.5, color: T.color.onSurfaceVariant, marginTop: 3, lineHeight: 1.5 },
  exExample: { marginTop: 10, padding: "8px 12px", background: T.color.surfaceLow, borderRadius: T.radius.lg, fontSize: 13.5, color: T.color.primary, lineHeight: 1.5 },
  footnote: { marginTop: 8, fontSize: 12, color: T.color.onSurfaceVariant },
  items: { listStyle: "none", margin: "14px 0 0", padding: 0 },
  heading: { margin: "14px 0 2px", fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", color: T.color.primary },
  item: { display: "flex", gap: 12, padding: "12px 0", borderTop: `1px solid ${LINE}` },
  itemNum: { width: 22, flexShrink: 0, paddingTop: 2, fontSize: 12, fontWeight: 700, color: "rgba(3,22,50,0.4)", fontVariantNumeric: "tabular-nums" },
  // A lesson test's Grammar: one list inside the part's own box. The number
  // shares the baseline of the item's first line.
  testItems: { listStyle: "none", margin: "10px 0 0", padding: 0 },
  testItem: { display: "flex", alignItems: "baseline", gap: 12, padding: "12px 0", borderTop: `1px solid ${LINE}` },
  testItemNum: { width: 22, flexShrink: 0, fontSize: 12, fontWeight: 700, color: "rgba(3,22,50,0.4)", fontVariantNumeric: "tabular-nums" },
  testInstr: { paddingTop: 4 },
  testInstrNext: { paddingTop: 22, borderTop: `1px solid ${LINE}` },
  itemBody: { flex: 1, minWidth: 0 },
  prompt: { fontFamily: T.font.serif, fontSize: 15.5, lineHeight: 1.9, color: T.color.primary },
  itemNote: { fontSize: 12.5, fontStyle: "italic", color: T.color.onSurfaceVariant, lineHeight: 1.5, marginTop: -2 },
  gap: { display: "inline-block", margin: "0 4px", padding: "1px 6px", borderWidth: 0, borderBottomWidth: 2, borderStyle: "solid", borderColor: "rgba(3,22,50,0.25)", borderRadius: 0, background: "rgba(3,22,50,0.035)", fontFamily: T.font.serif, fontSize: 15.5, color: T.color.primary, outline: "none", boxSizing: "content-box" },
  gapRow: { display: "flex", alignItems: "center", gap: 10 },
  gapPrompt: { flex: 1, minWidth: 0, fontFamily: T.font.serif, fontSize: 15.5, lineHeight: 1.9, color: T.color.primary },
  ansRow: { display: "flex", gap: 10, marginTop: 8, alignItems: "flex-end" },
  input: { flex: 1, minWidth: 0, padding: "9px 12px", borderWidth: 1, borderStyle: "solid", borderColor: "rgba(3,22,50,0.14)", borderRadius: T.radius.lg, background: T.color.surfaceLowest, fontFamily: T.font.sans, fontSize: 14, color: T.color.onSurface, outline: "none", boxSizing: "border-box" },
  textarea: { flex: 1, minWidth: 0, resize: "vertical", padding: "10px 12px", borderWidth: 1, borderStyle: "solid", borderColor: "rgba(3,22,50,0.14)", borderRadius: T.radius.lg, background: T.color.surfaceLowest, fontFamily: T.font.sans, fontSize: 14, lineHeight: 1.5, color: T.color.onSurface, outline: "none", boxSizing: "border-box" },
  btn: { padding: "9px 16px", border: "none", borderRadius: T.radius.md, background: T.gradient.ink, color: T.color.onPrimary, fontFamily: T.font.sans, fontWeight: 700, fontSize: 12.5, cursor: "pointer", whiteSpace: "nowrap", opacity: 1 },
  btnOff: { opacity: 0.35, cursor: "default" },
  truthRow: { display: "flex", gap: 8, marginTop: 8 },
  truthBtn: { padding: "6px 14px", borderWidth: 1, borderStyle: "solid", borderRadius: T.radius.full, fontFamily: T.font.sans, fontSize: 12, fontWeight: 700, cursor: "pointer" },
  truthBtnOn: { background: T.color.primary, borderColor: T.color.primary, color: T.color.onPrimary },
  truthBtnOff: { background: T.color.surfaceLowest, borderColor: "rgba(3,22,50,0.15)", color: T.color.primary },
  hintRow: { display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 12, rowGap: 2, marginTop: 2 },
  hintRowUnder: { marginTop: 5 },
  hintBtn: { ...LINK, whiteSpace: "nowrap" },
  hintLine: { fontSize: 13.5, lineHeight: 1.6, color: T.color.primary },
  // Monospaced and spaced out, so every hidden letter is its own _ to count.
  hintText: { fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace", fontSize: 13.5, letterSpacing: "0.12em", whiteSpace: "pre-wrap" },
  inlineError: { marginTop: 8, fontSize: 12.5, color: T.color.error, lineHeight: 1.5 },
  errorAction: { marginLeft: 8, padding: "4px 10px", borderWidth: 1, borderStyle: "solid", borderColor: "rgba(3,22,50,0.2)", borderRadius: T.radius.md, background: T.color.surfaceLowest, color: T.color.primary, fontFamily: T.font.sans, fontSize: 11.5, fontWeight: 700, cursor: "pointer" },

  mine: { marginTop: 4, paddingLeft: 12, borderLeft: `3px solid ${T.color.surfaceHigh}`, fontFamily: T.font.serif, fontSize: 15, lineHeight: 1.6, color: T.color.onSurface, whiteSpace: "pre-wrap" },
  // The blanks' words in bold, in the colour of the rest of the answer.
  typedGap: { fontWeight: 700 },
  checking: { marginTop: 8, fontSize: 12.5, color: T.color.onSurfaceVariant, fontStyle: "italic" },
  link: LINK,
  again: { marginTop: 12, padding: "7px 14px", borderWidth: 1, borderStyle: "solid", borderColor: "rgba(3,22,50,0.15)", borderRadius: T.radius.md, background: "transparent", color: T.color.primary, fontFamily: T.font.sans, fontWeight: 700, fontSize: 12, cursor: "pointer" },
};
