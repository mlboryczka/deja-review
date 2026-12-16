// Spanish words that share an English word, asked English side up.
//
// Two cards can show the same English: "mostrar" and "enseñar" both asked
// "to show", and "así que" and "entonces" both mean "so". Each card took only
// its own word, so a right answer was marked wrong. The owner, 2026-12-16:
// "the spanish cards should also be combined when there are two or more
// spanish words for an english word. just as we have done for vice versa".
//
// So, when a Spanish card is asked from English:
//   1. Every Spanish word the deck has for the English on screen is right,
//      and the answer side lists them, numbered, as the English meanings of
//      one Spanish word are (lib/cardText.js firstAnswer).
//   2. Cards whose question is the same are one question, asked once. The
//      card answered last carries its schedule; the others are only asked
//      Spanish side up while it does (`askedAs`, read by lib/directions.js).
//      Nothing is written to them, so no progress is lost or moved.
//
// Judged by what the card shows (owner, 2026-12-09). A note in brackets that
// narrows the meaning is part of the question: "to know (a fact)" is saber
// alone, "Where is your dad? (tú)" never takes the usted card. A note that
// only says which Spanish word is wanted, "(not volver)" or "(with beber)",
// was there because the other word used to be marked wrong. On a word it
// isn't needed once both are right, and isn't shown. On a sentence it says
// what is being practised, so it stays and the card keeps its one answer.
//
// Pure: no React, no Supabase. Spanish only, as the owner asked.

import { MEANING_SEPARATOR, cleanEnglishPrompt, firstAnswer, meaningsOf } from "./cardText.js";
import { isTwoWay, sideOf } from "./directions.js";

const NOTE = /\s*\(([^()]*)\)\s*$/;
const POINTS_AT_SPANISH = /^(not|with)\s|^one word$/i;

const tidy = (s) => String(s || "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/\.$/, "").trim();
const partsOfNote = (note) => String(note || "").split(",").map((p) => p.trim()).filter(Boolean);
const meaningNote = (note) => tidy(partsOfNote(note).filter((p) => !POINTS_AT_SPANISH.test(p)).join(", "));
const pointsAtSpanish = (note) => partsOfNote(note).some((p) => POINTS_AT_SPANISH.test(p));
// "to come back", "actually": a word. "How are you?", "He wears a blue shirt": not.
const isWord = (text) => /^to /.test(text) || (text.split(" ").length <= 2);
// "ir", "quitar", "acordarse de", but not "para llevar", which is "to go" too.
const isVerb = (spanish) => /^\p{L}*(ar|er|ir|ír)(se)?$/iu.test(tidy(spanish).split(" ")[0]);

// One English wording: its text, the note that narrows it, and whether it
// must keep its one Spanish answer.
function readWording(wording, sharedNote = "") {
  const own = String(wording).match(NOTE);
  const note = own ? own[1] : sharedNote;
  const text = tidy(own ? String(wording).replace(NOTE, "") : wording);
  return { text, note: meaningNote(note), fixed: pointsAtSpanish(note) && !isWord(text) };
}

function readCard(card) {
  const meanings = meaningsOf(cleanEnglishPrompt(card.b));
  return {
    card,
    verb: isVerb(card.f),
    // What the question shows: the first wording of each meaning.
    asked: meanings.map((m) => readWording(firstAnswer(m))),
    // Everything the card says its Spanish means.
    means: meanings.flatMap((m) => {
      const wordings = m.split(" / ").map((w) => w.trim()).filter(Boolean);
      const last = wordings[wordings.length - 1]?.match(NOTE)?.[1] || "";
      return wordings.map((w) => readWording(w, last));
    }),
  };
}

const bothVerbsOrNot = (a, b, text) => !/^to /.test(text) || a.verb === b.verb;

// Whether `other`'s Spanish answers the question `entry` shows: all of its
// meanings, each with the same note where the question has one.
const answers = (other, entry) =>
  entry.asked.length > 0 &&
  entry.asked.every((q) => !q.fixed && bothVerbsOrNot(other, entry, q.text) &&
    other.means.some((m) => m.text === q.text && (!q.note || m.note === q.note)));

// The same for two cards exactly when their questions are the same.
const questionOf = (entry) =>
  entry.asked.length === 0 || entry.asked.some((q) => q.fixed)
    ? null
    : entry.asked.map((q) => `${q.text}|${q.note}|${/^to /.test(q.text) && entry.verb ? "v" : ""}`).join("||");

// The deck's words by the English they carry. `othersFor(card)` is the other
// cards whose Spanish is right for this card's question, oldest first.
export function sharedEnglish(cards) {
  const byText = new Map();
  for (const card of cards || []) {
    if (!isTwoWay(card) || !card.f || !card.b) continue;
    const entry = readCard(card);
    for (const text of new Set(entry.means.map((m) => m.text))) {
      if (!byText.has(text)) byText.set(text, []);
      byText.get(text).push(entry);
    }
  }
  const othersFor = (card) => {
    if (!card || !isTwoWay(card)) return [];
    const entry = readCard(card);
    const first = entry.asked[0]?.text;
    return (byText.get(first) || [])
      .filter((o) => o.card.row_id !== card.row_id && tidy(o.card.f) !== tidy(card.f) && answers(o, entry))
      .map((o) => o.card)
      .sort((a, b) => (a.row_id ?? 0) - (b.row_id ?? 0));
  };
  return { othersFor };
}

// The card as it is shown and marked English side up, with the other cards
// its question takes: every Spanish word as a meaning of its own, and the
// English without the note that ruled the others out.
export function asOneCard(card, others) {
  if (!others?.length) return card;
  return {
    ...card,
    f: [card.f, ...others.map((o) => o.f)].join(MEANING_SEPARATOR),
    b: String(card.b).replace(/\s*\(([^()]*)\)/g, (whole, note) => {
      if (!pointsAtSpanish(note)) return whole;
      const kept = partsOfNote(note).filter((p) => !POINTS_AT_SPANISH.test(p));
      return kept.length ? ` (${kept.join(", ")})` : "";
    }),
  };
}

// The cards given, with `askedAs` on each one whose English question another
// of them asks: the row id of the card that does. That is the one answered
// most recently from English, else the oldest. A list without the other card
// (one lesson's, say) asks this one itself.
export function askedOnce(cards) {
  const groups = new Map();
  for (const card of cards || []) {
    if (!isTwoWay(card) || !card.f || !card.b) continue;
    const q = questionOf(readCard(card));
    if (!q) continue;
    if (!groups.has(q)) groups.set(q, []);
    groups.get(q).push(card);
  }
  const askedAs = new Map();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const last = (c) => Date.parse(sideOf(c, "en").last_review ?? "") || 0;
    const [lead, ...rest] = [...group].sort((a, b) => last(b) - last(a) || (a.row_id ?? 0) - (b.row_id ?? 0));
    for (const c of rest) askedAs.set(c.row_id, lead.row_id);
  }
  return askedAs.size ? cards.map((c) => (askedAs.has(c.row_id) ? { ...c, askedAs: askedAs.get(c.row_id) } : c)) : cards;
}
