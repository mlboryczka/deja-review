// Spanish words that share an English word (src/lib/sharedEnglish.js).
// The owner, 2026-12-16 (feedback #74 and #75): "the spanish cards should also
// be combined when there are two or more spanish words for an english word.
// just as we have done for vice versa".
//
// What must hold, in plain words:
//   - a card asked from English takes every Spanish word the deck has for the
//     English on screen, and shows them numbered;
//   - a note that narrows the meaning still rules the other words out;
//   - two cards with one question are asked it once, by the one answered last;
//   - nothing a card has saved changes, and French is left alone.

import { checker } from "../check.mjs";
import { sharedEnglish, asOneCard, askedOnce } from "../../src/lib/sharedEnglish.js";
import { shownPrompt, firstAnswer } from "../../src/lib/cardText.js";
import { buildSession } from "../../src/lib/sessionQueue.js";
import { rememberedChance } from "../../src/lib/progress.js";
import leccion4 from "../../src/data/lessons/es/leccion4.js";
import leccion73 from "../../src/data/lessons/es/leccion7-3.js";

const ck = checker();
const DAY = 86400000, now = new Date("2026-12-16T15:00:00Z").getTime();
let id = 0;
const card = (f, b, more = {}) => ({ row_id: ++id, id: f, f, b, cat: "vocab", dates: [], fsrs_state: 0, en_fsrs_state: 0, ...more });
const asked = (daysAgo, due = -1) => ({
  en_fsrs_state: 2, en_reps: 3, en_stability: 5, en_difficulty: 5, en_last_answer_correct: true,
  en_last_review: new Date(now - daysAgo * DAY).toISOString(), en_next_due_at: new Date(now + due * DAY).toISOString(),
});
const shown = (deck, f) => {
  const c = deck.find((x) => x.f === f);
  const one = asOneCard(c, sharedEnglish(deck).othersFor(c));
  return `${shownPrompt({ direction: "en", french: one.f, english: one.b, spanish: true })} = ${firstAnswer(one.f)}`;
};

// The owner's two examples, with the lesson cards as they are now.
const lesson = (l, f) => l.cards.find(([front]) => front === f);
const show = card("enseñar", lesson(leccion4, "enseñar")[1]), so = card("entonces", lesson(leccion73, "entonces")[1]);
const deck = [card("mostrar", "to show"), show, card("así que", "so"), so];
ck("to show is mostrar or enseñar, both shown", shown(deck, "mostrar") === "to show = (1) mostrar\n(2) enseñar", shown(deck, "mostrar"));
ck("so is así que or entonces, both shown", shown(deck, "así que") === "so = (1) así que\n(2) entonces", shown(deck, "así que"));
ck("enseñar's own card asks both its meanings, which only enseñar has",
   shown(deck, "enseñar") === "(1) to show\n(2) to teach = enseñar", shown(deck, "enseñar"));
ck("entonces' own card asks both its meanings, which only entonces has",
   shown(deck, "entonces") === "(1) so\n(2) then = entonces", shown(deck, "entonces"));

// Notes.
const notes = [
  card("saber", "to know (a fact) / to know how to"), card("conocer", "to know (a person or place)"),
  card("volver", "to come back / to return (not regresar)"), card("regresar", "to go back / to come back / to return (not volver)"),
  card("¿Dónde está tu papá?", "Where is your dad? (tú)", { cat: "expr" }), card("¿Dónde está su papá?", "Where is your dad? (usted)", { cat: "expr" }),
  card("Me acuerdo de nuestra cita", "I remember our date (with acordarse)", { cat: "expr" }), card("Recuerdo nuestra cita", "I remember our date", { cat: "expr" }),
  card("ir", "to go"), card("para llevar", "to take away / to go / takeout"), card("quitar", "to remove / to take away"),
  card("cambiar", "to change"), card("el cambio", "the change"),
];
ck("a note that narrows the meaning keeps the other word out", shown(notes, "saber") === "to know (a fact) = saber", shown(notes, "saber"));
ck("tú and usted stay apart", shown(notes, "¿Dónde está tu papá?") === "Where is your dad? (tú) = ¿Dónde está tu papá?");
ck("(not regresar) goes once regresar is right too", shown(notes, "volver") === "to come back = (1) volver\n(2) regresar", shown(notes, "volver"));
ck("(not volver) stays where volver isn't the card's answer", shown(notes, "regresar") === "to go back (not volver) = regresar", shown(notes, "regresar"));
ck("a sentence practising one verb keeps its one answer",
   shown(notes, "Me acuerdo de nuestra cita") === "I remember our date (with acordarse) = Me acuerdo de nuestra cita");
ck("to go isn't takeout, and a noun isn't a verb",
   shown(notes, "ir") === "to go = ir" && shown(notes, "para llevar") === "to take away = para llevar" && shown(notes, "cambiar") === "to change = cambiar");

// One question, asked once.
const twice = [card("afuera", "outside", asked(9)), card("fuera", "outside / out", asked(2)), card("mesa", "table", asked(5)), card("nieve", "snow", { cat: "gram" })];
const before = JSON.stringify(twice);
const once = askedOnce(twice);
ck("of two cards that ask outside, the one answered last asks it", once[0].askedAs === twice[1].row_id && once[1].askedAs == null && once[2].askedAs == null);
ck("and the cards themselves aren't changed", JSON.stringify(twice) === before);
const deal = (cards) => buildSession(cards, { now, direction: "en", target: 50 }).queue.filter((c) => c.shownDir === "en").map((c) => c.f).sort().join();
ck("a set asks outside once, not twice", deal(twice) === "afuera,fuera,mesa" && deal(once) === "fuera,mesa", deal(once));
ck("the other card is still asked Spanish side up",
   buildSession(once, { now, direction: "fr", target: 50 }).queue.some((c) => c.f === "afuera" && c.shownDir === "fr"));
ck("alone, as in its own lesson, it asks outside itself", deal(askedOnce([twice[0]])) === "afuera");
const known = { fsrs_state: 2, stability: 50, difficulty: 5, last_review: new Date(now - DAY).toISOString() };
ck("Stats counts it as remembered from its Spanish side alone",
   rememberedChance({ ...card("cien", "one hundred", known), askedAs: 1 }, now) > 0.9 && rememberedChance(card("cien", "one hundred", known), now) === 0);
ck("a deck with nothing shared comes back as it was", (() => { const d = [card("mesa", "table"), card("silla", "chair")]; return askedOnce(d) === d; })());

ck.done();
