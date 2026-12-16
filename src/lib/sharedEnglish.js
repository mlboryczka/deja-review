// French or Spanish words that share an English word, asked English side up.
//
// Two cards can show the same English: "mostrar" and "enseñar" both asked
// "to show", and "travailler" and "bosser" are both "to work". Each card took
// only its own word, so a right answer was marked wrong. The owner,
// 2026-12-16: "the spanish cards should also be combined when there are two
// or more spanish words for an english word. just as we have done for vice
// versa", and the same day, asked about French: "Yes, do it for French".
//
// So, when a card is asked from English:
//   1. Every word the deck has for the English on screen is right, and the
//      answer side lists them, numbered, as the English meanings of one word
//      are (lib/cardText.js).
//   2. Cards whose question is the same are one question, asked once. The
//      card answered last carries its schedule; the others are only asked
//      the other way up while it does (`askedAs`, read by lib/directions.js).
//      Nothing is written to them, so no progress is lost or moved.
//
// Judged by what the card shows (owner, 2026-12-09). A Spanish card shows the
// first wording of each meaning. A French card shows every wording, so
// another word has to carry them all: "to waste" alone doesn't answer
// "to spoil; to waste". Or it has to mean nothing else: "finir" = "to finish"
// answers "to finish / to end", while "rentrer" = "to return, to go home"
// doesn't answer "to return / to give back", which is "rendre".
//
// A note in brackets that narrows the meaning is part of the question: "to
// know (a fact)" is saber alone, "to work (informal)" is bosser alone, and
// "Where is your dad? (tú)" never takes the usted card. A note that only says
// which word is wanted, "(not volver)" or "(with beber)", was there because
// the other word used to be marked wrong. On a word it isn't needed once both
// are right, and isn't shown. On a sentence it says what is being practised,
// so it stays and the card keeps its one answer.
//
// How the cards themselves should be written, so that this works for a new
// one, is api/_lib/cardRules.js.
//
// Pure: no React, no Supabase. `spanish` says which language the cards are.

import { MEANING_SEPARATOR, cleanEnglishPrompt, firstAnswer, meaningsOf } from "./cardText.js";
import { isTwoWay, sideOf } from "./directions.js";

const NOTE = /\s*\(([^()]*)\)\s*$/;
// "(not volver)", "(with on)", "(never with pour)", "(two words)": a note about
// the word wanted. "(not on time)", "(with a number)": about the meaning.
const POINTS_AT_WORD = /^(not|never|no|with)\s(?!(the|an?|on time|each|it|your|both|some\w*|people)\b)|^(one|two|three) words?$/i;
// The ways a note says a word is informal, which are one thing.
const INFORMAL = /^((very )?informal|slang|casual|colloquial|fam|familiar)$/;

const tidy = (s) => String(s || "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/\.$/, "").trim();
const partsOfNote = (note) => String(note || "").split(",").map((p) => p.trim()).filter(Boolean);
const meaningNotes = (note) => partsOfNote(note).filter((p) => !POINTS_AT_WORD.test(p)).map((p) => tidy(p).replace(INFORMAL, "informal"));
const pointsAtWord = (note) => partsOfNote(note).some((p) => POINTS_AT_WORD.test(p));
// Whether a card's English has such a note, which no new card should
// (api/_lib/cardRules.js, "which-meaning").
export const namesAWord = (english) => [...String(english || "").matchAll(/\(([^()]*)\)/g)].some((m) => pointsAtWord(m[1]));
// "to come back", "actually": a word. "How are you?", "He wears a blue shirt": not.
const isWord = (text) => /^to /.test(text) || (text.split(" ").length <= 2);
// "ir", "quitar", "acordarse de", "se souvenir", but not "para llevar", which
// is "to go" too.
const isVerb = (front, spanish) => {
  const first = tidy(front).replace(/^(ne pas |se |s')/, "").split(" ")[0];
  return (spanish ? /^\p{L}*(ar|er|ir|ír)(se)?$/u : /^\p{L}+(er|ir|ïr|re)$/u).test(first);
};

// One English wording: its text, the notes that narrow it, and whether it
// must keep its one answer.
function readWording(wording, sharedNote = "") {
  const own = String(wording).match(NOTE);
  const note = own ? own[1] : sharedNote;
  const text = tidy(own ? String(wording).replace(NOTE, "") : wording);
  return { text, notes: meaningNotes(note), fixed: pointsAtWord(note) && !isWord(text) };
}

// The wordings of one meaning. " / " separates them, and on a French card so
// do ";" and ",", as they do when it is marked: "to manage, to handle". Not in
// a sentence, whose comma is its own: "Well, that's it".
const OUTSIDE_BRACKETS = /\s*[;,]\s*(?![^()]*\))/;
const isShort = (w) => w.split(" ").length < 4 && w.length < 20;
function wordingsOf(meaning, card, spanish) {
  const list = meaning.split(" / ").map((w) => w.trim()).filter(Boolean);
  if (spanish || /[,;→]/.test(card.f.replace(/\([^()]*\)/g, ""))) return list;
  return list.flatMap((w) => {
    const parts = w.split(OUTSIDE_BRACKETS).filter(Boolean);
    return parts.length > 1 && parts.every(isShort) ? parts : [w];
  });
}

function readCard(card, spanish) {
  const meanings = meaningsOf(cleanEnglishPrompt(card.b));
  const noun = /^((une?|les?|la|des|el|los|las|un[ao]s?)\s|l')/.test(tidy(card.f)) && !/[?!]/.test(card.f) && tidy(card.f).split(" ").length <= 4;
  const read = (m) => {
    const wordings = wordingsOf(m, card, spanish);
    const last = wordings[wordings.length - 1]?.match(NOTE)?.[1] || "";
    return wordings.map((w) => ({ ...readWording(w, last), noun }));
  };
  return {
    card,
    verb: isVerb(card.f, spanish),
    length: longestForm(card.f),
    // What the question shows: in Spanish the first wording of each meaning,
    // in French every wording.
    asked: spanish ? meanings.map((m) => ({ ...readWording(firstAnswer(m)), noun })) : meanings.flatMap(read),
    // Everything the card says its word means.
    means: meanings.flatMap(read),
    // The card's one meaning as " / " lists its wordings, when that is all it
    // has. Not a ";" or "," list: on older cards those can be two meanings.
    only: !spanish && meanings.length === 1 && !/[;,]/.test(meanings[0].replace(/\([^()]*\)/g, "")) ? read(meanings[0]) : null,
  };
}

// A front far longer than the English is a phrase whose card lists a piece of
// its English: "pour avoir un bruit de fond" = "because of / due to background
// noise" isn't a way to say "because of".
const longestForm = (front) => Math.max(...String(front).replace(/\([^()]*\)/g, "").split(/[\/=,;]/).map((f) => tidy(f).split(" ").length));
const tooLongFor = (entry, text) => entry.length > text.split(" ").length + 3;

const bothVerbsOrNot = (a, b, text) => !/^to /.test(text) || a.verb === b.verb;

// Whether a wording `m` of another card says what the question's `q` does,
// with every note the question has. Two nouns, each with its article, are the
// same English whichever article it has: "une bagnole" = "car (informal)" is
// "une voiture" = "a car". Only nouns: "the light" is la lumière, and "light"
// léger. Only without a note of its own, which says it is one thing the word
// can be: "a cold (illness)", un rhume, isn't "the cold", le froid.
const ARTICLE = /^(a|an|the) /;
const bare = (text) => text.replace(ARTICLE, "");
const sameNoun = (m, q) => m.noun && q.noun && bare(m.text) === bare(q.text) &&
  m.notes.every((n) => n === "informal" || q.notes.includes(n));
const fits = (m, q) => (m.text === q.text || sameNoun(m, q)) && q.notes.every((n) => m.notes.includes(n));
const meansNothingElse = (other, entry) =>
  !!other.only && !!entry.only && fits(other.only[0], entry.only[0]) &&
  other.only.every((m) => entry.only.some((q) => fits(m, q) && m.notes.length === q.notes.length));
// Whether `other`'s word answers the question `entry` shows: it says
// everything the question does, or means nothing else.
const answers = (other, entry) =>
  entry.asked.length > 0 &&
  entry.asked.every((q) => !q.fixed && !tooLongFor(other, q.text) && bothVerbsOrNot(other, entry, q.text)) &&
  (entry.asked.every((q) => other.means.some((m) => fits(m, q))) || meansNothingElse(other, entry));

// The same for two cards exactly when their questions are the same.
const questionOf = (entry) =>
  entry.asked.length === 0 || entry.asked.some((q) => q.fixed)
    ? null
    : entry.asked.map((q) => `${q.text}|${[...q.notes].sort().join(",")}|${/^to /.test(q.text) && entry.verb ? "v" : ""}`).sort().join("||");

// The deck's words by the English they carry. `othersFor(card)` is the other
// cards whose word is right for this card's question, oldest first.
export function sharedEnglish(cards, { spanish = false } = {}) {
  const byText = new Map();
  for (const card of cards || []) {
    if (!isTwoWay(card) || !card.f || !card.b) continue;
    const entry = readCard(card, spanish);
    for (const text of new Set(entry.means.map((m) => bare(m.text)))) {
      if (!byText.has(text)) byText.set(text, []);
      byText.get(text).push(entry);
    }
  }
  const othersFor = (card) => {
    if (!card || !isTwoWay(card)) return [];
    const entry = readCard(card, spanish);
    const first = bare(entry.asked[0]?.text || "");
    return (byText.get(first) || [])
      .filter((o) => o.card.row_id !== card.row_id && tidy(o.card.f) !== tidy(card.f) && answers(o, entry))
      .map((o) => o.card)
      .sort((a, b) => (a.row_id ?? 0) - (b.row_id ?? 0));
  };
  return { othersFor };
}

// The card as it is shown and marked English side up, with the other cards
// its question takes: every word as a meaning of its own, and the
// English without the note that ruled the others out.
export function asOneCard(card, others) {
  if (!others?.length) return card;
  return {
    ...card,
    f: [card.f, ...others.map((o) => o.f)].join(MEANING_SEPARATOR),
    b: String(card.b).replace(/\s*\(([^()]*)\)/g, (whole, note) => {
      if (!pointsAtWord(note)) return whole;
      const kept = partsOfNote(note).filter((p) => !POINTS_AT_WORD.test(p));
      return kept.length ? ` (${kept.join(", ")})` : "";
    }),
  };
}

// The cards given, with `askedAs` on each one whose English question another
// of them asks: the row id of the card that does. That is the one answered
// most recently from English, else the oldest. A list without the other card
// (one lesson's, say) asks this one itself.
export function askedOnce(cards, { spanish = false } = {}) {
  const groups = new Map();
  for (const card of cards || []) {
    if (!isTwoWay(card) || !card.f || !card.b) continue;
    const q = questionOf(readCard(card, spanish));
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
