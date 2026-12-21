// A lesson's test (Spanish, owner 2026-11-25; French since 2026-12-01): a
// sample of its flashcards, exercise items and dialogue sentences, answered
// in one sitting. Passing makes the lesson Mastered. The rules are in
// lib/lessonTest.js.
//
// Everything is answered on this page (owner, 2026-11-26: "the test should be
// self-contained"). The exercise items and sentences in the same boxes as on
// Exercises and Dialogues, kept in the same place. The flashcards one at a
// time, marked as Cards marks a typed answer and kept as practice; the shell
// (FlashcardApp) hands down how (`testCards`).
//
// Nothing takes the cursor when the page opens: a box that did scrolled the
// page down to the dialogue (owner, 2026-11-26: "it took me to part 4
// first"). Once you are answering, the next box takes it.
//
// Which course's sheets and dialogues it draws on is its `side`, handed in by
// LessonTestPageEs.jsx or LessonTestPageFr.jsx, so a course's test downloads
// only that course's sheets (as ExercisesPageEs and ExercisesPageFr do):
//   course          "es" or "fr"
//   exercisesById   the course's sheets by id
//   sheetsOf(id)    a lesson's sheets: Spanish's own and its annex (Lesson
//                   8's); French's every sheet named after it (Leçon 6's three)
//   dialoguesOf(id) a lesson's dialogues, in order
//   exercisesPack, dialoguesPack  the Exercises and Dialogues pages' packs

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { T } from "./theme";
import { DIALOGUE_PREFIX } from "./lib/dialogueRounds.js";
import { PER_PART, newTest, scoreTest, toAsk, needed, withoutTextItems, allAsked, partsOf, inSection, BY_KIND, attemptsOf, withAttemptStarted, withFinish, endingLine, sectionPools, sentencesInto, sentencesInstruction, sentenceNote, missedCards, introBySentences } from "./lib/lessonTest.js";
import { useExerciseAnswers, testAnswer, TestExerciseItems, setExercisesPack } from "./ExercisesPage";
import { useDialogueRows, testSentenceAnswer, TestSentences, setDialoguesPack } from "./DialoguesPage";
import { isSendingEnter } from "./answerItem";
import MasteredBadge from "./MasteredBadge";

const LINE = "rgba(3,22,50,0.07)";
const GREEN = "#2f6f5e";
const RED = "#a3412e";
const plural = (n, one, many) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
// How long the Test over card stays before the result, and how long the card,
// the grey and the page take to fade (the same in styles.css,
// "The lesson test's Test over card").
export const ENDING_MS = 5000;
const FADE_MS = 450;
const dayOf = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

export default function LessonTestPage({ side, user, lesson, tests, saveTests, cards, sectionOf, direction, testCards, onBack, onNeedKey }) {
  // The pages' pieces it draws use this course.
  setExercisesPack(side.exercisesPack);
  setDialoguesPack(side.dialoguesPack);
  const exStore = useExerciseAnswers(user?.id);
  const dgStore = useDialogueRows(user?.id);
  const kept = tests?.[lesson.id] || {};
  // The lesson's test sentences, if it has them: its test is those alone
  // (lib/lessonTest.js, A test of sentences alone).
  const testSheet = side.testSheetOf?.(lesson.id) || null;
  // Without exercises that need the lesson's text (lib/lessonTest.js), for a
  // test begun before they were left out.
  // And with every question asked, for a test begun when some weren't.
  const test = useMemo(() => allAsked(withoutTextItems(kept.test || null, side.exercisesById, side.course)), [kept.test, side]);
  const result = kept.result || null;
  const loading = exStore.loading || dgStore.loading;

  const answerOf = (k) => (String(k).startsWith(DIALOGUE_PREFIX)
    ? testSentenceAnswer(dgStore, k, test?.started)
    : testAnswer(exStore, k, test?.started));
  const score = test ? scoreTest(test, answerOf) : null;
  const answerOfRef = useRef(answerOf);
  answerOfRef.current = answerOf;

  // A test answered in full is finished at once: its result is kept and the
  // test cleared, once. A test a part can no longer pass ends too (owner,
  // 2026-12-08), but not with a jump straight to the result while you are
  // typing the next answer (owner, 2026-12-11: "we need to give the user some
  // notification, not just an abrupt jump"): the screen greys out and a
  // "Test over" card says why, for ENDING_MS or until See result, then the
  // card, the grey and the test fade out together and the result fades in
  // (owner: "the elements need to appear and disappear in sync").
  const finishing = useRef(null);
  const scoreRef = useRef(score);
  scoreRef.current = score;
  const testRef = useRef(test);
  testRef.current = test;
  const finish = () => {
    const t = testRef.current;
    if (!t || finishing.current === t.started) return;
    finishing.current = t.started;
    const sc = scoreRef.current;
    saveTests((all) => {
      const cur = all[lesson.id] || {};
      if (cur.test?.started !== t.started) return all;
      // The result kept, the attempt ended, and a failed retest after a pass
      // asking for the daily cards back (lib/lessonTest.js withFinish).
      // A test of sentences passed keeps the cards of the sentences missed in
      // the daily cards (lib/lessonTest.js missedCards).
      return { ...all, [lesson.id]: withFinish(cur, sc, t.design, Date.now(), missedCards(t, answerOfRef.current)) };
    });
  };
  // { started, line, phase: "in" | "out" } while the Test over card shows.
  const [ending, setEnding] = useState(null);
  const [resultFadesIn, setResultFadesIn] = useState(false);
  useEffect(() => {
    if (!test || finishing.current === test.started) return;
    if (score?.complete) finish();
    else if (score?.failed && ending?.started !== test.started) {
      setEnding({ started: test.started, line: endingLine(score, test.design), phase: "in" });
    }
  });
  const showEnding = !!(ending && test && ending.started === test.started);
  useEffect(() => {
    if (!ending) return undefined;
    if (ending.phase === "in") {
      const t = setTimeout(() => setEnding((e) => (e === ending ? { ...e, phase: "out" } : e)), ENDING_MS);
      return () => clearTimeout(t);
    }
    // Faded out: the result is kept, the page goes back to its top and
    // fades in with it.
    const t = setTimeout(() => {
      finish();
      setEnding(null);
      setResultFadesIn(true);
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    }, FADE_MS);
    return () => clearTimeout(t);
    // finish reads the latest test and score through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ending]);
  // While the card shows, the answer being typed loses the cursor and the
  // test can't be answered or left from the keyboard.
  const pageRef = useRef(null);
  const cardRef = useRef(null);
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return undefined;
    if (!showEnding) { el.inert = false; return undefined; }
    if (el.contains(document.activeElement)) document.activeElement.blur();
    el.inert = true;
    cardRef.current?.focus({ preventScroll: true });
    return () => { el.inert = false; };
  }, [showEnding]);
  const seeResult = () => setEnding((e) => (e && e.phase === "in" ? { ...e, phase: "out" } : e));

  const start = () => {
    const t = newTest({
      lessonId: lesson.id,
      cards,
      sectionOf,
      sheets: side.sheetsOf(lesson.id),
      dialogues: side.dialoguesOf(lesson.id),
      testSheet: testSheet,
      course: side.course,
      direction,
    });
    // Each attempt is kept, so Stats can count its answers (lib/lessonTest.js,
    // Attempts); a restart ends the attempt under way.
    saveTests((all) => {
      const cur = all[lesson.id] || {};
      return { ...all, [lesson.id]: { ...cur, test: t, att: withAttemptStarted(attemptsOf(cur), t.started) } };
    });
  };
  // Restart: a new test at once, picked afresh (the answers given in this one
  // are kept, but make no result).
  const restart = () => {
    if (!window.confirm("Restart this test with new questions? The answers you've given are kept, but they won't make a result. Your last result stays as it is.")) return;
    start();
  };

  // A reload comes back to where you were on the page, not to its top
  // (owner, 2026-11-28: "every time i hard reset the page it goes to the
  // vocab section"). The scroll is kept for the tab (sessionStorage) and put
  // back once the sections have drawn, which takes a moment as each loads.
  // What is kept is the question at the top of the screen and how far down
  // it sat, not a pixel count: the answers above it load after the page
  // draws and push it down, so a pixel count lands somewhere else. For the
  // first seconds the place is put back on every frame, until the page stops
  // growing or you scroll yourself.
  const scrollRef = useRef(null);
  const scrollKey = `testScroll:${lesson.id}`;
  const restoringRef = useRef(false);
  const ANCHORS = "[data-ex-item], [data-dialogue-item], [data-test-card], [data-lesson-test-part]";
  useEffect(() => {
    let kept = null;
    try { kept = JSON.parse(sessionStorage.getItem(scrollKey) || "null"); } catch { /* none kept */ }
    if (!kept?.anchor) return undefined;
    restoringRef.current = true;
    const until = Date.now() + 5000;
    let frame;
    const stop = () => { restoringRef.current = false; cancelAnimationFrame(frame); };
    const el = scrollRef.current;
    const mine = ["wheel", "touchstart", "keydown", "mousedown"];
    mine.forEach((ev) => el?.addEventListener(ev, stop, { once: true, passive: true }));
    const put = () => {
      const box = scrollRef.current;
      const target = box?.querySelector(`[${kept.attr}="${CSS.escape(kept.anchor)}"]`);
      if (box && target) box.scrollTop += target.getBoundingClientRect().top - box.getBoundingClientRect().top - kept.offset;
      if (Date.now() < until && restoringRef.current) frame = requestAnimationFrame(put);
      else restoringRef.current = false;
    };
    frame = requestAnimationFrame(put);
    return () => { stop(); mine.forEach((ev) => el?.removeEventListener(ev, stop)); };
  }, [scrollKey]);
  const keepScroll = (e) => {
    if (restoringRef.current) return;
    const box = e.currentTarget;
    const top = box.getBoundingClientRect().top;
    const first = [...box.querySelectorAll(ANCHORS)].find((n) => n.getBoundingClientRect().bottom > top + 1);
    if (!first) return;
    const attr = ["data-ex-item", "data-dialogue-item", "data-test-card", "data-lesson-test-part"].find((x) => first.hasAttribute(x));
    try { sessionStorage.setItem(scrollKey, JSON.stringify({ attr, anchor: first.getAttribute(attr), offset: Math.round(first.getBoundingClientRect().top - top) })); } catch { /* private window */ }
  };

  // What the lesson has for each section, for the words before Start: a
  // French lesson can lack one (Leçon 8 has no grammar exercise). Worked out
  // only while that is showing.
  const pools = useMemo(
    () => (test || testSheet ? null : sectionPools({ cards, sectionOf, sheets: side.sheetsOf(lesson.id), dialogues: side.dialoguesOf(lesson.id), course: side.course })),
    // sectionOf is the same lookup for the same lesson, whatever its identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [!test, cards, lesson.id, side],
  );

  const mastered = result?.passed === true;
  // A test by kind (lib/lessonTest.js) keeps its Sentences' sheet sentences
  // and sentence cards with Grammar's items and Vocab's cards, marked `s`.
  const byKind = test?.design === "kind";
  // A test of sentences keeps them all as `items`.
  const bySentences = test?.design === "sentences";
  const itemKeys = useMemo(() => (bySentences ? [] : toAsk(byKind ? inSection(test?.items, false) : test?.items).map((e) => e.k)), [test?.items, byKind, bySentences]);
  const sentenceItemKeys = useMemo(() => (bySentences ? toAsk(test?.items) : byKind ? toAsk(inSection(test?.items, true)) : []).map((e) => e.k), [test?.items, byKind, bySentences]);
  const sentenceKeys = useMemo(() => toAsk(test?.sentences).map((e) => e.k), [test?.sentences]);
  // The Sentences section's one instruction, at its top (owner, 2026-12-09:
  // "one fucking instruction at the fucking top!"; lib/lessonTest.js). It says
  // into English as well where a sheet's sentence or a sentence card in this
  // test goes that way.
  const sentencesLine = useMemo(() => {
    const exerciseOf = (k) => {
      const [sheet, n] = String(k).split("/");
      return side.exercisesById?.[sheet]?.exercises?.find((ex) => String(ex.n) === n) || null;
    };
    const intoEnglish = (byKind ? inSection(test?.items, true) : []).some((e) => sentencesInto(exerciseOf(e.k)) === "English")
      || (byKind ? inSection(test?.cards, true) : []).some((e) => String(e.k).endsWith(":fr"));
    return sentencesInstruction(side.exercisesPack?.language || "Spanish", intoEnglish);
  }, [test?.items, test?.cards, byKind, side]);

  return (
    <div style={S.scroll} data-lesson-test-page={lesson.id} ref={scrollRef} onScroll={keepScroll}>
      <div
        ref={pageRef}
        style={S.page}
        className={showEnding && ending.phase === "out" ? "lesson-test-fade-out" : resultFadesIn && !test ? "lesson-test-fade-in" : undefined}
        onAnimationEnd={(e) => { if (e.target === e.currentTarget && e.animationName === "lesson-test-fade-in") setResultFadesIn(false); }}
      >
        <button type="button" style={S.back} onClick={onBack} data-lesson-test-back>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
          All lessons
        </button>
        <h1 style={S.h1}>
          {`Test: ${lesson.title}`}
          {mastered && <MasteredBadge style={{ marginLeft: 10, position: "relative", top: -3 }} />}
        </h1>

        {result && !test && <ResultCard result={result} lessonTitle={lesson.title} />}

        {!test && (
          <section style={S.card} data-lesson-test-intro>
            {testSheet ? (
              <p style={S.para} data-lesson-test-by-sentences>
                {introBySentences(testSheet)}
              </p>
            ) : BY_KIND.has(lesson.id) ? (
              <p style={S.para} data-lesson-test-by-kind>
                {introByKind(pools, side.sheetsOf(lesson.id).length)}
              </p>
            ) : (
              <p style={S.para}>
                {`This test asks up to ${PER_PART} of the lesson's flashcards, ${PER_PART} of its exercise items and ${PER_PART} of its dialogue sentences, picked from across the lesson. You pass with ${needed(PER_PART)} of ${PER_PART} or more right in each part, and the lesson is then Mastered.`}
              </p>
            )}
            <p style={S.para}>
              There is no Hint.
            </p>
            <p style={S.para}>
              {testSheet
                ? "Once the lesson is Mastered, its cards are taken out of your daily cards, except the cards in the sentences you got wrong. You can switch Daily back on for the lesson on the Lessons page."
                : "Once the lesson is Mastered, its cards are taken out of your daily cards. You can switch Daily back on for the lesson on the Lessons page."}
            </p>
            <button type="button" style={{ ...S.primary, ...(loading ? S.off : null) }} disabled={loading} onClick={start} data-lesson-test-start>
              {loading ? "Loading your answers…" : result ? "Take the test again" : "Start the test"}
            </button>
          </section>
        )}

        {test && (
          <>
            <div style={S.byline}>
              <span>{`Started ${dayOf(test.started)}`}</span>
              <button type="button" style={S.link} onClick={restart} data-lesson-test-restart>Restart this test</button>
            </div>
            {partsOf(test.design).map((p) => {
              const s = score.parts[p.id];
              if (!s.total) return null;
              return (
                <section key={p.id} style={S.card} data-lesson-test-part={p.id}>
                  <div style={S.partHead}>
                    <span style={S.partTitle}>{p.label}</span>
                    <span style={S.partFig} data-lesson-test-figure={p.id}>
                      {`${s.answered} of ${plural(s.total, p.one, p.many)} answered · ${s.right} right · ${needed(s.total)} needed`}
                    </span>
                  </div>
                  {p.id === "words" && (
                    <TestCards key={`${test.started}-vocab`} lessonId={lesson.id} test={test} cards={cards} testCards={testCards} entries={byKind ? inSection(test.cards, false) : test.cards} />
                  )}
                  {p.id === "grammar" && itemKeys.length > 0 && (
                    <TestExerciseItems user={user} keys={itemKeys} since={test.started} onNeedKey={onNeedKey} />
                  )}
                  {p.id === "text" && <div style={S.instr} data-lesson-test-instruction>{sentencesLine}</div>}
                  {p.id === "text" && sentenceKeys.length > 0 && (
                    <TestSentences user={user} keys={sentenceKeys} since={test.started} onNeedKey={onNeedKey} />
                  )}
                  {/* By kind: after the dialogue's lines, the sheet's sentences
                      and then the sentence cards, numbered on from them, with
                      no sheet's instruction among them. */}
                  {p.id === "text" && (byKind || bySentences) && sentenceItemKeys.length > 0 && (
                    <TestExerciseItems user={user} keys={sentenceItemKeys} since={test.started} onNeedKey={onNeedKey} start={(test.sentences || []).length + 1} noteOf={sentenceNote} />
                  )}
                  {p.id === "text" && byKind && inSection(test.cards, true).length > 0 && (
                    <TestCards key={`${test.started}-vocab`} lessonId={lesson.id} test={test} cards={cards} testCards={testCards} entries={inSection(test.cards, true)} deals={false}
                      counter={(n) => (test.sentences || []).length + inSection(test.items, true).length + n} />
                  )}
                </section>
              );
            })}
            {(score.complete || score.failed) && !showEnding && <p style={S.note}>Working out your result…</p>}
          </>
        )}
      </div>
      {showEnding && createPortal(
        <div className={ending.phase === "out" ? "lesson-test-veil-out" : "lesson-test-veil-in"} style={S.veil} data-lesson-test-ending={ending.phase}>
          <div
            ref={cardRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="lesson-test-ending-title"
            aria-describedby="lesson-test-ending-line"
            tabIndex={-1}
            className={ending.phase === "out" ? "lesson-test-card-out" : "lesson-test-card-in"}
            style={S.endCard}
          >
            <div style={S.endBody}>
              <div style={S.endText}>
                <div id="lesson-test-ending-title" style={S.endTitle}>Test over</div>
                <div id="lesson-test-ending-line" data-lesson-test-ending-line>{ending.line}</div>
              </div>
              <button type="button" style={S.endButton} onClick={seeResult} data-lesson-test-see-result>See result</button>
            </div>
            <div className="lesson-test-countdown" style={{ ...S.endBar, animationDuration: `${ENDING_MS}ms` }} />
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

// The words before Start, for a test by kind: each section the lesson has,
// what it asks, and where a French lesson has nothing for a section, that it
// has none (owner, 2026-12-01: a test asks "the sections it has"). `pools` is
// lib/lessonTest.js sectionPools for the lesson, `sheetCount` how many
// exercise sheets it has. A Spanish lesson with all three sections reads as
// it did before French had tests.
const SECTION_COUNT = ["no sections", "one section", "two sections", "three sections"];
export function introByKind(pools, sheetCount = 1) {
  if (!pools) return "";
  const vocab = pools.vocab.length;
  const grammar = pools.rules.reduce((s, g) => s + g.length, 0);
  const sheets = pools.sheetSentences.reduce((s, g) => s + g.length, 0);
  const sentences = pools.lines.length + sheets + pools.sentenceCards.length;
  const from = [
    pools.lines.length && "the dialogue",
    sheets && (sheetCount > 1 ? "the exercise sheets" : "the exercise sheet"),
    pools.sentenceCards.length && "the lesson's sentence cards",
  ].filter(Boolean);
  const list = from.length > 1 ? `${from.slice(0, -1).join(", ")} and ${from[from.length - 1]}` : from[0];
  const out = [`This test has ${SECTION_COUNT[[vocab, grammar, sentences].filter((n) => n > 0).length]}.`];
  if (vocab > PER_PART) out.push(`Vocab asks ${PER_PART} of the lesson's words and short phrases, one card at a time.`);
  else if (vocab > 1) out.push(`Vocab asks all ${vocab} of the lesson's words and short phrases, one card at a time.`);
  else if (vocab === 1) out.push("Vocab asks the lesson's one word card.");
  else out.push("This lesson has no word cards, only sentence cards, so there is no Vocab section.");
  if (grammar) out.push(`Grammar asks up to ${PER_PART} questions from the lesson's grammar exercises, each a blank to fill or one thing to change.`);
  else out.push("This lesson has no grammar exercise with a blank to fill or one thing to change, so there is no Grammar section.");
  if (sentences > PER_PART) out.push(`Sentences asks ${PER_PART} whole sentences to translate, from ${list}.`);
  else if (sentences > 0) out.push(`Sentences asks all ${sentences} of the lesson's whole sentences to translate, from ${list}.`);
  out.push("Nothing is asked twice. You pass with 80% or more right in each section, and the lesson is then Mastered.");
  return out.join(" ");
}

// The flashcards still to ask, one at a time: type the answer, Check (or
// Enter), see the verdict and the answer, Next. Under a miss, "My answer
// should be accepted" as on Cards (owner, 2026-11-26); so an answer is kept
// when Next is pressed, with the verdict as it then stands, as Cards keeps it
// on Continue.
// `entries`: the cards this one asks (a by-kind test asks its Vocab cards and
// its sentence cards in two places); `deals` false: the other place records
// the set dealt; `counter(n)`: the line above the card.
function TestCards({ lessonId, test, cards, testCards, entries = test.cards, deals = true, counter = null }) {
  const byKey = useMemo(() => {
    const m = new Map();
    for (const c of cards || []) for (const d of ["fr", "en"]) m.set(`${c.row_id ?? c.id}:${d}`, c);
    return m;
  }, [cards]);
  const asked = entries || [];
  const left = toAsk(entries).filter((e) => byKey.has(e.k));
  const [shown, setShown] = useState(null); // { k, result, typed, got, accepted } of the card just marked
  const [dispute, setDispute] = useState(null); // null | { state: "asking" | "rejected" | "error", reasoning?, error? }
  const [typed, setTyped] = useState("");
  const [going, setGoing] = useState(false); // answering: the next box takes the cursor
  const [checking, setChecking] = useState(false); // Claude is marking the answer
  const [problem, setProblem] = useState(""); // why it couldn't be marked
  const [why, setWhy] = useState(false); // the marking's reason, shown when asked for
  const here = useRef(null);
  const inputRef = useRef(null);
  const nextRef = useRef(null);

  // The cards still to ask are recorded as a set dealt, once a page.
  const dealtRef = useRef(null);
  useEffect(() => {
    if (!deals || dealtRef.current === test.started) return;
    const all = toAsk(test.cards).filter((e) => byKey.has(e.k));
    if (!all.length) return;
    dealtRef.current = test.started;
    testCards.deal(lessonId, test.started, cards, all.map((e) => e.k));
  });

  const entry = shown ? asked.find((e) => e.k === shown.k) : left[0];
  const card = entry ? byKey.get(entry.k) : null;
  const dir = entry ? entry.k.split(":")[1] : "fr";
  useEffect(() => {
    if (!going) return;
    (shown ? nextRef : inputRef).current?.focus({ preventScroll: true });
  }, [going, shown, entry?.k]);

  // The card on screen, so that a verdict that comes back late marks no other.
  here.current = entry?.k ?? null;
  if (!asked.length) return null;
  if (!card) {
    return <p style={S.note} data-test-cards-done>{`All ${plural(asked.length, "card", "cards")} asked here are answered.`}</p>;
  }
  const p = testCards.promptOf(card, dir);
  const check = async (giveUp = false) => {
    if (checking || (!giveUp && !typed.trim())) return;
    setProblem("");
    let marked = { result: "revealed", got: false };
    if (!giveUp) {
      // At once when the key settles it; otherwise Claude's verdict, awaited.
      marked = testCards.mark(card, dir, typed);
      if (marked instanceof Promise) {
        const asked = entry.k;
        setChecking(true);
        try { marked = await marked; } catch (e) { marked = null; if (here.current === asked) setProblem(e?.message || "Couldn’t mark that just now. Try again."); }
        setChecking(false);
        if (!marked || here.current !== asked) return;
      }
    }
    setShown({ k: entry.k, result: marked.result, note: marked.note || "", rule: marked.rule || null, typed: typed.trim(), got: marked.got, accepted: false });
    setWhy(false);
    setDispute(null);
    setGoing(true);
  };
  const askAccept = async (force = false) => {
    const which = shown;
    setDispute({ state: "asking" });
    try {
      const r = await testCards.dispute(card, dir, which.typed, force);
      if (r.verdict === "accept") { setShown((s) => (s && s.k === which.k ? { ...s, accepted: true } : s)); setDispute(null); }
      else setDispute({ state: "rejected", reasoning: r.reasoning || "Claude didn't accept that answer." });
    } catch (e) {
      setDispute({ state: "error", error: e?.message || "Couldn't send. Try again." });
    }
  };
  const next = () => {
    if (shown) testCards.record(lessonId, card, dir, shown.got || shown.accepted);
    setShown(null); setTyped(""); setDispute(null); setGoing(true);
  };
  const ok = shown && (shown.got || shown.accepted);
  // The card on screen is still to be kept until Next, so it is among `left`.
  const number = asked.length - left.length + 1;
  return (
    <div style={S.cardBox} data-test-card={entry.k} data-test-card-state={shown ? "marked" : "open"}>
      {counter && <span style={S.cardNum} data-test-card-number>{counter(Math.min(number, asked.length))}</span>}
      <div style={S.cardBody}>
      {p.instruction && <div style={S.cardInstr}>{p.instruction}</div>}
      <div style={S.cardFront}>{p.front}</div>
      {!shown ? (
        <>
          <div style={S.cardRow}>
            <input
              ref={inputRef}
              style={S.cardInput}
              value={typed}
              readOnly={checking}
              onChange={(e) => { setTyped(e.target.value); setProblem(""); }}
              onKeyDown={(e) => { if (isSendingEnter(e)) { e.preventDefault(); check(); } }}
              onFocus={() => setGoing(true)}
              placeholder={`Type ${p.lang}…`}
              autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
              data-test-card-input
            />
            <button type="button" style={{ ...S.primary, ...(typed.trim() ? null : S.off) }} disabled={!typed.trim() || checking} onClick={() => check()} data-test-card-check>{checking ? "Checking…" : "Check"}</button>
          </div>
          {checking
            ? <div style={{ marginTop: 10, fontSize: 13, color: T.color.onSurfaceVariant }} role="status">Claude is marking your answer…</div>
            : <button type="button" style={{ ...S.link, marginTop: 10 }} onClick={() => check(true)} data-test-card-dontknow>I don't know</button>}
          {problem && <div style={{ marginTop: 8, fontSize: 13, color: RED }} role="alert" data-test-card-problem>{problem}</div>}
        </>
      ) : (
        <>
          <div style={{ ...S.verdict, color: ok ? GREEN : RED }} data-test-card-verdict={shown.accepted ? "accepted" : shown.result}>
            {shown.accepted && `✓ Accepted — you wrote: ${shown.typed}`}
            {!shown.accepted && shown.result === "correct" && "✓ Right"}
            {!shown.accepted && shown.result === "close" && `✓ Almost — you wrote: ${shown.typed}`}
            {!shown.accepted && shown.result === "wrong" && `✗ Wrong — you wrote: ${shown.typed}`}
            {shown.result === "revealed" && "Not answered"}
          </div>
          <div style={S.cardBack}>{`Answer: ${p.back}`}</div>
          {shown.note && shown.result !== "correct" && (
            <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.5 }}>
              {why ? <span data-test-card-reason><b>Why:</b> {shown.note}</span>
                : <button type="button" style={S.link} onClick={() => setWhy(true)} data-test-card-why>Why?</button>}
            </div>
          )}
          {!ok && shown.result !== "revealed" && (
            <div style={{ marginTop: 8, fontSize: 13 }} data-test-card-dispute={dispute?.state || "none"}>
              {!dispute && <button type="button" style={S.link} onClick={() => askAccept(false)} data-test-card-accept>My answer should be accepted</button>}
              {dispute?.state === "asking" && <span style={{ color: T.color.onSurfaceVariant }}>Reviewing your answer…</span>}
              {dispute?.state === "rejected" && (
                <>
                  <div style={{ color: T.color.onSurfaceVariant, marginBottom: 6, lineHeight: 1.5 }}>{dispute.reasoning}</div>
                  <button type="button" style={S.link} onClick={() => askAccept(true)} data-test-card-force>Accept anyway</button>
                </>
              )}
              {dispute?.state === "error" && (
                <>
                  <span style={{ color: RED, marginRight: 10 }}>{dispute.error}</span>
                  <button type="button" style={S.link} onClick={() => askAccept(false)}>Try again</button>
                </>
              )}
            </div>
          )}
          {shown.accepted && <div style={{ marginTop: 6, fontSize: 13, color: T.color.onSurfaceVariant }}>This answer will be accepted from now on.</div>}
          <button
            ref={nextRef}
            type="button"
            style={{ ...S.primary, marginTop: 12 }}
            onClick={next}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); next(); } }}
            data-test-card-next
          >
            Next
          </button>
        </>
      )}
      </div>
    </div>
  );
}

// The last finished test: passed or not, and each part's figure.
function ResultCard({ result, lessonTitle }) {
  const order = partsOf(result.design).filter((p) => result.parts?.[p.id]);
  const stoppedPart = result.stopped && result.parts?.[result.stopped] ? partsOf(result.design).find((p) => p.id === result.stopped) : null;
  return (
    <section style={{ ...S.card, ...(result.passed ? S.passed : null) }} data-lesson-test-result={result.passed ? "passed" : "not-passed"}>
      <div style={S.partHead}>
        <span style={S.partTitle}>{result.passed ? "Passed" : "Not passed"}</span>
        <span style={S.partFig}>{dayOf(result.at)}</span>
      </div>
      <ul style={S.list}>
        {order.map((p) => {
          const r = result.parts[p.id];
          const ok = r.right >= needed(r.total);
          return (
            <li key={p.id} style={S.li} data-lesson-test-result-part={p.id}>
              {/* A test that stopped early: a section never reached says so,
                  rather than "0 of 20 right". */}
              {result.stopped && result.answered?.[p.id] === 0
                ? `${p.label}: not reached, as the test stopped before it.`
                : `${p.label}: ${r.right} of ${r.total} right${ok ? "" : `, where ${needed(r.total)} were needed`}.`}
            </li>
          );
        })}
      </ul>
      {result.stopped && stoppedPart && (
        <p style={S.para} data-lesson-test-stopped={result.stopped}>
          {`The test stopped after ${result.answered?.[result.stopped] ?? 0} of ${plural(result.parts[result.stopped].total, stoppedPart.one, stoppedPart.many)} in ${stoppedPart.label}, because too many were wrong to reach the ${needed(result.parts[result.stopped].total)} needed.`}
        </p>
      )}
      <p style={{ ...S.para, marginBottom: 0 }}>
        {result.passed && result.keep?.length
          ? `${lessonTitle} is Mastered. Its cards are no longer in your daily cards, except the ${plural(result.keep.length, "card", "cards")} in the sentences you got wrong, which stay until you pass the test again. Switch Daily back on for the lesson on the Lessons page to bring them all back.`
          : result.passed
          ? `${lessonTitle} is Mastered. Its cards are no longer in your daily cards; switch Daily back on for the lesson on the Lessons page to bring them back.`
          : "Take the test again whenever you like. It picks new questions each time."}
      </p>
    </section>
  );
}

const S = {
  // The Test over card (owner, 2026-12-11, from a mockup): the screen greyed
  // out, the card in its middle, a bar under it running down to the result.
  veil: { position: "fixed", inset: 0, zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "rgba(40,40,44,0.45)", boxSizing: "border-box" },
  endCard: { width: "min(600px, 100%)", background: "#fff4f2", borderWidth: 1, borderStyle: "solid", borderColor: "#f0c5bf", borderRadius: 14, overflow: "hidden", outline: "none", fontFamily: T.font.sans, color: T.color.onSurface, boxShadow: T.shadow.modal },
  endBody: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "18px 26px", padding: 34, fontSize: 17, lineHeight: 1.5 },
  endText: { flex: "1 1 260px", minWidth: 0 },
  endTitle: { fontFamily: T.font.serif, fontSize: 24, fontWeight: 600, lineHeight: 1.5, color: T.color.error, marginBottom: 4 },
  endButton: { padding: "12px 22px", border: "none", borderRadius: T.radius.md, background: T.gradient.ink, color: T.color.onPrimary, fontFamily: T.font.sans, fontWeight: 600, fontSize: 15, cursor: "pointer", whiteSpace: "nowrap" },
  endBar: { height: 4, background: T.color.error, transformOrigin: "left" },
  scroll: { flex: 1, minHeight: 0, overflowY: "auto", boxSizing: "border-box" },
  page: { maxWidth: 760, margin: "0 auto", padding: "36px 32px 90px", boxSizing: "border-box", fontFamily: T.font.sans, color: T.color.onSurface },
  back: { display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 14px 6px 12px", marginBottom: 18, background: "transparent", borderWidth: 1, borderStyle: "solid", borderColor: LINE, borderRadius: T.radius.full, cursor: "pointer", fontFamily: T.font.sans, fontSize: 12, color: T.color.onSurface, fontWeight: 600, letterSpacing: "0.01em" },
  h1: { fontFamily: T.font.serif, fontWeight: 600, fontSize: 30, color: T.color.primary, letterSpacing: "-0.02em", margin: "0 0 20px", lineHeight: 1.2 },
  byline: { display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", fontSize: 13, color: T.color.onSurfaceVariant, margin: "-12px 0 20px" },
  card: { padding: "20px 22px 18px", background: T.color.surfaceLowest, borderWidth: 1, borderStyle: "solid", borderColor: LINE, borderRadius: T.radius.xl, marginBottom: 16 },
  passed: { borderColor: "rgba(47,111,94,0.35)" },
  para: { margin: "0 0 12px", fontSize: 14, lineHeight: 1.55, color: T.color.onSurface, maxWidth: 620 },
  note: { margin: "0 0 12px", fontSize: 13, lineHeight: 1.5, color: T.color.onSurfaceVariant },
  partHead: { display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 10 },
  partTitle: { fontFamily: T.font.serif, fontSize: 18, fontWeight: 600, color: T.color.primary },
  partFig: { fontSize: 13, color: T.color.onSurfaceVariant, fontVariantNumeric: "tabular-nums" },
  // The Sentences section's one instruction, under its heading.
  instr: { fontFamily: T.font.serif, fontSize: 15, fontStyle: "normal", color: T.color.primary, lineHeight: 1.5, paddingTop: 2 },
  list: { margin: "0 0 12px", paddingLeft: 18, fontSize: 14, lineHeight: 1.6 },
  li: { margin: 0 },
  primary: { padding: "8px 16px", border: "none", borderRadius: T.radius.md, background: T.gradient.ink, color: T.color.onPrimary, fontFamily: T.font.sans, fontWeight: 600, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" },
  off: { opacity: 0.5, cursor: "default" },
  // No box of its own inside the part's (owner, 2026-11-28: "fix the janky
  // element alignments"): ruled above, as the Grammar and Text rows are, and
  // flush with the part's heading.
  // A Vocab card is laid out as a Grammar row is: the number at the left on the
  // line of the prompt, the prompt in the same serif, then the box and Check
  // (owner, 2026-11-28: "standardize and improve ui for vocab").
  cardBox: { display: "flex", alignItems: "baseline", gap: 12, marginTop: 10, padding: "14px 0 2px", borderTop: `1px solid ${LINE}` },
  cardNum: { width: 22, flexShrink: 0, fontSize: 12, fontWeight: 600, color: "rgba(3,22,50,0.4)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" },
  cardBody: { flex: 1, minWidth: 0 },
  cardInstr: { fontFamily: T.font.serif, fontSize: 15, fontStyle: "normal", color: T.color.primary, lineHeight: 1.5, marginBottom: 2 },
  cardFront: { fontFamily: T.font.serif, whiteSpace: "pre-line", fontSize: 16, lineHeight: 1.6, color: T.color.primary },
  cardRow: { display: "flex", gap: 10, marginTop: 8, alignItems: "stretch" },
  cardInput: { flex: 1, minWidth: 0, padding: "8px 12px", fontSize: 14, fontFamily: T.font.sans, borderWidth: 1, borderStyle: "solid", borderColor: "rgba(3,22,50,0.14)", borderRadius: T.radius.lg, background: T.color.surfaceLowest, color: T.color.onSurface, outline: "none", boxSizing: "border-box" },
  verdict: { fontSize: 14, fontWeight: 600, margin: "8px 0 4px" },
  cardBack: { fontFamily: T.font.serif, whiteSpace: "pre-line", fontStyle: "normal", fontSize: 15, color: T.color.onSurface },
  link: { padding: 0, border: "none", background: "transparent", fontFamily: T.font.sans, fontSize: 12, fontWeight: 600, color: T.color.onSurfaceVariant, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 2 },
};
