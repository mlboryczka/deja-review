import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { PANEL_ANIM_MS, PANEL_EASING } from "./lib/motion";
import { createPortal } from "react-dom";
import { supabase } from "./supabase";
import { T } from "./theme";
import { CAT_UI_TO_DB } from "./lib/cardCategories";
import { keyHeaders, BYOK_REQUIRED, BAD_KEY, BILLING } from "./lib/anthropicKey";
import { cleanFrenchPrompt, firstAnswer, numberedMeanings } from "./lib/cardText";
import { cardIndex } from "./lib/sameCard";
import { isArchived } from "./lib/archive";
import { buildTutorContext, cardPrompt, cardAnswer, podcastAbout, podcastLabel, questionNumber, exerciseAbout, exerciseFocus, exerciseLabel } from "./lib/deckContext";
import { readThread, writeThread } from "./lib/tutorThreads";
import { courseOf } from "./lib/course";
import { filesFrom, isPicture, draggingFiles, pasteHasText, shrinkImage } from "./lib/pastedImage";
import { logCorrection, CORRECTION_CATEGORIES, CORRECTION_ACTIONS } from "./lib/parseCorrections";

// "Ask the tutor" slide-over. Look a word or phrase up, get an explanation,
// and add the cards Claude proposes straight into the deck.
//
// Design notes:
//   • Right-hand slide-over rather than a centered modal — the card behind
//     stays visible, so you can look something up mid-session without
//     losing your place. Only the ✕ and the TUTOR nav item close it; see the
//     note on that below.
//   • The answer STREAMS. It used to arrive as one blocking JSON response,
//     which meant staring at "Thinking…" for the whole generation.
//   • Proposed cards are never auto-added, and they are EDITABLE before you
//     add them. Claude suggests, you correct, you click. A wrong card in a
//     spaced-repetition deck costs you months of reviews; making the front a
//     text input turns that from a bad review stream into a keystroke.
//   • Adds go straight to Supabase from the client, not through /api/chat.
//     user_cards is RLS-protected (migration_003), so the insert runs as
//     the signed-in user and can only touch their own rows.
//   • A proposal whose front is already in the deck says so, and offers to
//     replace that card's English rather than adding. Add used to upsert on
//     (user_id, front), which quietly overwrote the card you had — its gloss,
//     its category and its source — and then said "Added".
//   • Asked to change a card you already have, the tutor changes it, through
//     the endpoint the card editor uses, and says what the card said before
//     with an Undo beside it. It used to answer that it had no way to edit
//     cards and send you to the editor (owner, 2026-10-18): asking was the
//     decision, so it is not put to you again as a button.
//   • Asked to remove a card, the tutor removes it as the card editor's
//     Remove does — out of study, its answers kept — with an Undo beside it.
//     It used to answer that it could only edit cards (owner, 2026-10-28:
//     "the tutor should be able to remove cards").
//   • The Spanish module has the same panel (owner, 2026-10-26: "tutor needs
//     to be added to spanish module"), with course="es": it asks the Spanish
//     tutor (api/chat.js), adds and changes cards in the Spanish deck, keeps
//     a thread of its own, and on Exercises is told the exercise on screen.
//   • Screenshots go with a question, up to three: pasted, added with the
//     paperclip by the box, or dropped anywhere on the page while the panel
//     is open. Pasting used to be the only way, and a Mac screenshot is a
//     file on the desktop, not something on the clipboard (owner,
//     2026-11-01: "screenshots need to be able to be added to the tutor").
//
// Usage:
//   <ChatPanel open={showChat} onClose={...} user={user} cards={userCards}
//              currentCard={...} podcast={...} exercise={...} course="fr"
//              thread={{ id, rowId }}
//              onCardAdded={addDeckCard} onCardUpdated={patchDeckCard}
//              onCardRemoved={dropDeckCard} />

// Panel width. Exported because FlashcardApp reflows the app by exactly this
// much when the panel is open on a wide screen, so the two must agree.
export const CHAT_PANEL_WIDTH = 460;

// Slide duration and curve come from lib/motion, and FlashcardApp animates the
// page's reflow from the SAME pair — so the panel and the page it displaces
// move as one thing rather than two. A panel appearing instantly against a
// sliding page was what made this feel abrupt.
//
// This file used to re-export them as CHAT_ANIM_MS / CHAT_EASING, and the page
// drove its own reflow through that alias, which made a shared clock look like
// the chat's private business. One clock, one name: PANEL_ANIM_MS and
// PANEL_EASING, imported from lib/motion wherever they are needed.

const CATEGORY_LABEL = {
  vocab: "Vocabulary",
  expr: "Expression",
  gram: "Grammar",
  pron: "Pronunciation",
};

// How far the composer may grow before it scrolls instead.
const COMPOSER_MAX_HEIGHT = 132;
// Pictures sent with the history, newest first; the server keeps the same
// number (api/chat.js MAX_IMAGES). Also the most one question can take.
const MAX_SENT_IMAGES = 3;
const PICTURE_WORDS = ["", "one", "two", "three"];

// Smoothing the stream out.
//
// Deltas arrive in uneven lumps — sometimes a fragment, sometimes half a
// sentence — and rendering each one as it lands makes the text jump rather
// than flow. So arrival and display are decoupled: deltas go into a buffer,
// and a rAF loop drains it at a steady rate.
//
// The rate is proportional to how far behind the display is, so a burst is
// caught up on rather than queued, while a trickle still advances every frame.
const REVEAL_MIN_CHARS = 2;   // per frame, so it never visibly stalls
const REVEAL_CATCHUP = 10;    // take a tenth of the backlog each frame

const SUGGESTIONS = [
  "What's the difference between amener and apporter?",
  "How do I say \"I'm looking forward to it\"?",
  "When do I use the subjunctive after bien que?",
];
const SPANISH_SUGGESTIONS = [
  "What's the difference between ser and estar?",
  "How do I say \"I'm looking forward to it\"?",
  "When do I use por and when para?",
];

// Opened on a card, the useful first questions are about THAT card, and which
// ones depends on where the student is with it. None of these is sent on its
// own: every question costs the student's own credit.
//
// On Podcasts (the owner, and anyone on the test app, since 2026-10-19) they are about the passage being
// answered, and before it is answered none of them asks for its meaning: the
// passage IS the question, and the tutor won't translate it until it has
// been answered (api/chat.js, "A podcast episode").
//
// On the Spanish Exercises (2026-10-26) they are about the item answered last
// and the one with the cursor, and an item not yet answered gets a hint, never
// its answer (api/chat.js, "An exercise").
function suggestionsFor(card, podcast, exercise, spanish) {
  if (!card?.f && podcast) return podcastSuggestions(podcast);
  if (!card?.f && exercise) return exerciseSuggestions(exercise);
  if (!card?.f) return spanish ? SPANISH_SUGGESTIONS : SUGGESTIONS;
  if (!card.answered) {
    return ["Give me a hint without the answer", "What kind of word am I looking for?"];
  }
  if (card.result === "wrong" || card.result === "wrongArticle" || card.result === "wrongAccent" || card.result === "revealed") {
    return [
      card.result === "revealed" ? "Help me remember this one" : "Why was my answer wrong?",
      "Use it in a sentence",
      "What's it easy to confuse with?",
    ];
  }
  return ["Use it in a sentence", "Any related words worth knowing?", "When would I use this?"];
}

function podcastSuggestions(podcast) {
  const p = podcast?.passage;
  if (!p?.fr) return ["Explain a word from this episode", "Which phrase in this episode is worth learning?"];
  if (!p.answered) return ["Give me a hint without translating it", "Explain a word in this passage"];
  const reuse = "Use a phrase from this passage in a new sentence";
  if (p.verdict === "partly") return ["Why was my answer only partly right?", reuse];
  if (p.verdict === "missed") return ["What did I miss in this passage?", reuse];
  return [reuse, "Explain the grammar in this passage"];
}

function exerciseSuggestions(exercise) {
  const items = Array.isArray(exercise?.items) ? exercise.items : [];
  const missed = (it) => it?.answered && (it.verdict === "wrong" || it.verdict === "almost");
  const wrongIn = (it) => (missed(it) ? [`What did I get wrong in number ${it.number}?`] : []);
  const itemAt = (n) => items.find((it) => it.number === n);
  const focus = exerciseFocus(exercise);
  // Opened with "Ask the tutor" under a missed answer, that answer comes first.
  return [...new Set([
    ...wrongIn(itemAt(exercise.asked)),
    ...wrongIn(itemAt(exercise.last)),
    ...(focus && !focus.answered ? [`Give me a hint for number ${focus.number} without the answer`] : wrongIn(focus)),
    exercise?.number ? "Explain the rule this exercise practises" : "Explain the grammar in this sentence",
  ])];
}

// Bold and italics, rendered. The prompt asks for plain prose, but a model
// that slips in **word** anyway should read as emphasis rather than as
// asterisks. Headings lose their hashes. Nothing else is interpreted, and it
// never touches HTML — every piece is a React text node.
const EMPHASIS = /\*\*([^*\n]+?)\*\*|\*([^*\s](?:[^*\n]*?[^*\s])?)\*/g;
const stripHeadings = (text) => String(text || "").replace(/^#{1,6}[ \t]+/gm, "");

function renderInline(text) {
  const src = stripHeadings(text);
  const parts = [];
  const re = new RegExp(EMPHASIS.source, "g");
  let last = 0;
  let m;
  while ((m = re.exec(src))) {
    if (m.index > last) parts.push(src.slice(last, m.index));
    parts.push(m[1] != null
      ? <strong key={m.index}>{m[1]}</strong>
      : <em key={m.index}>{m[2]}</em>);
    last = re.lastIndex;
  }
  if (last < src.length) parts.push(src.slice(last));
  return parts;
}

// The same text with the markup simply removed — for the screen-reader
// announcement, which would otherwise read the asterisks out.
const plainText = (text) => stripHeadings(text).replace(EMPHASIS, (_, b, i) => b ?? i);

const frontKey = (front) => String(front || "").toLowerCase().trim();

// One proposed card. Its own component so each chip owns its edit state —
// hoisting that into ChatPanel would mean a keystroke in one chip re-rendering
// the whole thread.
function ProposedCard({ card, added, findExisting, onAdd, onReplace, language = "French" }) {
  // Cleaned the same way the study view cleans it, so the chip shows what the
  // card will actually look like when you meet it.
  const [front, setFront] = useState(() => cleanFrenchPrompt(card.front, card.back));
  const [back, setBack] = useState(card.back);
  const [editing, setEditing] = useState(false);

  const dirty = front !== cleanFrenchPrompt(card.front, card.back) || back !== card.back;
  // Keyed on the front as it stands NOW, not on the proposal. Checking the
  // original meant editing a card before adding it wrote one key and looked up
  // another, so the chip never showed it had been added and the same card
  // could be added over and over.
  const done = added.get(frontKey(front));
  const isAdded = !!done;
  // Checked against the deck in the browser, not left to the model: it only
  // sees the handful of cards that share a word with the question.
  // A glossed card the student has, like "tout d'un coup (suddenly)", counts
  // too: the same sure rule the Podcasts page uses decides, not the exact text.
  const existing = isAdded ? null : findExisting(front, back, card.front) || null;
  const sameBack = existing && existing.b.trim() === back.trim();

  return (
    <div style={S.cardChip} data-proposed-card>
      <div style={S.chipMain}>
        {editing ? (
          <>
            <input
              style={S.chipEditFront}
              value={front}
              onChange={(e) => setFront(e.target.value)}
              aria-label={`Card front (${language})`}
            />
            <input
              style={S.chipEditBack}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              aria-label="Card back (English)"
            />
          </>
        ) : (
          <>
            <div style={S.chipFront}>{front}</div>
            <div style={S.chipBack}>{back}</div>
          </>
        )}
        <div style={S.chipMeta}>
          {CATEGORY_LABEL[card.category] || "Vocabulary"}
          {card.note ? ` · ${card.note}` : ""}
          {dirty ? " · edited" : ""}
        </div>
        {existing && (
          <div style={S.chipExisting} data-already-in-deck>
            {sameBack
              ? "Already in your deck"
              : <>Already in your deck as “{existing.b}”</>}
          </div>
        )}
      </div>
      <div style={S.chipActions}>
        {existing ? (
          <button
            style={sameBack ? S.chipAdded : S.chipReplace}
            onClick={() => onReplace(existing, back.trim())}
            disabled={sameBack || !back.trim()}
            title={sameBack ? undefined : `Replace “${existing.b}” with “${back.trim()}” on your card`}
          >
            {sameBack ? "In deck" : "Replace"}
          </button>
        ) : (
          <button
            style={isAdded ? S.chipAdded : S.chipAdd}
            onClick={() => onAdd({ ...card, front: front.trim(), back: back.trim() })}
            disabled={isAdded || !front.trim() || !back.trim()}
          >
            {done === "replaced" ? "Replaced" : isAdded ? "Added" : "Add"}
          </button>
        )}
        {!isAdded && !sameBack && (
          <button
            style={S.chipEditToggle}
            onClick={() => setEditing((v) => !v)}
            aria-label={editing ? "Done editing" : "Edit this card"}
          >
            {editing ? "Done" : "Edit"}
          </button>
        )}
      </div>
    </div>
  );
}

// What a change did, for the line under it.
function editOutcome(edit) {
  if (edit.remove) {
    switch (edit.status) {
      case "pending": return "Removing the card…";
      case "done":
      case "undoing": return "Removed from your deck. Your answers on it are kept.";
      case "undone": return "Undone. The card is back in your deck.";
      default: return `Not removed: ${edit.error || "something went wrong."}`;
    }
  }
  const was = edit.oldFront && edit.oldFront !== edit.front
    ? `${edit.oldFront} — ${edit.oldBack}`
    : edit.oldBack;
  switch (edit.status) {
    case "pending": return "Changing your card…";
    case "done":
    case "undoing": return `Changed on your card. It said “${was}”.`;
    case "undone": return "Undone. Your card is back as it was.";
    default: return `Not changed: ${edit.error || "something went wrong."}`;
  }
}

// One change the tutor made to a card the student has. Its own component for
// the same reason as ProposedCard; it holds no state, the message does, so the
// thread remembers what was done after the panel remounts.
function EditedCard({ edit, onUndo }) {
  const front = edit.front || edit.newFront || edit.target;
  const back = edit.front ? edit.back : edit.newBack;
  const undoable = edit.status === "done" || edit.status === "undoing";
  return (
    <div style={S.cardChip} data-edited-card data-edit-status={edit.status} data-edit-kind={edit.remove ? "remove" : "change"}>
      <div style={S.chipMain}>
        <div style={S.chipFront}>{front}</div>
        {back ? <div style={S.chipBack}>{back}</div> : null}
        <div style={S.chipMeta}>{editOutcome(edit)}</div>
      </div>
      {undoable && (
        <div style={S.chipActions}>
          <button
            style={S.chipReplace}
            onClick={() => onUndo(edit)}
            disabled={edit.status === "undoing"}
            title={edit.remove ? "Put the card back in your deck" : "Put the card back as it was"}
          >
            Undo
          </button>
        </div>
      )}
    </div>
  );
}

// An edit as it goes back to the server with the thread, so the tutor's next
// turn knows what it changed and whether the change stuck.
function editReport(e) {
  const was = e.oldFront ? `${e.oldFront} — ${e.oldBack}` : e.target;
  const status = e.status === "undone" ? "undone" : e.status === "failed" ? "failed" : "done";
  if (e.remove) return { was, now: "", status, removed: true };
  const now = e.front
    ? `${e.front} — ${e.back}`
    : [e.newFront || e.target, e.newBack].filter(Boolean).join(" — ");
  return { was, now, status };
}

let editSeq = 0;
let pictureSeq = 0;

// A question's pictures as the request carries them: the first `keep` whole,
// without the copy the page shows them by, and a count of the rest.
function picturesSent(images, keep = 0) {
  const sent = images.slice(0, keep).map(({ media_type, data }) => ({ media_type, data }));
  const dropped = images.length - sent.length;
  return {
    ...(sent.length ? { images: sent } : null),
    ...(dropped ? { imagesDropped: dropped } : null),
  };
}

export default function ChatPanel({
  open,
  onClose,
  user,
  // Only the owner's edits go to the corrections ledger; the route refuses
  // everyone else (api/parse-corrections.js).
  logsCorrections = false,
  // The whole shaped deck, not a list of fronts. deckContext reads backs and
  // review history off these rows to tell the tutor what you already have and
  // what you keep missing.
  cards = [],
  // The card on screen, if any, with the study view's live state on it:
  // `answered` (has the answer been shown), and after a typed answer `typed`
  // and `result`. Whether it has been answered decides what the header may
  // show and what the tutor may say.
  currentCard = null,
  // On Podcasts (the owner, and anyone on the test app, since 2026-10-19), in place of a card: the episode on
  // screen and the passage being answered, as the podcasts page describes
  // them ({ key, episode, passage, transcript }, see lib/deckContext.js).
  // Sent as the request's `context.podcast`. Null everywhere else.
  podcast = null,
  // On the Spanish Exercises (2026-10-26), in place of a card: the exercise
  // being worked on, as the exercises page describes it ({ key, number,
  // title, instruction, items, focus, last, … }, see lib/deckContext.js).
  // Sent as the request's `context.exercise`. Null everywhere else.
  exercise = null,
  // "fr", or "es" in the Spanish module (lib/course.js): which tutor answers,
  // which deck its cards go to, and which thread is kept.
  course = "fr",
  // Bumped when the tutor is opened from a card ("Ask the tutor" after a
  // miss). A thread about a different card is put away for a fresh one.
  thread = null,
  // A card was written. Gets the new row, or null when the write returned
  // none and the deck has to be refetched instead.
  onCardAdded,
  // An existing card's back was replaced: (rowId, fields).
  onCardUpdated,
  // A card was taken out of the deck at the tutor's hand: (rowId). Undo puts
  // it back through onCardAdded, with its row.
  onCardRemoved,
  // Opens the "connect your Claude account" dialog. The tutor spends money
  // per question and the server refuses without a key, so the error needs a
  // way out of itself rather than just an explanation.
  onNeedKey,
  // A wide window pushes the app aside to make room for the panel rather than
  // covering it, so you can read the card you're asking about while you type.
  // A narrower window has no room to reflow, so the panel covers the app with
  // a scrim.
  reflow = false,
  // The scrim starts right of the sidebar, so the sidebar stays usable:
  // covered, every press on it was lost, the nav toggle included.
  sidebarWidth = 0,
}) {
  const lang = courseOf(course);
  const spanish = lang.id === "es";
  // On a Spanish card only the first of its answers is shown, and on either
  // language's card each meaning has its own numbered line (lib/cardText.js);
  // the header shows the card as the card does.
  const oneAnswer = spanish ? firstAnswer : numberedMeanings;
  const threadKey = lang.store(user?.id) || "";
  const [messages, setMessages] = useState(() => readThread(threadKey));
  useEffect(() => { writeThread(threadKey, messages); }, [threadKey, messages]);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const [input, setInput] = useState("");
  // Pictures waiting to go with the next question, pasted, dropped or added
  // with the paperclip: each { media_type, data, url } (see
  // lib/pastedImage.js) and an id to key it by.
  const [images, setImages] = useState([]);
  const imagesRef = useRef(images);
  imagesRef.current = images;
  // Files are being dragged over the page.
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  // "byok_required" when the server refused for want of a key, "bad_key" when
  // the key it was given was rejected. Both are fixed in the same dialog, so
  // both offer it: a rejected key is the case where the user most needs a way
  // to replace it, and it used to be the one that named the problem and left
  // them with nowhere to go.
  const [errorCode, setErrorCode] = useState("");
  // Fronts added or replaced in this thread → "added" | "replaced", so the
  // chip can say which.
  const [added, setAdded] = useState(() => new Map());
  // The finished answer, for screen readers. The bubble itself fills in a few
  // characters a frame, which a live region would read out as noise.
  const [announcement, setAnnouncement] = useState("");
  const deckByFront = useMemo(() => {
    const m = new Map();
    for (const c of cards) if (c?.f) m.set(frontKey(c.f), c);
    return m;
  }, [cards]);
  // The card the student already has for a proposal, or null: the same French
  // as written (also with the English in brackets cleaned off the stored one),
  // else the sure rule of lib/sameCard.js.
  const findExisting = useMemo(() => {
    const byClean = new Map();
    const rows = [];
    for (const c of cards) {
      if (!c?.f) continue;
      byClean.set(frontKey(cleanFrenchPrompt(c.f, c.b)), c);
      rows.push({ front: c.f, back: c.b || "", source: c.source, card: c });
    }
    let index = null;
    return (front, back, rawFront) => {
      const exact = deckByFront.get(frontKey(front)) || deckByFront.get(frontKey(rawFront)) || byClean.get(frontKey(front));
      if (exact) return exact;
      try {
        index = index || cardIndex(rows, { language: lang.id === "es" ? "es" : "fr" });
        return index.sure({ front, back: String(back || "") })?.card || null;
      } catch {
        return null;
      }
    };
  }, [cards, deckByFront, lang.id]);
  // The deck as it is when an edit lands, not as it was when the question
  // was sent: a card added from this chat a moment ago is one to edit.
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  // Lets a close abort an answer in flight. Without it, closing the panel
  // mid-request left the request running — spending the caller's own Anthropic
  // credit — and its answer landing in a panel nobody was looking at.
  const abortRef = useRef(null);

  // Two flags rather than one so the panel can animate on the way OUT as well
  // as in: `mounted` keeps it in the DOM until the slide finishes, `entered`
  // drives the transform. Without the delayed unmount, closing would make it
  // vanish instantly while the page was still sliding back.
  const [mounted, setMounted] = useState(open);
  const [entered, setEntered] = useState(false);

  // Freeze the layout mode while the panel is on screen. `reflow` is derived
  // from the open flag upstream, so it flips to false the instant you close —
  // which used to mount the scrim over the app for the length of the exit
  // animation, blocking the next click and reading as a flash.
  const reflowRef = useRef(reflow);
  if (open) reflowRef.current = reflow;
  const activeReflow = mounted ? reflowRef.current : reflow;

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    setEntered(false);
    // Whatever was being generated is no longer wanted.
    abortRef.current?.abort();
    stopDrain();
    const t = setTimeout(() => setMounted(false), PANEL_ANIM_MS);
    return () => clearTimeout(t);
  }, [open]);

  // Move to the entered position only once the panel has actually been PAINTED
  // off-screen. This has to key off `mounted`, not `open`, and take two frames:
  // on the render where open flips true the panel is not in the DOM yet, and a
  // single rAF can still be flushed before the browser paints — either way the
  // browser has no start position to animate from and the panel just appears.
  useEffect(() => {
    if (!mounted || !open) return;
    let inner;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
    };
  }, [mounted, open]);

  // Keep the newest message in view as the thread grows.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending]);

  // Opening the tutor: the panel is not in the page until `mounted` is set, so
  // this waits for `mounted` too, then puts the cursor in the box and shows the
  // newest message (the effects above ran while there was no panel to act on).
  useEffect(() => {
    if (!open || !mounted) return;
    inputRef.current?.focus();
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [open, mounted]);

  // NOTHING ELSE CLOSES THIS PANEL. Only the ✕ and the TUTOR nav item.
  //
  // It used to close on any click outside it and on Escape. Both fought the
  // point of a panel: you look something up WHILE working a card, so clicking
  // back onto the card — or hitting Escape to clear the answer box — took the
  // answer away mid-read. An outside click meaning "done" is a modal's
  // convention, and this is not a modal.
  //
  // Removing it also retired a whole apparatus that existed only to serve it:
  // the listener had to swallow the click its own mousedown was about to
  // produce, or the dismissing click landed on the card underneath and flipped
  // it, while exempting real controls so "Send feedback" still worked through
  // the swallow. None of that is needed now.

  // Rewrite the last message in place. Streaming only touches the tail of the
  // thread, so everything above it keeps its identity and doesn't re-render.
  const updateLast = useCallback((fn) => {
    setMessages((prev) => {
      if (!prev.length) return prev;
      const copy = prev.slice();
      copy[copy.length - 1] = fn(copy[copy.length - 1]);
      return copy;
    });
  }, []);

  // Text that has arrived but not yet been shown.
  const bufferRef = useRef("");
  const rafRef = useRef(0);

  const drain = useCallback(() => {
    if (rafRef.current) return; // already running
    const step = () => {
      const buf = bufferRef.current;
      if (!buf) {
        rafRef.current = 0;
        return;
      }
      const take = Math.max(REVEAL_MIN_CHARS, Math.ceil(buf.length / REVEAL_CATCHUP));
      bufferRef.current = buf.slice(take);
      updateLast((m) => ({ ...m, content: m.content + buf.slice(0, take) }));
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [updateLast]);

  // Resolve once everything buffered has actually been shown, so the caret
  // isn't taken away with text still to come.
  const drained = useCallback(
    () =>
      new Promise((resolve) => {
        const check = () =>
          bufferRef.current ? requestAnimationFrame(check) : resolve();
        check();
      }),
    []
  );

  const stopDrain = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    bufferRef.current = "";
  }, []);

  useEffect(() => stopDrain, [stopDrain]);
  // Unmounting mid-answer (a view switch) must not leave the request running.
  useEffect(() => () => abortRef.current?.abort(), []);

  // Which thread a request belongs to. An answer aborted by New chat still
  // runs its catch block, which restores the thread it was sent from — and
  // would bring the old conversation straight back over the new one.
  const threadGenRef = useRef(0);

  // Put the thread away and start clean.
  const newThread = useCallback(() => {
    threadGenRef.current += 1;
    abortRef.current?.abort();
    stopDrain();
    setMessages([]);
    setAdded(new Map());
    setAnnouncement("");
    setError("");
    setErrorCode("");
    inputRef.current?.focus();
  }, [stopDrain]);

  // Opened from a card: a thread that was about some other card is finished
  // with. Asking "why was I wrong?" about card 12 should not arrive as turn
  // nine of a conversation about card 3.
  useEffect(() => {
    if (!thread?.id) return;
    const lastUser = [...messagesRef.current].reverse().find((m) => m.role === "user");
    if (lastUser && lastUser.rowId !== thread.rowId) newThread();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread?.id]);

  // Rewrite one edit wherever it sits in the thread. An edit's save finishes
  // after its answer, and the thread may have moved on by then; one that
  // New chat has cleared is simply not found.
  const patchEdit = useCallback((key, fields) => {
    setMessages((prev) =>
      prev.some((m) => m.edits?.some((e) => e.key === key))
        ? prev.map((m) =>
            m.edits?.some((e) => e.key === key)
              ? { ...m, edits: m.edits.map((e) => (e.key === key ? { ...e, ...fields } : e)) }
              : m
          )
        : prev
    );
  }, []);

  // The card editor's own save (FlashcardApp's saveCardEdit): the same
  // endpoint, which checks the card is the caller's, and the same entry in
  // the corrections ledger. Only the French and English change; the card's
  // answers and schedule are its own and stay. A Spanish card is changed in
  // the Spanish deck, and logged in its ledger, as the card editor does.
  // Removing a card, and putting it back, go to the same endpoint as an
  // `action`.
  const postCard = useCallback(async (body) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch("/api/admin-update-card", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session?.access_token || ""}`,
      },
      body: JSON.stringify({ ...body, ...(spanish ? { course: "es" } : null) }),
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try { msg = (await res.json()).error || msg; } catch { /* not JSON */ }
      throw new Error(msg);
    }
    return res.json().catch(() => ({}));
  }, [spanish]);
  const writeCard = useCallback(
    (rowId, originalFront, front, back) => postCard({ row_id: rowId, original_front: originalFront, front, back }),
    [postCard]
  );

  const applyEdit = useCallback(
    async (edit) => {
      const key = frontKey(edit.target);
      const deck = cardsRef.current;
      // By the stored French first; then by the French as the card face shows
      // it, which is what the tutor sees of the card on screen when its gloss
      // is stripped.
      const card =
        deck.find((c) => c?.f && frontKey(c.f) === key) ||
        deck.find((c) => c?.f && frontKey(cleanFrenchPrompt(c.f, c.b)) === key) ||
        null;
      if (!card || card.row_id == null) {
        return patchEdit(edit.key, { status: "failed", error: "that card isn't in your deck." });
      }
      // Removed as the card editor's Remove removes it (api/_lib/removeCard.js).
      // Not logged in the corrections ledger, as a change is: the notes checks
      // read every logged deletion as a class Claude misread, and a card taken
      // out here may be a lesson's, or one from this chat, or not wanted yet.
      // The card itself remembers that it was removed.
      if (edit.remove) {
        const was = { rowId: card.row_id, oldFront: card.f, oldBack: card.b, front: card.f, back: card.b };
        try {
          await postCard({ action: "remove", row_id: card.row_id });
          onCardRemoved?.(card.row_id);
          patchEdit(edit.key, { ...was, status: "done" });
        } catch (e) {
          console.error("Tutor removal failed:", e);
          patchEdit(edit.key, { ...was, status: "failed", error: e.message || "something went wrong." });
        }
        return;
      }
      const front = edit.newFront || card.f;
      const back = edit.newBack || card.b;
      const was = { rowId: card.row_id, oldFront: card.f, oldBack: card.b, front, back };
      if (front === card.f && back === card.b) {
        return patchEdit(edit.key, { ...was, status: "failed", error: "your card already says this." });
      }
      try {
        await writeCard(card.row_id, card.f, front, back);
        onCardUpdated?.(card.row_id, { f: front, b: back, id: frontKey(front), flagged: false });
        if (logsCorrections) logCorrection({
          category: front !== card.f ? CORRECTION_CATEGORIES.FRONT_TEXT_EDIT : CORRECTION_CATEGORIES.BACK_TEXT_EDIT,
          action: CORRECTION_ACTIONS.EDIT,
          card_id: card.row_id,
          batch_id: card.batch_id || null,
          original_front: card.f,
          original_back: card.b,
          corrected_front: front,
          corrected_back: back,
          notes: "Changed by the tutor, at the student's request",
          ...(spanish ? { course: "es" } : null),
        });
        patchEdit(edit.key, { ...was, status: "done" });
      } catch (e) {
        console.error("Tutor edit failed:", e);
        patchEdit(edit.key, { ...was, status: "failed", error: e.message || "something went wrong." });
      }
    },
    [patchEdit, postCard, writeCard, onCardUpdated, onCardRemoved, spanish]
  );

  const undoEdit = useCallback(
    async (edit) => {
      if (edit.rowId == null) return;
      setError(""); setErrorCode("");
      patchEdit(edit.key, { status: "undoing" });
      if (edit.remove) {
        try {
          const { row } = await postCard({ action: "restore", row_id: edit.rowId });
          onCardAdded?.(row || null);
          patchEdit(edit.key, { status: "undone" });
        } catch (e) {
          console.error("Undoing tutor removal failed:", e);
          patchEdit(edit.key, { status: "done" });
          setError(`Couldn't put "${edit.front}" back: ${e.message || "unknown error"}`); setErrorCode("");
        }
        return;
      }
      try {
        await writeCard(edit.rowId, edit.front, edit.oldFront, edit.oldBack);
        onCardUpdated?.(edit.rowId, { f: edit.oldFront, b: edit.oldBack, id: frontKey(edit.oldFront) });
        if (logsCorrections) logCorrection({
          category: edit.oldFront !== edit.front ? CORRECTION_CATEGORIES.FRONT_TEXT_EDIT : CORRECTION_CATEGORIES.BACK_TEXT_EDIT,
          action: CORRECTION_ACTIONS.EDIT,
          card_id: edit.rowId,
          original_front: edit.front,
          original_back: edit.back,
          corrected_front: edit.oldFront,
          corrected_back: edit.oldBack,
          notes: "The student undid the tutor's change",
          ...(spanish ? { course: "es" } : null),
        });
        patchEdit(edit.key, { status: "undone" });
      } catch (e) {
        console.error("Undoing tutor edit failed:", e);
        patchEdit(edit.key, { status: "done" });
        setError(`Couldn't undo the change to "${edit.front}": ${e.message || "unknown error"}`); setErrorCode("");
      }
    },
    [patchEdit, postCard, writeCard, onCardAdded, onCardUpdated, spanish]
  );

  const send = useCallback(
    async (text, fromChip = false) => {
      const trimmed = (text ?? input).trim();
      if ((!trimmed && !images.length) || sending) return;
      const pictures = images;

      setError("");
      setErrorCode("");
      setInput("");
      setImages([]);
      setAnnouncement("");
      // Sent with the button, focus went to it — and the button disables
      // while the answer streams, which drops focus to the page. The next
      // question belongs in the box.
      inputRef.current?.focus();
      // A suggestion button's own words never pick cards for the tutor
      // ("Give me a hint without the answer" matched sans): they are left out
      // here and below, and the card on screen carries those questions.
      const previousQuestion = [...messages].reverse().find((m) => m.role === "user" && !m.chip)?.content;
      // A tag on this question and its answer bubble, so a failure takes back
      // only these two and leaves anything else that changed meanwhile.
      const reqId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const userMsg = {
          reqId,
          role: "user",
          ...(fromChip ? { chip: true } : null),
          content: trimmed,
          // What the card showed when this was asked — its prompt, never its
          // answer. Sent back with every later turn so a follow-up still knows
          // what "why?" was about. On Podcasts, the episode and the start of
          // the passage; its key (pod:<episode>:<passage>) does what a card's
          // row id does, so opening the tutor on another passage starts a
          // fresh thread rather than turn nine of this one. On Exercises, the
          // exercise and the item with the cursor, keyed the same way
          // (ex:<lesson>/<exercise>/<item>).
          about: currentCard?.f ? oneAnswer(cardPrompt(currentCard))
            : podcast ? podcastAbout(podcast)
            : exercise ? exerciseAbout(exercise)
            : "",
          rowId: currentCard?.row_id ?? podcast?.key ?? exercise?.key ?? null,
          ...(pictures.length ? { images: pictures } : null),
      };
      const nextMessages = [...messages, userMsg];
      // Only the latest few pictures go back with the history; an older one
      // goes as a count of what was there, so a long thread of screenshots
      // stays under the 4.5 MB a request to Vercel may carry.
      const keepPictures = new Map();
      let room = MAX_SENT_IMAGES;
      for (const m of [...nextMessages].reverse()) {
        if (!m.images?.length) continue;
        const keep = Math.min(room, m.images.length);
        keepPictures.set(m, keep);
        room -= keep;
      }
      // The empty assistant bubble is what fills in as tokens arrive, so it
      // goes in before the request rather than after it.
      const bubble = { reqId, role: "assistant", content: "", cards: [], streaming: true };
      setMessages([...nextMessages, bubble]);
      setSending(true);

      const controller = new AbortController();
      abortRef.current = controller;
      const gen = threadGenRef.current;
      bufferRef.current = "";
      let gotText = false;
      let gotDone = false;
      let full = "";

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("Session expired — sign in again.");

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
            // The user's own Anthropic key. Absent when they haven't
            // connected one; the server then answers 402.
            ...keyHeaders(user?.id),
          },
          signal: controller.signal,
          body: JSON.stringify({
            // The Spanish tutor, in the Spanish module.
            ...(spanish ? { course: "es" } : null),
            // The prose, plus what grounded each turn: the card a question was
            // asked about, and the fronts and backs an answer proposed — so
            // "change the second card" can be answered. Notes stay client-side.
            messages: nextMessages.map((m) => ({
              role: m.role,
              content: m.content,
              ...(m.about ? { about: m.about } : null),
              ...(m.images?.length ? picturesSent(m.images, keepPictures.get(m)) : null),
              ...(m.cards?.length
                ? { cards: m.cards.map((c) => ({ front: c.front, back: c.back })) }
                : null),
              ...(m.edits?.length ? { edits: m.edits.map(editReport) } : null),
            })),
            // Rebuilt from scratch every turn against the question just asked,
            // so it never accumulates in the thread.
            context: buildTutorContext({ question: fromChip ? "" : trimmed, previousQuestion, cards, currentCard, podcast, exercise, course: lang.id }),
          }),
        });

        // A failure before the stream opens still answers in JSON — the 402
        // with no key, a rejected token, a platform-level HTML error page.
        if (!res.ok || !res.body) {
          const raw = await res.text();
          let data = null;
          try {
            data = JSON.parse(raw);
          } catch {
            throw new Error(
              res.status === 504
                ? "The tutor timed out. Try a shorter question."
                : `Server error (${res.status}).`
            );
          }
          const err = new Error(data.error || `Request failed (${res.status})`);
          err.code = data.code || "";
          throw err;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let streamError = null;
        let edits = [];

        // SSE frames are separated by a blank line and can be split across
        // network chunks, so hold the tail back until its terminator arrives.
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const line = frame.split("\n").find((l) => l.startsWith("data:"));
            if (!line) continue;
            let event;
            try {
              event = JSON.parse(line.slice(5).trim());
            } catch {
              continue;
            }
            if (event.type === "text") {
              gotText = true;
              full += event.delta;
              bufferRef.current += event.delta;
              drain();
            } else if (event.type === "cards") {
              updateLast((m) => ({ ...m, cards: event.cards || [] }));
            } else if (event.type === "edits") {
              edits = Array.isArray(event.edits) ? event.edits : [];
            } else if (event.type === "error") {
              streamError = event;
            } else if (event.type === "done") {
              gotDone = true;
            }
          }
        }

        await drained();
        // New chat came while the last of the answer was still appearing: that
        // answer is dropped with its card changes, as in the catch below.
        if (threadGenRef.current !== gen) return;
        updateLast((m) => ({ ...m, streaming: false }));
        if (streamError) {
          // A key Anthropic rejects can only surface once generation has
          // started, so it arrives here rather than as a status — but it
          // carries the same code, and gets the same offer of a way out.
          const err = new Error(streamError.error || "The tutor failed mid-answer.");
          err.code = streamError.code || "";
          throw err;
        }
        // The server ends every complete answer with "done". A stream that
        // stops without it was cut off — the function ran out of time, or the
        // connection dropped — and used to be shown as if it had finished.
        if (!gotDone) throw new Error("The answer was cut off before it finished. Try asking again.");
        if (!gotText) throw new Error("The tutor returned nothing. Try rephrasing.");
        setAnnouncement(plainText(full));
        // Made only once the answer is whole, so a change never lands under
        // an answer that broke off before saying what it was changing.
        if (edits.length) {
          const made = edits.map((e) => ({
            key: `edit-${++editSeq}`,
            target: String(e.front || ""),
            newFront: String(e.newFront || ""),
            newBack: String(e.newBack || ""),
            ...(e.remove === true ? { remove: true } : null),
            status: "pending",
          }));
          updateLast((m) => ({ ...m, edits: made }));
          made.forEach(applyEdit);
        }
      } catch (e) {
        // Superseded by New chat: that thread is gone, leave the new one alone.
        if (threadGenRef.current !== gen) return;
        // Closing the panel aborts on purpose. The bubble still has to be
        // closed out: this component is not unmounted, so returning early left
        // a half-answer blinking its caret forever and put an empty assistant
        // turn into the next request's history.
        if (e.name === "AbortError") {
          stopDrain();
          if (gotText) updateLast((m) => ({ ...m, streaming: false }));
          else setMessages((prev) => prev.filter((m) => m.reqId !== reqId));
          return;
        }
        stopDrain();
        setError(e.message || "Something went wrong.");
        setErrorCode(e.code || "");
        if (gotText) {
          // Part of an answer arrived before it broke. Keep it — usually the
          // useful part — and let the error banner explain the rest.
          updateLast((m) => ({ ...m, streaming: false }));
        } else {
          // Nothing arrived: drop the empty bubble and put the question back
          // in the box so it isn't lost to a network blip.
          // Only what this request added is taken back; the box and pictures
          // come back only if the student has not typed or added anything since.
          setInput((cur) => cur || trimmed);
          if (pictures.length) setImages((cur) => (cur.length ? cur : pictures));
          setMessages((prev) => prev.filter((m) => m.reqId !== reqId));
        }
      } finally {
        setSending(false);
        abortRef.current = null;
      }
    },
    [input, images, sending, messages, cards, currentCard, podcast, exercise, spanish, lang.id, user, updateLast, drain, drained, stopDrain, applyEdit]
  );

  // Pictures pasted, dropped or picked are shrunk and held above the box
  // until the question goes, up to MAX_SENT_IMAGES; past that, a line says
  // the rest were left out.
  const addPictures = useCallback(async (files) => {
    const pictures = files.filter(isPicture);
    if (!pictures.length) {
      if (files.length) setError("Only a picture can go with a question, such as a screenshot.");
      return;
    }
    setError("");
    setErrorCode("");
    const room = MAX_SENT_IMAGES - imagesRef.current.length;
    const most = `A question can take ${PICTURE_WORDS[MAX_SENT_IMAGES]} pictures at most`;
    if (room <= 0) {
      setError(`${most}.`);
      return;
    }
    const shrunk = [];
    for (const file of pictures.slice(0, room)) {
      try {
        shrunk.push({ ...(await shrinkImage(file)), id: ++pictureSeq });
      } catch (err) {
        setError(err?.message || "That picture couldn't be read.");
      }
    }
    if (pictures.length > room) setError(`${most}, so the rest were left out.`);
    if (shrunk.length) {
      setImages((prev) => [...prev, ...shrunk].slice(0, MAX_SENT_IMAGES));
      inputRef.current?.focus();
    }
  }, []);

  // A picture pasted while the panel is open is for the tutor, wherever the
  // cursor was, unless the feedback form, which takes screenshots of its
  // own, took it. Text pasted with it still lands where it was pasted.
  useEffect(() => {
    if (!open) return;
    const onPaste = (e) => {
      if (e.defaultPrevented || e.target?.closest?.("[data-feedback-sheet]")) return;
      const files = filesFrom(e.clipboardData);
      if (!files.length) return;
      if (!pasteHasText(e)) e.preventDefault();
      addPictures(files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [open, addPictures]);

  // A screenshot dropped anywhere on the page goes with the question: a file
  // from the desktop, or the thumbnail a Mac screenshot leaves in the corner
  // of the screen. A dropped file used to open in the tab in place of the
  // app. The feedback form's own drop still goes to it.
  useEffect(() => {
    if (!open) return;
    // Every element the drag crosses gets an enter and a leave; at zero it
    // has left the window. A drag also sends a move several times a second,
    // even held still, so a second without one means it is over, however
    // it ended: the outline never stays up over the thread.
    let depth = 0;
    let idle = 0;
    const done = () => {
      depth = 0;
      clearTimeout(idle);
      setDragging(false);
    };
    // The feedback form's drop, and the notes upload's, are their own.
    const theirs = (e) => e.defaultPrevented || !!e.target?.closest?.("[data-feedback-sheet]");
    const onEnter = (e) => {
      if (!draggingFiles(e)) return;
      depth += 1;
      setDragging(!theirs(e));
    };
    const onLeave = (e) => {
      if (!draggingFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) done();
    };
    const onOver = (e) => {
      if (!draggingFiles(e)) return;
      clearTimeout(idle);
      idle = setTimeout(done, 1000);
      if (theirs(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    };
    const onDrop = (e) => {
      done();
      if (!draggingFiles(e) || theirs(e)) return;
      e.preventDefault();
      addPictures(filesFrom(e.dataTransfer));
    };
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
      done();
    };
  }, [open, addPictures]);

  const addCard = useCallback(
    async (card) => {
      if (!user) return;
      const key = frontKey(card.front);
      setError(""); setErrorCode("");
      const row = {
        user_id: user.id,
        front: card.front,
        back: card.back,
        category: CAT_UI_TO_DB[card.category] || "V",
        // `dates` deliberately not written: those are the LESSON dates a
        // word appeared on, and a card invented in a chat appeared on none.
        // The column defaults to '[]'.
        source: "tutor-chat",
      };
      // The Spanish module's deck is es_user_cards (migration_020).
      const table = lang.table("user_cards");
      try {
        // An INSERT, not an upsert. The chip has already checked the deck for
        // this front, so a card that exists never gets here — it is offered
        // as Replace instead.
        let { data, error: insErr } = await supabase.from(table).insert(row).select();
        // The one card the deck in memory can't show: an archived one, whose
        // row still holds the (user_id, front) slot. Adding it again is how
        // an archived card comes back (see lib/archive.js), so that conflict
        // alone falls through to the upsert, which clears the archived source.
        if (insErr?.code === "23505") {
          // Only a card that is put away may be written over. A live card the
          // deck in memory did not show (a failed reload, a card added by
          // the class notes since) is the student's own, with its schedule
          // and history: leave it, reload the deck, and let the chip offer
          // Replace.
          const { data: held, error: readErr } = await supabase
            .from(table)
            .select("id, source")
            .eq("user_id", user.id)
            .eq("front", card.front)
            .limit(1);
          if (readErr) throw readErr;
          if (held?.[0] && !isArchived(held[0])) {
            onCardAdded?.(null);
            setError(`You already have "${card.front}". Your deck is reloading; use Replace to change its English.`); setErrorCode("");
            return;
          }
          ({ data, error: insErr } = await supabase
            .from(table)
            .upsert(row, { onConflict: "user_id,front" })
            .select());
        }
        if (insErr) throw insErr;
        setAdded((prev) => new Map(prev).set(key, "added"));
        onCardAdded?.(Array.isArray(data) ? data[0] || null : null);
      } catch (e) {
        console.error("Add card failed:", e);
        setError(`Couldn't add "${card.front}": ${e.message || "unknown error"}`); setErrorCode("");
      }
    },
    [user, onCardAdded, lang]
  );

  // Replace the English on a card the student already has. Only the back
  // changes: the front, category, source and FSRS history are that card's
  // own. Goes through the same endpoint the card editor uses, which checks
  // ownership row by row.
  const replaceBack = useCallback(
    async (existing, back) => {
      if (!user || existing?.row_id == null) return;
      setError(""); setErrorCode("");
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch("/api/admin-update-card", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.access_token || ""}`,
          },
          body: JSON.stringify({ row_id: existing.row_id, front: existing.f, back, ...(spanish ? { course: "es" } : null) }),
        });
        if (!res.ok) {
          let msg = `HTTP ${res.status}`;
          try { msg = (await res.json()).error || msg; } catch { /* not JSON */ }
          throw new Error(msg);
        }
        setAdded((prev) => new Map(prev).set(frontKey(existing.f), "replaced"));
        onCardUpdated?.(existing.row_id, { b: back });
      } catch (e) {
        console.error("Replace card failed:", e);
        setError(`Couldn't update "${existing.f}": ${e.message || "unknown error"}`); setErrorCode("");
      }
    },
    [user, onCardUpdated, spanish]
  );

  // The box starts at one line and grows with what you type, to a cap. It was
  // a fixed two rows, which left it a good 20px taller than the Send button
  // beside it — the two read as different controls rather than one row.
  const grow = (el) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, COMPOSER_MAX_HEIGHT)}px`;
  };

  // Sending empties the box, which has to shrink back with it.
  useEffect(() => {
    if (!input && inputRef.current) grow(inputRef.current);
  }, [input]);

  const onKeyDown = (e) => {
    // Enter sends, Shift+Enter makes a newline. Not while an input method is
    // composing a character — that Enter belongs to the composition.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  if (!mounted) return null;

  return createPortal(
    <div style={S.wrap}>
      {/* Dims the app behind an overlay-mode panel. Not a dismissal: see the
          note above — the ✕ and the nav toggle are the only ways out. Fading
          out after the ✕ it lets clicks through, or for 420ms it would
          swallow the next one, invisibly. */}
      {!activeReflow && (
        <div style={{ ...S.scrim, left: sidebarWidth, opacity: entered ? 1 : 0, pointerEvents: entered ? "auto" : "none" }} />
      )}
      <aside
        ref={panelRef}
        style={{
          ...S.panel,
          ...(activeReflow ? { width: CHAT_PANEL_WIDTH } : null),
          transform: entered ? "translateX(0)" : "translateX(100%)",
        }}
        role="dialog"
        aria-label="Ask the tutor"
        data-tutor-panel
      >
        <header style={S.head}>
          <div style={S.headMain}>
            <div style={S.title}>Ask the tutor</div>
            {/* The card in view, named rather than described. This is the
                thing that makes the answers specific, so it gets a chip
                instead of a line of grey micro-copy. */}
            {/* What the card is ASKING, as its face shows it. This used to be
                the French front on every card, so on an English-prompt card the
                header showed the answer — and kept showing each next card's
                answer as the session moved on. The answer joins it only once
                the card has shown it. */}
            {currentCard?.f && (
              <div style={S.contextChip} data-tutor-context>
                {oneAnswer(cardPrompt(currentCard))}
                {currentCard.answered ? ` — ${oneAnswer(cardAnswer(currentCard))}` : ""}
              </div>
            )}
            {/* On Podcasts: the passage being answered, in French as it is on
                screen, or the episode when no passage is. Its own marker, so
                nothing that reads the card's chip mistakes it for one. The
                episode's name is on hover. */}
            {!currentCard?.f && podcast && (podcast.passage?.fr || podcastLabel(podcast)) && (
              <div
                style={S.contextChip}
                data-tutor-podcast={podcast.key || ""}
                title={podcastLabel(podcast) || undefined}
              >
                {podcast.passage?.fr
                  ? `${questionNumber(podcast.passage) ? `Question ${questionNumber(podcast.passage)}: ` : ""}« ${podcast.passage.fr} »`
                  : podcastLabel(podcast)}
              </div>
            )}
            {/* On the Spanish Exercises: the exercise, and the item with the
                cursor as the page numbers it. The lesson is on hover. */}
            {!currentCard?.f && !podcast && exercise?.items?.length > 0 && (
              <div style={S.contextChip} data-tutor-exercise={exercise.key || ""} title={exercise.lesson || undefined}>
                {exerciseLabel(exercise)}
              </div>
            )}
          </div>
          <div style={S.headActions}>
            {messages.length > 0 && (
              <button style={S.newChat} onClick={newThread} data-tutor-new-chat>
                New chat
              </button>
            )}
            <button style={S.close} onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>
        </header>

        <div style={S.scroll} ref={scrollRef}>
          {/* marginTop:auto on the content, rather than justify-content on the
              scroller: the latter makes the overflowing top unreachable in
              some browsers. This pushes a short thread down to meet the
              composer and behaves normally once it is long enough to scroll. */}
          <div style={S.threadFoot}>
          {messages.length === 0 && (
            <div style={S.empty}>
              {suggestionsFor(currentCard, podcast, exercise, spanish).map((s) => (
                <button key={s} style={S.suggestion} onClick={() => send(s, true)}>
                  {s}
                </button>
              ))}
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} style={m.role === "user" ? S.userRow : S.botRow}>
              <div style={m.role === "user" ? S.userBubble : S.botBubble}>
                {m.streaming && !m.content ? (
                  <span style={S.thinking} aria-label="Thinking">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="tutor-dot"
                        style={{ ...S.thinkingDot, animationDelay: `${i * 0.16}s` }}
                      />
                    ))}
                  </span>
                ) : (
                  <>
                    {m.images?.length > 0 && (
                      <div style={S.bubbleImages}>
                        {m.images.map((img) => (
                          <img
                            key={img.id}
                            src={img.url}
                            alt="Your picture"
                            style={m.images.length > 1 ? S.bubbleImageSmall : S.bubbleImage}
                            data-tutor-image
                          />
                        ))}
                      </div>
                    )}
                    {m.role === "user" ? m.content : renderInline(m.content)}
                    {/* A caret while text is still arriving, so an answer
                        mid-generation doesn't read as one that has finished. */}
                    {m.streaming && <span style={S.caret}>▌</span>}
                  </>
                )}
              </div>
              {m.cards?.length > 0 && (
                <div style={S.cardList}>
                  {m.cards.map((c, j) => (
                    <ProposedCard
                      key={j}
                      card={c}
                      added={added}
                      findExisting={findExisting}
                      onAdd={addCard}
                      onReplace={replaceBack}
                      language={lang.language}
                    />
                  ))}
                </div>
              )}
              {m.edits?.length > 0 && (
                <div style={S.cardList}>
                  {m.edits.map((e) => (
                    <EditedCard key={e.key} edit={e} onUndo={undoEdit} />
                  ))}
                </div>
              )}
            </div>
          ))}
          </div>
        </div>
        <div style={S.srOnly} aria-live="polite">{announcement}</div>

        {error && (
          <div style={S.error}>
            {error}
            {(errorCode === BYOK_REQUIRED || errorCode === BAD_KEY || errorCode === BILLING) && onNeedKey && (
              <button style={S.errorAction} onClick={onNeedKey}>
                {errorCode === BAD_KEY ? "Update your key" : errorCode === BILLING ? "Check your key" : "Connect Claude account"}
              </button>
            )}
          </div>
        )}

        {images.length > 0 && (
          <div style={S.pasted} data-tutor-pasted>
            {images.map((img) => (
              <div key={img.id} style={S.pastedItem}>
                <img src={img.url} alt="A picture waiting to go with your question" style={S.pastedImage} />
                <button
                  style={S.pastedRemove}
                  onClick={() => setImages((prev) => prev.filter((p) => p.id !== img.id))}
                  aria-label="Remove this picture"
                  title="Remove this picture"
                  data-tutor-pasted-remove
                >
                  ×
                </button>
              </div>
            ))}
            <span style={S.pastedNote}>
              {images.length === 1
                ? "This picture goes with your question."
                : `These ${PICTURE_WORDS[images.length]} pictures go with your question.`}
            </span>
          </div>
        )}
        <div style={images.length ? { ...S.composer, borderTop: "none", paddingTop: 10 } : S.composer}>
          <button
            type="button"
            style={S.attach}
            onClick={() => fileInputRef.current?.click()}
            aria-label="Add a screenshot"
            title="Add a screenshot. You can also paste one, or drop it on the page."
            data-tutor-attach
          >
            <PaperclipIcon />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => { addPictures(Array.from(e.target.files || [])); e.target.value = ""; }}
            style={{ display: "none" }}
            data-tutor-file
          />
          <textarea
            ref={inputRef}
            style={S.input}
            value={input}
            onChange={(e) => { setInput(e.target.value); grow(e.target); }}
            onKeyDown={onKeyDown}
            // On one line beside the paperclip; a phone's box has room for
            // less (html.phone, set by FlashcardApp).
            placeholder={document.documentElement.classList.contains("phone")
              ? "Ask about a word…"
              : "Ask about a word, or add a screenshot…"}
            rows={1}
          />
          <button
            style={sending || (!input.trim() && !images.length) ? S.sendDisabled : S.send}
            onClick={() => send()}
            disabled={sending || (!input.trim() && !images.length)}
          >
            Send
          </button>
        </div>
        {dragging && (
          <div style={S.dropZone} data-tutor-drop>
            Drop the screenshot to add it to your question
          </div>
        )}
      </aside>
    </div>,
    document.body
  );
}

// The feedback form's paperclip (BetaFeedback.jsx), which adds a screenshot
// there too.
const PaperclipIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
    strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }} aria-hidden="true">
    <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
  </svg>
);

const S = {
  // pointerEvents none so that in reflow mode the app beside the panel stays
  // clickable; the scrim and panel opt themselves back in.
  wrap: { position: "fixed", inset: 0, zIndex: 1000, pointerEvents: "none" },
  // Longhands: `left` is set per render to clear the sidebar. Its move goes
  // with the sidebar's own when it is minimized or expanded.
  scrim: {
    position: "absolute",
    top: 0, right: 0, bottom: 0, left: 0,
    background: "rgba(3,22,50,0.28)",
    pointerEvents: "auto",
    transition: `opacity ${PANEL_ANIM_MS}ms ${PANEL_EASING}, left ${PANEL_ANIM_MS}ms ${PANEL_EASING}`,
  },
  panel: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: "min(460px, 100vw)",
    pointerEvents: "auto",
    background: T.color.surface,
    boxShadow: "-8px 0 32px rgba(3,22,50,0.16)",
    transition: `transform ${PANEL_ANIM_MS}ms ${PANEL_EASING}`,
    willChange: "transform",
    display: "flex",
    flexDirection: "column",
    fontFamily: T.font.sans,
  },
  head: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    padding: "20px 20px 14px",
    borderBottom: "1px solid rgba(3,22,50,0.06)",
  },
  headMain: { minWidth: 0 },
  headActions: { display: "flex", alignItems: "center", gap: 6, flexShrink: 0 },
  newChat: {
    background: "transparent",
    border: "1px solid rgba(3,22,50,0.12)",
    borderRadius: T.radius.md,
    padding: "4px 10px",
    fontSize: 11.5,
    fontWeight: 500,
    fontFamily: T.font.sans,
    color: T.color.onSurfaceVariant,
    cursor: "pointer",
  },
  srOnly: {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
  },
  title: { fontFamily: T.font.serif, fontSize: 18, fontWeight: 600, color: T.color.onSurface },
  // The card in view. Set in the serif the app uses for card content
  // everywhere else, which is what identifies it as a card without a label —
  // and a label was worse: "ON  la moitié" read as an on/off state.
  contextChip: {
    display: "block",
    marginTop: 7,
    padding: "3px 11px 4px",
    background: T.color.surfaceHigh,
    borderRadius: T.radius.full,
    fontFamily: T.font.serif,
    fontSize: 13,
    color: T.color.onSurface,
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  close: {
    background: "transparent",
    border: "none",
    fontSize: 16,
    cursor: "pointer",
    color: T.color.onSurfaceVariant,
    padding: 4,
    lineHeight: 1,
  },
  scroll: { flex: 1, overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column" },
  // Everything in the thread, pushed to the bottom of the scroller so a short
  // conversation sits just above the composer instead of stranded at the top
  // of a 1000px panel with the answer and the input box a mile apart.
  threadFoot: { marginTop: "auto", display: "flex", flexDirection: "column", gap: 14 },
  empty: { display: "flex", flexDirection: "column", gap: 8 },
  suggestion: {
    textAlign: "left",
    padding: "10px 12px",
    background: T.color.surfaceLowest,
    border: "1px solid rgba(3,22,50,0.08)",
    borderRadius: T.radius.md,
    fontSize: 12.5,
    fontFamily: T.font.sans,
    color: T.color.onSurface,
    cursor: "pointer",
  },
  userRow: { display: "flex", flexDirection: "column", alignItems: "flex-end" },
  botRow: { display: "flex", flexDirection: "column", alignItems: "flex-start" },
  // Your own question, set quietly. It used to be a dark ink pill — the app's
  // CTA treatment — which made the thing you already know shout louder than
  // the answer you came for.
  userBubble: {
    maxWidth: "85%",
    padding: "8px 13px",
    background: T.color.surfaceHigh,
    color: T.color.onSurfaceVariant,
    borderRadius: T.radius.md,
    fontSize: 13,
    lineHeight: 1.5,
    whiteSpace: "pre-wrap",
  },
  botBubble: {
    maxWidth: "92%",
    // A bubble that starts empty and fills as the stream arrives still needs
    // to occupy a line, or the caret appears in a zero-height box.
    minHeight: 20,
    padding: "10px 14px",
    background: T.color.surfaceLowest,
    color: T.color.onSurface,
    borderRadius: T.radius.md,
    fontSize: 13.5,
    lineHeight: 1.6,
    whiteSpace: "pre-wrap",
    boxShadow: T.shadow.card,
  },
  caret: { opacity: 0.45, marginLeft: 1 },
  thinking: { display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 0" },
  thinkingDot: {
    width: 5,
    height: 5,
    borderRadius: "50%",
    background: T.color.onSurfaceVariant,
    display: "inline-block",
  },
  cardList: { display: "flex", flexDirection: "column", gap: 8, marginTop: 10, width: "92%" },
  cardChip: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 12px",
    background: T.color.surfaceLow,
    border: "1px solid rgba(3,22,50,0.08)",
    borderRadius: T.radius.md,
  },
  chipMain: { flex: 1, minWidth: 0 },
  chipFront: { fontFamily: T.font.serif, fontSize: 14, fontWeight: 600, color: T.color.onSurface },
  chipBack: { fontSize: 12.5, color: T.color.onSurface, marginTop: 2 },
  // The edit inputs sit at the size and weight of the text they replace, so
  // turning editing on doesn't reflow the chip.
  chipEditFront: {
    width: "100%",
    boxSizing: "border-box",
    fontFamily: T.font.serif,
    fontSize: 14,
    fontWeight: 600,
    color: T.color.onSurface,
    padding: "3px 6px",
    background: T.color.surfaceHigh,
    border: "1px solid rgba(3,22,50,0.14)",
    borderRadius: T.radius.sm,
    outline: "none",
  },
  chipEditBack: {
    width: "100%",
    boxSizing: "border-box",
    fontFamily: T.font.sans,
    fontSize: 12.5,
    color: T.color.onSurface,
    padding: "3px 6px",
    marginTop: 3,
    background: T.color.surfaceHigh,
    border: "1px solid rgba(3,22,50,0.14)",
    borderRadius: T.radius.sm,
    outline: "none",
  },
  chipActions: {
    flexShrink: 0,
    display: "flex",
    flexDirection: "column",
    gap: 5,
    alignItems: "stretch",
  },
  chipEditToggle: {
    // Same box as the Add button above it, so the two stack as a pair rather
    // than a button with a caption drifting beneath it.
    padding: "4px 0",
    width: "100%",
    textAlign: "center",
    background: "transparent",
    color: T.color.onSurfaceVariant,
    border: "none",
    borderRadius: T.radius.md,
    fontSize: 11,
    fontWeight: 500,
    fontFamily: T.font.sans,
    cursor: "pointer",
  },
  chipMeta: { fontSize: 11, color: T.color.onSurfaceVariant, marginTop: 4, lineHeight: 1.4 },
  chipExisting: { fontSize: 11, color: T.color.onSurface, marginTop: 3, lineHeight: 1.4, fontStyle: "italic" },
  // Secondary, not the ink CTA: replacing a card you own is the less common
  // and more consequential of the two.
  chipReplace: {
    flexShrink: 0,
    padding: "7px 14px",
    background: T.color.surfaceLowest,
    color: T.color.onSurface,
    border: "1px solid rgba(3,22,50,0.2)",
    borderRadius: T.radius.md,
    fontSize: 12,
    fontWeight: 600,
    fontFamily: T.font.sans,
    cursor: "pointer",
  },
  chipAdd: {
    flexShrink: 0,
    padding: "7px 14px",
    background: T.gradient.ink,
    color: T.color.onPrimary,
    border: "none",
    borderRadius: T.radius.md,
    fontSize: 12,
    fontWeight: 600,
    fontFamily: T.font.sans,
    cursor: "pointer",
  },
  chipAdded: {
    flexShrink: 0,
    padding: "7px 14px",
    background: "transparent",
    color: T.color.onSurfaceVariant,
    border: "1px solid rgba(3,22,50,0.12)",
    borderRadius: T.radius.md,
    fontSize: 12,
    fontWeight: 500,
    fontFamily: T.font.sans,
    cursor: "default",
  },
  errorAction: {
    display: "block",
    marginTop: 8,
    padding: "6px 12px",
    background: T.gradient.ink,
    color: T.color.onPrimary,
    border: "none",
    borderRadius: T.radius.md,
    fontSize: 12,
    fontWeight: 600,
    fontFamily: T.font.sans,
    cursor: "pointer",
  },
  error: {
    margin: "0 20px 8px",
    padding: "8px 12px",
    background: T.color.errorContainer,
    color: T.color.onErrorContainer,
    borderRadius: T.radius.md,
    fontSize: 12,
  },
  // The pictures waiting above the box, each with its ✕.
  pasted: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "12px 20px 0",
    borderTop: "1px solid rgba(3,22,50,0.06)",
  },
  pastedItem: { position: "relative", flexShrink: 0 },
  pastedImage: {
    display: "block",
    width: 56,
    height: 56,
    objectFit: "cover",
    borderRadius: T.radius.sm,
    border: "1px solid rgba(3,22,50,0.1)",
  },
  pastedNote: { flex: 1, minWidth: 0, fontSize: 12.5, color: T.color.onSurfaceVariant, fontFamily: T.font.sans },
  pastedRemove: {
    position: "absolute",
    top: -7,
    right: -7,
    width: 20,
    height: 20,
    padding: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: T.color.primary,
    color: T.color.onPrimary,
    border: `2px solid ${T.color.surface}`,
    borderRadius: "50%",
    fontSize: 13,
    lineHeight: 1,
    fontFamily: T.font.sans,
    cursor: "pointer",
  },
  // The pictures in your own message, above what you typed with them.
  bubbleImages: { display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6 },
  bubbleImage: {
    display: "block",
    maxWidth: "100%",
    maxHeight: 220,
    borderRadius: T.radius.sm,
  },
  bubbleImageSmall: {
    display: "block",
    height: 96,
    maxWidth: "100%",
    objectFit: "cover",
    borderRadius: T.radius.sm,
  },
  // The paperclip, the box's height and ground so the three read as one row.
  attach: {
    width: 40,
    flexShrink: 0,
    padding: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: T.color.surfaceHigh,
    color: T.color.onSurfaceVariant,
    border: "1px solid rgba(3,22,50,0.08)",
    borderRadius: T.radius.md,
    cursor: "pointer",
  },
  // Over the panel while a screenshot is dragged across the page.
  dropZone: {
    position: "absolute",
    inset: 12,
    zIndex: 2,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    textAlign: "center",
    background: "rgba(255,255,255,0.92)",
    border: `2px dashed ${T.color.secondary}`,
    borderRadius: T.radius.lg,
    color: T.color.primary,
    fontSize: 15,
    fontWeight: 600,
    fontFamily: T.font.sans,
    pointerEvents: "none",
  },
  composer: {
    display: "flex",
    gap: 8,
    padding: "12px 20px 20px",
    borderTop: "1px solid rgba(3,22,50,0.06)",
    // stretch, not flex-end: the button takes the textarea's height rather
    // than sitting short beside it, so the two read as one control.
    alignItems: "stretch",
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: COMPOSER_MAX_HEIGHT,
    padding: "10px 12px",
    lineHeight: 1.4,
    background: T.color.surfaceHigh,
    border: "1px solid rgba(3,22,50,0.08)",
    borderRadius: T.radius.md,
    fontSize: 13.5,
    fontFamily: T.font.sans,
    color: T.color.onSurface,
    resize: "none",
    outline: "none",
  },
  send: {
    display: "flex",
    alignItems: "center",
    padding: "0 18px",
    flexShrink: 0,
    background: T.gradient.ink,
    color: T.color.onPrimary,
    border: "none",
    borderRadius: T.radius.md,
    fontSize: 13,
    fontWeight: 600,
    fontFamily: T.font.sans,
    cursor: "pointer",
  },
  sendDisabled: {
    display: "flex",
    alignItems: "center",
    padding: "0 18px",
    flexShrink: 0,
    background: T.color.surfaceHighest,
    color: T.color.onSurfaceVariant,
    border: "none",
    borderRadius: T.radius.md,
    fontSize: 13,
    fontWeight: 600,
    fontFamily: T.font.sans,
    cursor: "default",
  },
};
