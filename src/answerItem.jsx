// What Exercises and Dialogues do alike with one answer: Enter, the Check
// step, and how a marked answer shows. Each page keeps its own box, hint and
// layout. There were two copies of each, which had come to differ: Exercises
// took the Enter that finishes an accent or a character as "check".

import { useState } from "react";
import { supabase } from "./supabase";
import { T } from "./theme";
import { lineRejected } from "./lib/answerDecisions.js";
import { markAnswer } from "./lib/exerciseApi.js";
import { useAnswerDispute, acceptedLine } from "./useAnswerDispute";
import { VerdictMark, VERDICT_INK, MARKED_STYLE as M } from "./VerdictMark";

// The Enter that sends an answer. Not Shift+Enter, and not the Enter that
// finishes a character an input method is composing.
export const isSendingEnter = (e) => e.key === "Enter" && !e.shiftKey && !e.nativeEvent?.isComposing;

let ticketSeq = 0;

// Check: the key's verdict shows at once, or the answer waits for Claude's.
//   pack    the course on show (its `marking` and `course`)
//   extra   what the page keeps with an answer beside this (a sentence's index)
//   onSent  the answer is on its way: the page empties its box
//   onBack  nothing was marked: the answer goes back in the box, with why
export async function checkAnswer({ pack, item, key, typed, hints, extra = null, store, user, onSent, onBack }) {
  const { typedText, settled } = pack.marking;
  const ticket = ++ticketSeq;
  const now = new Date().toISOString();
  const line = typedText(item, typed);
  // An answer accepted before is right, as the key's own are. One the owner
  // marked wrong for every student is wrong unless the key itself takes it.
  const known = settled(item, typed, {
    accepted: pack.marking.isAccepted(store.accepted, key, line),
    rejected: lineRejected(store.accepted, key, line),
  });
  const base = { key, ...extra, typed: line, answeredAt: now, ticket };
  const keyRow = known && { ...base, verdict: known.verdict, markedBy: "key", note: "", correct: known.correct || "" };
  store.record(keyRow || { ...base, pending: true });
  onSent();
  try {
    const { answer, saved, missing } = await markAnswer({ key, typed, hints, course: pack.course }, { supabase, user });
    if (missing) store.missing = true;
    store.record({ ...answer, ...extra, answeredAt: answer.answeredAt || now, ticket, unsaved: !saved && !missing });
  } catch (e) {
    if (keyRow) {
      store.record({ ...keyRow, unsaved: true, unsavedWhy: e?.message || "" });
    } else {
      onBack({ message: e?.message || "Couldn’t mark that. Try again.", code: e?.code || "" });
      store.forget(key, ticket);
    }
  }
}

// A small underlined button that reads as a link: "Hint", "Why?".
export const LINK = { padding: 0, border: "none", background: "transparent", fontFamily: T.font.sans, fontSize: 12, fontWeight: 600, color: T.color.onSurfaceVariant, cursor: "pointer", textDecoration: "underline", textDecorationColor: "rgba(3,22,50,0.25)", textUnderlineOffset: 2 };

// What was typed, marked and in its verdict's colour; under a miss the right
// answer; then Why? and My answer should be accepted (owner, 2026-11-07, from
// a mockup: VerdictMark.jsx), and what either says.
//   name     "ex" or "dialogue": the start of the page's data-* markers
//   typed, correct   what to show for each
export function MarkedAnswer({ name, answer, typed, correct, reason, course, lang, user, store }) {
  const [why, setWhy] = useState(false);
  const dispute = useAnswerDispute({ user, answer, course, onAccepted: (line, how) => store.accept(answer.key, line, how) });
  const mark = (what, value = true) => ({ [`data-${name}-${what}`]: value });
  const missed = answer.verdict !== "right";
  const step = dispute.state?.step;
  const showWhy = missed && !!reason && !why;
  const showDispute = missed && (!step || step === "error");
  return (
    <>
      <div style={{ ...M.answer, color: VERDICT_INK[answer.verdict] }} lang={lang} {...mark("typed")} {...mark("verdict", answer.verdict)}><VerdictMark verdict={answer.verdict} /><span>{typed}</span></div>
      {missed && correct && <div style={M.correct} lang={lang} {...mark("correct")}>{correct}</div>}
      {(showWhy || showDispute || step === "reviewing") && (
        <div style={M.links}>
          {showWhy && <button type="button" style={LINK} onClick={() => setWhy(true)} {...mark("why")}>Why?</button>}
          {showDispute && <button type="button" style={LINK} onClick={() => dispute.send()} {...mark("dispute")}>My answer should be accepted</button>}
          {step === "reviewing" && <span style={M.reviewing}>Reviewing your answer…</span>}
        </div>
      )}
      {why && reason && <div style={M.says} {...mark("reason")}><b>Why:</b> {reason}</div>}
      {step === "declined" && (
        <div style={M.says} {...mark("dispute-reason")}>
          {dispute.state.reasoning}{" "}
          {!dispute.state.decided && <button type="button" style={LINK} onClick={() => dispute.send(true)} {...mark("accept-anyway")}>Accept anyway</button>}
        </div>
      )}
      {(step === "accepted" || answer.accepted) && <div style={M.quiet} {...mark("accepted")}>{acceptedLine(dispute.state, answer)}</div>}
      {step === "error" && <div style={M.error} role="alert">{dispute.state.message}</div>}
      {answer.unsaved && <div style={M.quiet}>This answer was marked but not saved, so it won’t be here next time.{answer.unsavedWhy ? ` ${answer.unsavedWhy}` : ""}</div>}
    </>
  );
}
