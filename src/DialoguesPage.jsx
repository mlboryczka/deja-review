// The Dialogues module (Spanish, test app; French too since 2026-11-25, owner:
// "extend the spanish dialogue and exercises modules to french": the same
// page, with its course's `pack`, src/data/exercises/<course>/dialoguesPack.js,
// as on Exercises). Laura's advice: go over each
// lesson's text several times, and a good way is to read the English and
// translate it back into Spanish (owner, 2026-11-07: "it's a third module.
// each dialogue from each lesson. let's do typing to start.").
//
// Two pages: Dialogues, the lessons' texts, and one lesson's text. It shows
// the sheet's English a sentence at a time. Type
// the Spanish and press Enter: the answer key marks it at once, Claude marks
// anything the key doesn't have (the same marking as Exercises,
// api/_lib/exercises.js), and the next sentence is ready, so the text builds
// up as you go. Any correct Spanish is Right, and the text's own wording always
// shows. A sentence that was Wrong comes back once at the end of the round; an
// Almost counts as right and doesn't.
//
// The app never asks for a text to be done again (owner, 2026-11-07: "the app
// shouldn't ask me to do a dialogue again"): "Go again" is there for whenever
// the student wants it, and each morning every text starts from its first
// sentence. Rounds are worked out from the answers alone
// (src/lib/dialogueRounds.js), which are kept with the exercises'
// (es_exercise_answers) under keys of their own.
//
// As with Exercises, the shell (FlashcardApp) owns which page is showing and
// the Lesson notes panel, and a lesson's page tells the tutor what is on screen
// (onTutorContext), a text being told as an exercise with no number. A missed
// sentence has "Why?" and "My answer should be accepted" under it, as on
// Exercises (owner, 2026-11-07: they replaced "Ask the tutor"); a Wrong answer
// shows the coloured mark, with the correct answer in italics under a miss only.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, Fragment } from "react";
import { supabase } from "./supabase";
import { T } from "./theme";
import { stageIds } from "./data/lessons/es/stages.js";
import { itemKey, parseItemKey, hintText, hintLevels, findItem, countsAsRight } from "./lib/exerciseMarking.js";
import { lineRejected } from "./lib/answerDecisions.js";
import { markAnswer, loadAnswers, loadAccepted } from "./lib/exerciseApi.js";
import { readAnswersCopy, writeAnswersCopy, keptAnswer } from "./lib/answersCopy.js";
import { useAnswerDispute, acceptedLine } from "./useAnswerDispute";
import { VerdictMark, VERDICT_INK, MARKED_STYLE as M } from "./VerdictMark";
import { roundsOf, nextSentence, dialogueStatus, statusLine } from "./lib/dialogueRounds.js";
import { BYOK_REQUIRED, BAD_KEY } from "./lib/anthropicKey";
import { localISODate } from "./lib/studyDay";
import MasteredBadge from "./MasteredBadge";

// ── The answers, kept per user for as long as the page is open ───────────
// Outside React, as on Exercises, so a mark still on its way lands when it
// comes back even if the page was left meanwhile. Every answer is held, not
// only the latest, because a round is worked out from all of them.
// The course on show: the pack the page was last drawn with, as on Exercises
// (one course at a time; what the page holds is kept per course and user).
let P = null;
const isAnswered = (...a) => P.marking.isAnswered(...a);
const markByKey = (...a) => P.marking.markByKey(...a);
const typedText = (...a) => P.marking.typedText(...a);
const keyReason = (...a) => P.marking.keyReason(...a);
const markedNow = (...a) => P.marking.markedNow(...a);
const acceptedNow = (...a) => P.marking.acceptedNow(...a);
const isAccepted = (...a) => P.marking.isAccepted(...a);

// The browser keeps a copy of the answers too (lib/answersCopy.js,
// 2026-12-04), so the next visit shows them at once and not when the server
// has sent them: every answer as the server keeps it, oldest first (`kept`),
// and the accepted answers. The server's replace the copy's when they arrive.
const sameAnswer = (a) => `${a.key}|${a.answeredAt}`;
const stores = new Map();
function storeFor(userId) {
  const sid = `${P.course}:${userId}`;
  if (!stores.has(sid)) {
    const course = P.course, byId = P.DIALOGUES_BY_ID;
    const s = { rows: {}, accepted: {}, problems: {}, loading: true, missing: false, error: null, listeners: new Set(), version: 0, started: false,
      kept: [], keptHere: [], acceptedHere: {}, fromCopy: false };
    s.emit = () => { s.version++; s.listeners.forEach((l) => l()); };
    s.keepCopy = () => { if (!s.missing) writeAnswersCopy("dialogues", course, userId, { answers: s.kept, accepted: s.accepted }); };
    // An answer given on this page carries a ticket: its mark replaces it.
    s.record = (row) => {
      const id = parseItemKey(row.key)?.lesson;
      if (!id) return;
      let list = s.rows[id] || [];
      // One the server has saved. If the server's answers arrived after it
      // was saved and before its mark came back, it is among them already:
      // that one goes, so the answer isn't counted twice.
      const saved = row.unsaved === false && !s.missing;
      if (saved) list = list.filter((r) => r.ticket || sameAnswer(r) !== sameAnswer(row));
      const at = row.ticket ? list.findIndex((r) => r.ticket === row.ticket) : -1;
      s.rows = { ...s.rows, [id]: at >= 0 ? list.map((r, i) => (i === at ? row : r)) : [...list, row] };
      // And it goes into the browser's copy.
      if (saved && !s.kept.some((a) => sameAnswer(a) === sameAnswer(row))) {
        const a = keptAnswer(row);
        s.kept = [...s.kept, a];
        s.keptHere = [...s.keptHere, a];
        s.keepCopy();
      }
      s.emit();
    };
    // What the page shows of the answers as the server keeps them, oldest
    // first: from the browser's copy when the page opens, then from the
    // server. One kept under an earlier rule shows the verdict the key gives
    // it now (markedNow), and one accepted since as Right. An answer given on
    // this page (it carries a ticket) stays, after them, unless it is among
    // them already; an answer accepted on this page stays accepted.
    s.show = (answers, accepted) => {
      const all = { ...accepted };
      for (const [k, lines] of Object.entries(s.acceptedHere)) all[k] = new Set([...(all[k] || []), ...lines]);
      s.accepted = all;
      const sent = new Set(answers.map(sameAnswer));
      const rows = {};
      for (const a of answers) {
        const k = parseItemKey(a.key);
        if (k) (rows[k.lesson] ||= []).push({ ...acceptedNow(markedNow(findItem(byId, a.key)?.item, a, s.accepted), s.accepted), index: k.index, keptVerdict: a.verdict });
      }
      for (const [id, list] of Object.entries(s.rows)) {
        for (const r of list) {
          if (r.ticket && !(r.unsaved === false && sent.has(sameAnswer(r)))) (rows[id] ||= []).push(r);
        }
      }
      s.rows = rows;
      s.kept = [...answers, ...s.keptHere.filter((a) => !sent.has(sameAnswer(a)))];
    };
    // An answer accepted with "My answer should be accepted": right now, so it
    // isn't asked again, and the key takes it from now on (as on Exercises).
    // `how` as on Exercises: not "kept" means Right here only, not remembered.
    s.accept = (key, line, how = "kept") => {
      if (how !== "kept") {
        const id = parseItemKey(key)?.lesson;
        if (id) s.rows = { ...s.rows, [id]: (s.rows[id] || []).map((r) => (r.key === key ? { ...r, keptVerdict: r.keptVerdict ?? r.verdict, verdict: "right", accepted: how } : r)) };
        s.emit();
        return;
      }
      s.accepted = { ...s.accepted, [key]: new Set([...(s.accepted[key] || []), line]) };
      s.acceptedHere[key] = new Set([...(s.acceptedHere[key] || []), line]);
      s.keepCopy();
      const id = parseItemKey(key)?.lesson;
      if (id) s.rows = { ...s.rows, [id]: (s.rows[id] || []).map((r) => (r.key === key ? { ...acceptedNow(r, s.accepted), keptVerdict: r.keptVerdict ?? r.verdict } : r)) };
      s.emit();
    };
    s.forget = (key, ticket) => {
      const id = parseItemKey(key)?.lesson;
      s.rows = { ...s.rows, [id]: (s.rows[id] || []).filter((r) => r.ticket !== ticket) };
      s.emit();
    };
    s.setProblem = (key, problem) => {
      s.problems = { ...s.problems, [key]: problem };
      s.emit();
    };
    // The browser's copy, on the page from its first drawing.
    const copy = readAnswersCopy("dialogues", course, userId);
    if (copy) {
      s.show(copy.answers, copy.accepted);
      s.fromCopy = true;
      s.loading = false;
    }
    stores.set(sid, s);
  }
  return stores.get(sid);
}
function useRows(userId) {
  const s = storeFor(userId);
  useSyncExternalStore(
    useCallback((l) => { s.listeners.add(l); return () => s.listeners.delete(l); }, [s]),
    () => s.version
  );
  useEffect(() => {
    if (s.started || !userId) return;
    s.started = true;
    const course = P.course;
    Promise.all([loadAnswers({ supabase, userId, dialogues: true, course }), loadAccepted({ supabase, userId, course }).catch(() => ({}))]).then(([{ answers, missing, error }, accepted]) => {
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
// Signing out drops what this page holds in memory. Here rather than in
// App.jsx's sign-out, which would load this page, and every text with it, for
// everyone.
supabase.auth.onAuthStateChange((event) => {
  if (event !== "SIGNED_OUT") return;
  stores.clear();
  drafts.clear();
  hintsKept.clear();
});

// What has been typed and not yet checked, so leaving the page loses nothing.
const drafts = new Map();
// How far the hint went for each typed answer, kept beside the draft until the
// answer is marked, so a failed marking or leaving the lesson keeps it.
const hintsKept = new Map();
const NO_ROWS = [];

// ── What the tutor is told ───────────────────────────────────────────────
// The text as an exercise with no number (lib/deckContext.js, exerciseContext):
// every sentence, numbered as on the page, with its Spanish and how it was last
// answered this round. The tutor doesn't give a sentence's Spanish away before
// then (api/chat.js, "An exercise").
const missReason = (item, a) => (a.verdict === "right" ? "" : a.note || keyReason(item, a.typed));

function tutorDialogue(dialogue, tries, focus) {
  let last = 0, lastAt = 0;
  const items = dialogue.items.map((item, i) => {
    const marked = (tries.get(i) || []).filter((r) => !r.pending);
    const a = marked[marked.length - 1] || null;
    const when = a ? Date.parse(a.answeredAt) || 1 : 0;
    if (when && when >= lastAt) { lastAt = when; last = i + 1; }
    return {
      number: i + 1,
      prompt: item.who ? `${item.who}: ${item.prompt}` : item.prompt,
      answer: item.answer,
      answered: !!a,
      ...(a ? { typed: a.typed, verdict: a.verdict, correct: a.verdict === "right" ? "" : item.answer, why: missReason(item, a) } : null),
    };
  });
  return {
    key: `dialogue:${dialogue.lesson}${focus ? `/${focus}` : ""}`,
    lesson: dialogue.title,
    number: 0,
    title: "The lesson's dialogue",
    instruction: dialogue.exercises[0].instruction,
    english: dialogue.exercises[0].english,
    items,
    ...(focus ? { focus } : null),
    ...(last ? { last } : null),
  };
}

// ── The page ─────────────────────────────────────────────────────────────
// `mastered`: the lessons whose test was passed (lib/lessonTest.js), shown
// with a Mastered badge on the list and on the lesson's own page.
export default function DialoguesPage({ pack, user, view, setView, onNeedKey, onTutorContext, openChat, notes = null, mastered = null }) {
  P = pack;
  const store = useRows(user?.id);
  const dialogue = view?.lesson ? P.DIALOGUE_OF[view.lesson] || null : null;
  const scrollRef = useRef(null);
  useEffect(() => { scrollRef.current?.scrollTo?.(0, 0); }, [view?.lesson]);
  // On the list of lessons no text is on screen.
  useEffect(() => { if (!dialogue) onTutorContext?.(null); }, [dialogue, onTutorContext]);

  return (
    <div style={S.scroll} ref={scrollRef} data-dialogues-page={dialogue ? "lesson" : "list"}>
      <div style={S.page}>
        {store.missing && (
          <p style={S.notice} data-dialogues-missing>
            Your answers are marked but not kept yet: the database needs one update. Run {P.migration} in Supabase, then reload.
          </p>
        )}
        {store.error && <p style={S.notice}>{store.error}</p>}
        {dialogue ? (
          <OneDialogue
            key={dialogue.id}
            user={user}
            dialogue={dialogue}
            store={store}
            scrollRef={scrollRef}
            mastered={!!mastered?.has(P.lessonOf(dialogue.lesson))}
            onBack={() => setView({ lesson: null })}
            onNeedKey={onNeedKey}
            onTutorContext={onTutorContext}
            openChat={openChat}
            notes={notes}
          />
        ) : (
          <DialogueList store={store} mastered={mastered} onPick={(lesson) => setView({ lesson })} />
        )}
      </div>
    </div>
  );
}

// ── A lesson test's dialogue sentences (lib/lessonTest.js) ───────────────
// The answers, as this page keeps them, for the test page to sample from and
// to mark with.
export const useDialogueRows = useRows;
// As on Exercises: the lesson test (Spanish only) names the course first.
export const setDialoguesPack = (pack) => { P = pack; };

const atMs = (iso) => Date.parse(iso) || 0;

// The first answer to a sentence given at or after `since` (the test's start).
export function testSentenceAnswer(store, key, since) {
  const id = parseItemKey(key)?.lesson;
  for (const r of store.rows[id] || NO_ROWS) {
    if (r.key !== key) continue;
    if (r.pending || atMs(r.answeredAt) >= atMs(since)) return r;
  }
  return null;
}

// A sentence's latest answer, for the test to know what was answered lately.
export function latestSentenceAnswer(store, key) {
  const id = parseItemKey(key)?.lesson;
  let last = null;
  for (const r of store.rows[id] || NO_ROWS) if (r.key === key) last = r;
  return last;
}

// The sampled sentences in the text's order, one at a time as on a lesson's
// page: those answered, marked, then the next to type, with no Hint.
// The page opening doesn't move the cursor to the first box (it scrolled the
// test page down to it); once a sentence here is being answered, the next box
// takes it, as on a lesson's page.
// Numbered 1, 2, 3… in the test, not by the sentence's place in the dialogue,
// and with no box of its own inside the part's (owner, 2026-11-28: the
// numbers "should obviously be sequential for the test", and "fix the janky
// element alignments").
export function TestSentences({ user, keys, since, onNeedKey, start = 1 }) {
  const store = useRows(user?.id);
  const [going, setGoing] = useState(false);
  if (store.loading) return <p style={S.intro}>Loading your answers…</p>;
  const rows = [];
  let open = false, number = start - 1;
  for (const key of keys) {
    const found = findItem(P.DIALOGUES_BY_ID, key);
    if (!found) continue;
    number++;
    const answer = testSentenceAnswer(store, key, since);
    if (!answer && open) continue;
    if (!answer) open = true;
    rows.push(
      <SentenceRow
        key={key}
        item={found.item}
        number={number}
        itemKeyValue={key}
        who={found.lesson.items?.[found.index]?.who}
        answer={answer}
        user={user}
        store={store}
        onNeedKey={onNeedKey}
        noHint
        inTest
        focusOnMount={going}
      />
    );
  }
  return (
    <div data-test-dialogue onFocus={() => setGoing(true)}>
      {/* The dialogue's lines have no instruction on a sheet, so the test
          gives them one, as the sheet's sentences after them have (owner,
          2026-12-08: the sheet's instruction showed under sentence 1). */}
      <div style={S.testInstr} data-test-dialogue-instruction>{`Translate these lines of the dialogue into ${P.language}.`}</div>
      <ol style={S.testItems}>{rows}</ol>
    </div>
  );
}

// ── The list ─────────────────────────────────────────────────────────────
// Under the course's four stages, as on Exercises and on the Lessons page.
function DialogueList({ store, mastered, onPick }) {
  const today = localISODate();
  const status = useMemo(() => Object.fromEntries(P.DIALOGUES.map((d) => [
    d.lesson,
    dialogueStatus(d.items.length, store.rows[d.id] || NO_ROWS, today),
  ])), [store.rows, today]);
  const [closedStages, setClosedStages] = useState(() => new Set());
  const toggleStage = (title) => setClosedStages((prev) => {
    const next = new Set(prev);
    if (next.has(title)) next.delete(title); else next.add(title);
    return next;
  });
  const row = (d) => {
    const st = status[d.lesson];
    const count = d.items.length;
    return (
      <button key={d.id} type="button" style={S.row} onClick={() => onPick(d.lesson)} data-dialogue-lesson={d.lesson}>
        <span style={S.rowMain}>
          <span style={S.rowTitle}>
            {d.title}
            {mastered?.has(P.lessonOf(d.lesson)) && <MasteredBadge small style={{ marginLeft: 8 }} />}
          </span>
          <span style={S.rowCount}>{store.loading ? `${count} sentences` : statusLine(count, st, today)}</span>
        </span>
        {st.done > 0 && (
          <span style={S.bar} aria-hidden="true">
            <span style={{ ...S.barFill, width: `${Math.round((100 * st.done) / count)}%` }} />
          </span>
        )}
      </button>
    );
  };
  return (
    <>
      {/* No intro line under the heading (owner, 2026-11-26). */}
      <h1 style={S.h1}>Dialogues</h1>
      {P.DIALOGUE_GROUPS.map((stage) => {
        const closed = closedStages.has(stage.title);
        return (
          <Fragment key={stage.title}>
            <button type="button" style={S.stage} onClick={() => toggleStage(stage.title)} aria-expanded={!closed} data-dialogue-stage={stage.title}>
              {stage.title}
              <span style={closed ? S.stageChevron : { ...S.stageChevron, ...S.stageChevronOpen }} aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
              </span>
            </button>
            {!closed && stageIds(stage).map((id) => row(P.DIALOGUE_OF[id]))}
          </Fragment>
        );
      })}
    </>
  );
}

// ── One lesson's text ────────────────────────────────────────────────────
function OneDialogue({ user, dialogue, store, scrollRef, mastered = false, onBack, onNeedKey, onTutorContext, openChat, notes }) {
  const rows = store.rows[dialogue.id] || NO_ROWS;
  const count = dialogue.items.length;
  const today = localISODate();
  const { finished, tries } = useMemo(() => roundsOf(count, rows, today), [count, rows, today]);
  const last = finished[finished.length - 1] || null;
  // A round finished today stays on screen, with how it went, until "Go again"
  // (which notes how many rounds there were when it was pressed) or tomorrow.
  const [againAfter, setAgainAfter] = useState(-1);
  const showLast = !tries.size && !!last && againAfter !== finished.length && localISODate(new Date(last.at)) === today;
  const shown = showLast ? last.tries : tries;
  const next = showLast || store.loading ? null : nextSentence(count, tries);
  const [reading, setReading] = useState(false);

  // What "this one" means to the tutor: the sentence being answered.
  const focus = next ? next.index + 1 : 0;
  const tutorCtx = useMemo(() => tutorDialogue(dialogue, shown, focus), [dialogue, shown, focus]);
  const tellRef = useRef(onTutorContext);
  tellRef.current = onTutorContext;
  const sentRef = useRef("");
  const tellTutor = useCallback((ctx) => {
    const sig = JSON.stringify(ctx);
    if (sig === sentRef.current) return;
    sentRef.current = sig;
    tellRef.current?.(ctx);
  }, []);
  useEffect(() => { tellTutor(tutorCtx); }, [tutorCtx, tellTutor]);
  // Leaving the lesson leaves no text on screen. What was sent is forgotten
  // too, so the lesson opened again sends its text afresh.
  useEffect(() => () => { sentRef.current = ""; tellRef.current?.(null); }, []);
  const doneRef = useRef(null);
  const finishedHere = useRef(finished.length);
  useEffect(() => {
    if (finished.length > finishedHere.current && showLast) doneRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    finishedHere.current = finished.length;
  }, [finished.length, showLast]);

  const goAgain = () => {
    setAgainAfter(finished.length);
    scrollRef.current?.scrollTo?.(0, 0);
  };

  // The sentences that were Wrong the first time, once the first time through
  // is over. They come back under the text, in its order. An Almost doesn’t.
  const firstTimeOver = dialogue.items.every((_, i) => shown.has(i));
  const missed = firstTimeOver
    ? dialogue.items.map((_, i) => i).filter((i) => {
        const first = shown.get(i)[0];
        return !first.pending && !countsAsRight(first.verdict);
      })
    : [];
  const missedShown = missed.filter((i) => shown.get(i).length > 1 || (next?.again && next.index === i));

  const sentence = (index) => ({
    item: dialogue.items[index],
    number: index + 1,
    itemKeyValue: itemKey(dialogue.id, 1, index),
  });

  return (
    <>
      <button type="button" style={S.back} onClick={onBack} data-dialogues-back>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        All dialogues
      </button>
      <h1 style={S.h1}>
        {dialogue.title}
        {mastered && <MasteredBadge style={{ marginLeft: 10, position: "relative", top: -3 }} />}
      </h1>
      <div style={S.byline}>
        <span data-dialogue-count>
          {`${count} sentences${tries.size ? ` · ${tries.size} done` : ""}`}
        </span>
        <button type="button" style={reading ? { ...S.textBtn, ...S.textBtnOn } : S.textBtn} onClick={() => setReading((v) => !v)} aria-expanded={reading} title={`The ${P.language} and the English, side by side`} data-dialogue-read-btn>
          Read it
        </button>
        {notes && (
          <button
            type="button"
            ref={notes.toggleRef}
            style={notes.open ? { ...S.textBtn, ...S.textBtnOn } : S.textBtn}
            onClick={notes.onToggle}
            aria-expanded={notes.open}
            title="The lesson's rules, beside the dialogue"
            data-dialogues-notes-toggle
          >
            Lesson notes
          </button>
        )}
      </div>
      {reading && <ReadIt dialogue={dialogue} />}
      {!store.loading && (
        <section style={S.ex} data-dialogue={dialogue.lesson}>
          {dialogue.heading && <div style={S.exTitle}>{dialogue.heading}</div>}
          <ol style={S.items}>
            {dialogue.lines.map((line, li) => {
              const seen = line.sentences.filter((s) => shown.has(s.index) || (next && !next.again && next.index === s.index));
              if (!seen.length) return null;
              return (
                <Fragment key={li}>
                  {line.who && <li style={S.who} aria-hidden="true">{line.who}</li>}
                  {seen.map((s) => (
                    <SentenceRow
                      key={s.index}
                      {...sentence(s.index)}
                      kind={line.kind}
                      answer={shown.get(s.index)?.[0] || null}
                      user={user}
                      store={store}
                      onNeedKey={onNeedKey}
                    />
                  ))}
                </Fragment>
              );
            })}
          </ol>
        </section>
      )}
      {missedShown.length > 0 && (
        <section style={S.ex} data-dialogue-missed>
          <div style={S.exTitle}>The sentences you missed, once more</div>
          <ol style={S.items}>
            {missedShown.map((i) => (
              <SentenceRow
                key={i}
                {...sentence(i)}
                who={dialogue.items[i].who}
                answer={shown.get(i)[1] || null}
                user={user}
                store={store}
                onNeedKey={onNeedKey}
              />
            ))}
          </ol>
        </section>
      )}
      {showLast && (
        <div ref={doneRef} style={S.done} data-dialogue-done>
          <div style={S.doneLine}>
            {`You went through all ${last.total} sentences, and ${last.total - last.missed} ${last.total - last.missed === 1 ? "was" : "were"} right the first time.`}
          </div>
          <button type="button" style={S.again} onClick={goAgain} data-dialogue-again>Go again</button>
        </div>
      )}
    </>
  );
}

// The Spanish and the English side by side, line for line. Two columns where
// there's room, one under the other where a side panel or a phone leaves none.
function ReadIt({ dialogue }) {
  return (
    <div style={S.read} data-dialogue-read>
      {dialogue[P.headingKey] && (
        <div style={S.readRow}>
          <div style={S.readTitle} lang={P.lang}>{dialogue[P.headingKey]}</div>
          <div style={S.readTitle}>{dialogue.heading}</div>
        </div>
      )}
      {dialogue.lines.map((line, i) => {
        const style = line.kind === "scene" ? S.readScene : line.kind === "question" ? S.readQuestion : S.readLine;
        const side = (who, key) => (
          <div style={style} {...(key === P.side ? { lang: P.lang } : null)}>
            {who && <b style={S.readWho}>{who}</b>}{who && " "}
            {line.sentences.map((s) => s[key]).join(" ")}
          </div>
        );
        return (
          <div key={i} style={S.readRow}>
            {side(line[P.whoKey], P.side)}
            {side(line.who, "en")}
          </div>
        );
      })}
    </div>
  );
}

let ticketSeq = 0;

// `inTest`: in a lesson test, the number shares the baseline of the row's
// first line, and rows are ruled above, as the test's Grammar rows are.
function SentenceRow({ item, number, itemKeyValue: key, kind, who, answer, user, store, onNeedKey, noHint = false, inTest = false, focusOnMount = true }) {
  const state = !answer ? "open" : answer.pending ? "checking" : "done";
  const promptStyle = kind === "scene" ? { ...S.prompt, fontStyle: "italic" } : kind === "question" ? { ...S.prompt, fontWeight: 600 } : S.prompt;
  return (
    <li style={inTest ? S.testItem : S.item} data-dialogue-item={key} data-dialogue-state={state}>
      <span style={inTest ? S.testItemNum : S.itemNum} data-dialogue-number>{number}</span>
      <div style={S.itemBody}>
        {who && <div style={S.whoInline}>{who}</div>}
        <div style={promptStyle}>{item.prompt}</div>
        {answer ? (
          <Marked item={item} answer={answer} user={user} store={store} />
        ) : (
          <SentenceBox key={key} item={item} itemKeyValue={key} user={user} store={store} onNeedKey={onNeedKey} noHint={noHint} focusOnMount={focusOnMount} />
        )}
      </div>
    </li>
  );
}

// `noHint`: no Hint button, in a lesson test (lib/lessonTest.js). `focusOnMount`
// false: the box doesn't take the cursor or scroll to itself when it appears.
function SentenceBox({ item, itemKeyValue: key, user, store, onNeedKey, noHint = false, focusOnMount = true }) {
  const draftKey = `${user?.id}|${key}`;
  const [typed, setTypedState] = useState(() => drafts.get(draftKey) ?? "");
  const setTyped = (v) => { drafts.set(draftKey, v); setTypedState(v); };
  const [hint, setHintState] = useState(() => hintsKept.get(draftKey) ?? 0);
  const setHint = (h) => setHintState((cur) => {
    const next = typeof h === "function" ? h(cur) : h;
    if (next) hintsKept.set(draftKey, next); else hintsKept.delete(draftKey);
    return next;
  });
  const levels = hintLevels(item);
  const problem = store.problems[key] || null;
  const boxRef = useRef(null);

  // The next sentence takes the cursor, unless it's in another box (the
  // tutor's), and comes into view: a frame later, since opening a lesson first
  // scrolls the page to its top, and a round carried on is further down.
  useEffect(() => {
    if (!focusOnMount) return undefined;
    const active = document.activeElement;
    const elsewhere = /^(INPUT|TEXTAREA)$/.test(active?.tagName || "") && !active.closest("[data-dialogues-page]");
    if (!elsewhere) boxRef.current?.focus({ preventScroll: true });
    const frame = requestAnimationFrame(() => {
      boxRef.current?.closest("li")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // A long sentence wraps, and the box grows with it.
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [typed]);

  const moreHint = () => {
    setHint((h) => Math.min(h + 1, levels));
    boxRef.current?.focus({ preventScroll: true });
  };

  const check = async () => {
    if (!isAnswered(item, typed)) return;
    const index = parseItemKey(key).index;
    const ticket = ++ticketSeq;
    const now = new Date().toISOString();
    const line = typedText(item, typed);
    // One the owner marked wrong for every student is wrong unless the key
    // itself takes it, as the server will say.
    const keyed = markByKey(item, typed);
    const byKey = isAccepted(store.accepted, key, line) ? { verdict: "right" }
      : keyed && keyed.verdict !== "right" && lineRejected(store.accepted, key, line) ? { ...keyed, verdict: "wrong" } : keyed;
    const keyRow = byKey && { key, index, typed: line, verdict: byKey.verdict, markedBy: "key", note: "", correct: byKey.correct || "", answeredAt: now, ticket };
    if (store.problems[key]) store.setProblem(key, null);
    // The key's verdict is shown at once; Claude's is waited for, while the
    // next sentence is ready to type.
    store.record(keyRow || { key, index, typed: line, pending: true, answeredAt: now, ticket });
    const hintSent = hint;
    drafts.delete(draftKey);
    hintsKept.delete(draftKey);
    try {
      const { answer: a, saved, missing } = await markAnswer({ key, typed: line, hints: hintSent, course: P.course }, { supabase, user });
      if (missing) store.missing = true;
      store.record({ ...a, index, answeredAt: a.answeredAt || now, ticket, unsaved: !saved && !missing });
    } catch (e) {
      if (keyRow) {
        store.record({ ...keyRow, unsaved: true, unsavedWhy: e?.message || "" });
      } else {
        // Nothing was marked: the answer goes back in the box to try again,
        // and that sentence is the one to answer again.
        drafts.set(draftKey, line);
        if (hintSent) hintsKept.set(draftKey, hintSent);
        store.setProblem(key, { message: e?.message || "Couldn’t mark that. Try again.", code: e?.code || "" });
        store.forget(key, ticket);
      }
    }
  };

  const onKeyDown = (e) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent?.isComposing) return;
    e.preventDefault();
    check();
  };

  const ready = isAnswered(item, typed);
  return (
    <>
      <div style={S.ansRow}>
        <textarea
          ref={boxRef}
          style={S.textarea}
          rows={1}
          value={typed}
          placeholder={`In ${P.language}`}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={onKeyDown}
          lang={P.lang}
          autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
          aria-label={`Your answer, in ${P.language}`}
          data-dialogue-box
        />
        <button
          type="button"
          style={{ ...S.btn, minHeight: 41, ...(ready ? null : S.btnOff) }}
          disabled={!ready}
          onClick={check}
          data-dialogue-check
        >
          Check
        </button>
      </div>
      {/* Hint under the answer, at its left edge, as on Exercises. */}
      {!noHint && <div style={S.hintRow}>
        {hint < levels && (
          <button
            type="button"
            style={S.hintBtn}
            onMouseDown={(e) => e.preventDefault()}
            onClick={moreHint}
            title="Shows the first letter of each word of the answer, then one more letter each time"
            data-dialogue-hint-btn
          >
            {hint ? "Show more" : "Hint"}
          </button>
        )}
        {hint > 0 && (
          <span style={S.hintLine} data-dialogue-hint>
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
  );
}


// What was typed, marked and in its verdict's colour, then under a miss the
// text's own Spanish in italics, then Why? and My answer should be accepted
// (owner, 2026-11-07, from a mockup: VerdictMark.jsx). A right answer has
// nothing under it, however it was worded.
function Marked({ item, answer, user, store }) {
  const [why, setWhy] = useState(false);
  const dispute = useAnswerDispute({ user, answer, course: P.course, onAccepted: (line, how) => store.accept(answer.key, line, how) });
  if (answer.pending) {
    return (
      <>
        <div style={S.mine} lang={P.lang}>{answer.typed}</div>
        <div style={S.checking} data-dialogue-checking>Claude is checking this answer…</div>
      </>
    );
  }
  const v = answer.verdict;
  const reason = missReason(item, answer);
  const showWhy = v !== "right" && !!reason && !why;
  const showDispute = v !== "right" && (!dispute.state || dispute.state.step === "error");
  const reviewing = dispute.state?.step === "reviewing";
  return (
    <>
      <div style={{ ...M.answer, color: VERDICT_INK[v] }} lang={P.lang} data-dialogue-typed data-dialogue-verdict={v}><VerdictMark verdict={v} /><span>{answer.typed}</span></div>
      {v !== "right" && <div style={M.correct} lang={P.lang} data-dialogue-correct>{item.answer}</div>}
      {(showWhy || showDispute || reviewing) && (
        <div style={M.links}>
          {showWhy && <button type="button" style={S.link} onClick={() => setWhy(true)} data-dialogue-why>Why?</button>}
          {showDispute && <button type="button" style={S.link} onClick={() => dispute.send()} data-dialogue-dispute>My answer should be accepted</button>}
          {reviewing && <span style={M.reviewing}>Reviewing your answer…</span>}
        </div>
      )}
      {why && reason && (
        <div style={M.says} data-dialogue-reason><b>Why:</b> {reason}</div>
      )}
      {dispute.state?.step === "declined" && (
        <div style={M.says} data-dialogue-dispute-reason>
          {dispute.state.reasoning}{" "}
          {!dispute.state.decided && <button type="button" style={S.link} onClick={() => dispute.send(true)} data-dialogue-accept-anyway>Accept anyway</button>}
        </div>
      )}
      {(dispute.state?.step === "accepted" || answer.accepted) && (
        <div style={M.quiet} data-dialogue-accepted>{acceptedLine(dispute.state, answer)}</div>
      )}
      {dispute.state?.step === "error" && <div style={M.error} role="alert">{dispute.state.message}</div>}
      {answer.unsaved && <div style={M.quiet}>This answer was marked but not saved, so it won’t be here next time.{answer.unsavedWhy ? ` ${answer.unsavedWhy}` : ""}</div>}
    </>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────
// The Exercises page's look (src/ExercisesPage.jsx): the same page width,
// headings, verdict colours and buttons.
const LINE = "rgba(3,22,50,0.07)";

// A small underlined button that reads as a link: "Hint", "Why?".
const LINK = { padding: 0, border: "none", background: "transparent", fontFamily: T.font.sans, fontSize: 11.5, fontWeight: 600, color: T.color.onSurfaceVariant, cursor: "pointer", textDecoration: "underline", textDecorationColor: "rgba(3,22,50,0.25)", textUnderlineOffset: 2 };

const S = {
  scroll: { flex: 1, minHeight: 0, overflowY: "auto", boxSizing: "border-box" },
  page: { maxWidth: 760, marginTop: 0, marginRight: "auto", marginBottom: 0, marginLeft: "auto", paddingTop: 36, paddingRight: 32, paddingBottom: 90, paddingLeft: 32, boxSizing: "border-box", fontFamily: T.font.sans, color: T.color.onSurface },
  h1: { fontFamily: T.font.serif, fontWeight: 600, fontSize: 30, color: T.color.primary, letterSpacing: "-0.02em", margin: "0 0 20px", lineHeight: 1.2, paddingRight: 56 },
  intro: { margin: "-6px 0 22px", fontSize: 14, lineHeight: 1.55, color: T.color.onSurfaceVariant, maxWidth: 600 },
  notice: { margin: "0 0 18px", padding: "14px 18px", background: T.color.surfaceLowest, border: `1px solid ${LINE}`, borderRadius: T.radius.xl, fontSize: 13.5, lineHeight: 1.55, color: T.color.primary },

  // A stage's heading, the same as on Exercises and the Lessons page.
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

  read: { padding: "16px 20px", marginBottom: 20, background: T.color.surfaceLow, borderRadius: T.radius.xl, fontFamily: T.font.serif, fontSize: 15, lineHeight: 1.6, color: T.color.primary },
  readRow: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", columnGap: 24, rowGap: 2, marginBottom: 10 },
  readTitle: { fontWeight: 700, fontSize: 15.5 },
  readScene: { fontStyle: "italic", color: T.color.onSurfaceVariant, whiteSpace: "pre-wrap" },
  readQuestion: { fontWeight: 700, whiteSpace: "pre-wrap" },
  readLine: { whiteSpace: "pre-wrap" },
  readWho: { fontFamily: T.font.sans, fontSize: 12.5, color: T.color.secondary },

  ex: { padding: "20px 22px 18px", background: T.color.surfaceLowest, borderWidth: 1, borderStyle: "solid", borderColor: LINE, borderRadius: T.radius.xl, marginBottom: 16 },
  exTitle: { fontFamily: T.font.serif, fontSize: 16, fontWeight: 600, color: T.color.primary, marginBottom: 8 },
  items: { listStyle: "none", margin: 0, padding: 0 },
  who: { margin: "14px 0 0", fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: T.color.secondary },
  whoInline: { fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: T.color.secondary, marginBottom: 2 },
  item: { display: "flex", gap: 12, padding: "10px 0", borderBottom: `1px solid ${LINE}` },
  itemNum: { width: 22, flexShrink: 0, paddingTop: 3, fontSize: 12, fontWeight: 700, color: "rgba(3,22,50,0.4)", fontVariantNumeric: "tabular-nums" },
  itemBody: { flex: 1, minWidth: 0 },
  testInstr: { fontFamily: T.font.serif, fontSize: 14.5, fontStyle: "italic", color: T.color.primary, lineHeight: 1.5, paddingTop: 4 },
  testItems: { listStyle: "none", margin: "10px 0 0", padding: 0 },
  testItem: { display: "flex", alignItems: "baseline", gap: 12, padding: "12px 0", borderTop: `1px solid ${LINE}` },
  testItemNum: { width: 22, flexShrink: 0, fontSize: 12, fontWeight: 700, color: "rgba(3,22,50,0.4)", fontVariantNumeric: "tabular-nums" },
  prompt: { fontFamily: T.font.serif, fontSize: 15.5, lineHeight: 1.6, color: T.color.primary },
  // Where a phone or a side panel leaves too little room, Check goes under the
  // box, so a sentence still has room to be typed.
  ansRow: { display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 10, marginTop: 8, alignItems: "flex-end" },
  textarea: { flex: "1 1 220px", minWidth: 0, resize: "none", overflow: "hidden", padding: "9px 12px", borderWidth: 1, borderStyle: "solid", borderColor: "rgba(3,22,50,0.14)", borderRadius: T.radius.lg, background: T.color.surfaceLowest, fontFamily: T.font.sans, fontSize: 14, lineHeight: 1.5, color: T.color.onSurface, outline: "none", boxSizing: "border-box" },
  btn: { padding: "9px 16px", border: "none", borderRadius: T.radius.md, background: T.gradient.ink, color: T.color.onPrimary, fontFamily: T.font.sans, fontWeight: 700, fontSize: 12.5, cursor: "pointer", whiteSpace: "nowrap", opacity: 1 },
  btnOff: { opacity: 0.35, cursor: "default" },
  hintRow: { display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 12, rowGap: 2, marginTop: 5 },
  hintBtn: { ...LINK, whiteSpace: "nowrap" },
  hintLine: { fontSize: 13.5, lineHeight: 1.6, color: T.color.primary },
  // Monospaced and spaced out, so every hidden letter is its own _ to count.
  hintText: { fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace", fontSize: 13.5, letterSpacing: "0.12em", whiteSpace: "pre-wrap" },
  inlineError: { marginTop: 8, fontSize: 12.5, color: T.color.error, lineHeight: 1.5 },
  errorAction: { marginLeft: 8, padding: "4px 10px", borderWidth: 1, borderStyle: "solid", borderColor: "rgba(3,22,50,0.2)", borderRadius: T.radius.md, background: T.color.surfaceLowest, color: T.color.primary, fontFamily: T.font.sans, fontSize: 11.5, fontWeight: 700, cursor: "pointer" },

  mine: { marginTop: 4, paddingLeft: 12, borderLeft: `3px solid ${T.color.surfaceHigh}`, fontFamily: T.font.serif, fontSize: 15, lineHeight: 1.6, color: T.color.onSurface, whiteSpace: "pre-wrap" },
  checking: { marginTop: 8, fontSize: 12.5, color: T.color.onSurfaceVariant, fontStyle: "italic" },
  link: LINK,

  done: { padding: "18px 22px", background: T.color.surfaceLowest, borderWidth: 1, borderStyle: "solid", borderColor: LINE, borderRadius: T.radius.xl, marginBottom: 16 },
  doneLine: { fontSize: 14, lineHeight: 1.55, color: T.color.primary, marginBottom: 4 },
  again: { marginTop: 10, padding: "9px 16px", border: "none", borderRadius: T.radius.md, background: T.gradient.ink, color: T.color.onPrimary, fontFamily: T.font.sans, fontWeight: 700, fontSize: 12.5, cursor: "pointer" },
};
