// The owner's French deck, for the cards proposed from an Instagram video
// they saved (scripts/instagram-saves.mjs; the plan is in instagramSaves.mjs):
// which of the cards they already have, and adding the ones they approved.
//
// A card is added the way "Add to my cards" under a podcast passage adds one
// (api/_lib/podcasts.js): compared with every card they have by the app's own
// rule (src/lib/cardMatch.js), new cards only, and written so that a card
// already there is never changed. Nothing is added that the owner didn't
// approve, and nothing on a guess: a near look-alike that can't be settled
// waits.
//
// One difference from the notes: a phrase from a video is one card, even with
// a comma in it. The notes' rule reads "frapper, taper" as two words on one
// card, and would read "Ouais, c'est ça" the same way (and ask Claude whether
// it is the card "ouais"). So a phrase that rule would take apart never goes
// to it: it is a card the owner has when the same French, commas and capitals
// aside, is in the deck, and a new card when it isn't. The run writes one
// card for each word or phrase, never a list of words on one card
// (instagramSaves.mjs, tidyCards).

import { readDeck, notesTables } from "../../api/_lib/notesReading.js";
import { matchNewCards } from "../../src/lib/cardMatch.js";
import { cleanFrenchPrompt } from "../../src/lib/cardText.js";
import { listParts } from "../../src/lib/sameCard.js";
import { bareFrench } from "./instagramSaves.mjs";

export const SOURCE_PREFIX = "instagram:";
export const sourceOf = (code) => `${SOURCE_PREFIX}${code}`;

const same = (a, b) => bareFrench(a) === bareFrench(b);
const haveOrRemoved = (row) => (row?.archived_reason === "removed" ? "removed" : "have");

// What each card is beside the deck: [{ card, is, row?, insert?, of?, near? }],
// in the order given. `is`:
//   have     the owner has it, in study or archived (`row`)
//   removed  they had it and removed it themselves (`row`); it stays out
//   new      a card to add (`insert`: its French may have gained a label in
//            brackets when the deck has another card with the same French)
//   repeat   the same card as an earlier one of this list (`of`)
//   wait     a near look-alike of a card they have (`near`), not settled
async function beside({ deck, cards, code, ask }) {
  const incoming = cards.map((c) => ({
    front: cleanFrenchPrompt(c.front, c.back), back: c.back, category: c.category || "V", dates: [], source: sourceOf(code),
  }));
  // The same French twice on one list is one card, decided once.
  const firstWith = new Map(), repeatOf = new Map();
  for (const c of incoming) {
    const k = bareFrench(c.front);
    if (firstWith.has(k)) repeatOf.set(c, firstWith.get(k)); else firstWith.set(k, c);
  }
  const fresh = incoming.filter((c) => !repeatOf.has(c));

  // A phrase the notes' rule would take apart is decided whole, here. So is a
  // phrase of several words that differs from a card in the deck only by its
  // commas or capitals ("Ouais c'est ça" beside "Ouais, c'est ça"): it is that
  // card. A single word is left to the notes' rule, which can tell two
  // meanings of one spelling apart.
  const whole = (card) => {
    const row = deck.find((r) => same(r.front, card.front));
    return row ? { card, is: haveOrRemoved(row), row } : { card, is: "new", insert: card };
  };
  const respelt = (c) => /\s/.test(c.front) && deck.some((r) => r.front !== c.front && same(r.front, c.front));
  const apart = new Set(fresh.filter((c) => listParts(c).length >= 2 || respelt(c)));

  const { decisions, asked, askError } = await matchNewCards({
    incoming: fresh.filter((c) => !apart.has(c)), deck, ask, language: "fr", labelSenses: true,
  });
  const decided = new Map();
  for (const card of fresh) {
    if (apart.has(card)) { decided.set(card, whole(card)); continue; }
    const mine = decisions.filter((d) => (d.card?.from || d.card) === card);
    const d = mine.length === 1 && mine[0].card === card ? mine[0] : null;
    if (!d) decided.set(card, whole(card));
    else if (d.action === "join") decided.set(card, { card, is: haveOrRemoved(d.row), row: d.row });
    else if (d.action === "insert") decided.set(card, { card, is: "new", insert: d.insert });
    else if (d.action === "join-new") decided.set(card, { card, is: "repeat", insert: d.insert });
    // The card it looks like: the deck's card it was asked about.
    else decided.set(card, { card, is: "wait", near: (asked || []).find((p) => p.b === card && p.aRow)?.aRow || null });
  }
  // The app's rule can also call a card the same as another new card of this
  // list: it repeats the card whose insert it shares.
  for (const o of decided.values()) {
    if (o.is === "repeat" && !o.of) o.of = [...decided.values()].find((x) => x.is === "new" && x.insert === o.insert)?.card || null;
  }
  const out = incoming.map((card) => decided.get(card) || { card, is: "repeat", of: repeatOf.get(card) });
  return { out, decided, askError };
}

// Read only. For each proposed card: "have", "removed", "new" or "unsure"
// (a near look-alike, settled only when the card is added), and the card it
// is, or looks like.
export async function checkAgainstDeck({ db, userId, cards, code }) {
  const { rows } = await readDeck(db, userId, "fr");
  const unasked = () => Promise.reject(new Error("not asked while only looking"));
  const { out, decided } = await beside({ deck: rows, cards, code, ask: unasked });
  return out.map((o) => {
    const real = o.is === "repeat" && o.of ? decided.get(o.of) || o : o;
    const row = real.row || real.near || null;
    return {
      have: real.is === "wait" ? "unsure" : real.is === "repeat" ? "new" : real.is,
      like: row ? `${row.front} = ${row.back}` : null,
    };
  });
}

// Adds the approved cards of one video to the owner's French deck.
//   cards: the approved ones, each { front, back, category }
//   ask:   Claude's same-card question (api/_lib/sameCardQuestion.js), asked
//          only about a near look-alike; when it can't be asked, that card
//          waits and the others are still added
// Resolves to one result per card, in order:
//   { front, result: "added" | "have" | "removed" | "wait", as? }
// "added" means the card is in the deck because of this video: written now,
// or written by an earlier try of the same approval that was cut off. `as` is
// the French the card was written with, when it gained a label.
export async function addApproved({ db, userId, cards, code, ask }) {
  if (!userId) throw new Error("No account to add the cards to.");
  const { rows } = await readDeck(db, userId, "fr");
  const { out, decided, askError } = await beside({ deck: rows, cards, code, ask });

  const inserts = [];
  for (const o of decided.values()) if (o.is === "new" && !inserts.includes(o.insert)) inserts.push(o.insert);
  let written = [];
  if (inserts.length) {
    const payload = inserts.map((c) => ({
      user_id: userId, front: c.front, back: c.back, category: c.category || "V", dates: [], source: sourceOf(code),
    }));
    // A French side written by something else since the deck was read is left
    // as it is: inserts only, never an update.
    const { data, error } = await db.from(notesTables("fr").cards)
      .upsert(payload, { onConflict: "user_id,front", ignoreDuplicates: true }).select();
    if (error) throw new Error(`Couldn't add the cards: ${error.message || error.code || error}`);
    written = data || [];
  }

  const resultOf = (o) => {
    const front = o.card.front;
    if (o.is === "wait") return { front, result: "wait" };
    if (o.is === "removed") return { front, result: "removed", as: o.row?.front };
    if (o.is === "have") return { front, result: o.row?.source === sourceOf(code) ? "added" : "have", as: o.row?.front };
    const as = o.insert.front;
    return { front, result: written.some((w) => w.front === as) ? "added" : "have", ...(as !== front ? { as } : null) };
  };
  const results = out.map((o) => {
    if (o.is !== "repeat") return resultOf(o);
    const first = o.of ? decided.get(o.of) : null;
    return first && first.is !== "repeat" ? { ...resultOf(first), front: o.card.front } : { front: o.card.front, result: "have" };
  });
  return { results, askError: askError ? String(askError.message || askError) : null };
}
