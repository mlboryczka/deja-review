// Code review of 3 December 2026, first fixes. No browser, no database, no
// Claude call.
import { checker } from "../check.mjs";
import { placedForms } from "../../api/parse-cahier.js";
import { drillAlternates } from "../../src/lib/cardInstruction.js";
import { itemRejected, itemAccepted, decidedSays, lineRejected, cardAlternates, REJECTED } from "../../src/lib/answerDecisions.js";
import { SPANISH_MARKING as S, findItem } from "../../src/lib/exerciseMarking.js";
import { EXERCISES_BY_ID } from "../../src/data/exercises/es/index.js";

const ck = checker();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// A conjugation table's forms go to their own persons, not to their place.
ck("an imperative's three forms are tu, nous and vous", same(placedForms(["finis", "finissons", "finissez"], "impératif"), [[1, "finis"], [3, "finissons"], [4, "finissez"]]));
ck("an imperative given in six places keeps its three", same(placedForms([null, "finis", null, "finissons", "finissez", null], "impératif"), [[1, "finis"], [3, "finissons"], [4, "finissez"]]));
ck("a part of a table goes by its pronouns", same(placedForms(["nous vivons", "vous vivez", "ils vivent"], "présent").map(([i]) => i), [3, 4, 5]));
ck("a full table keeps its order", same(placedForms(["je vis", "tu vis", "il vit", "nous vivons", "vous vivez", "ils vivent"], "présent").map(([i]) => i), [0, 1, 2, 3, 4, 5]));
ck("a full table with no pronouns is trusted by place", placedForms(["vis", "vis", "vit", "vivons", "vivez", "vivent"], "présent").length === 6);
ck("a part of a table with no pronouns makes no drills", placedForms(["vis", "vis", "vit"], "présent").length === 0);
ck("a subjunctive's que is read past", same(placedForms(["que j’aille", "que tu ailles", "qu’il aille", null, null, "qu’elles aillent"], "subjonctif").map(([i]) => i), [0, 1, 2, 5]));

// "je" before a sounded h.
ck("je hais, not j'hais", same(drillAlternates("haïr → je", "hais"), ["je hais"]));
ck("j'habite still", same(drillAlternates("habiter → je", "habite"), ["j'habite"]));
ck("j'irai still", same(drillAlternates("aller (futur) → je", "irai"), ["j'irai"]));

// The owner's "wrong for every student", whatever the punctuation.
const items = { k: [{ key: "yo tabmién", answer: "yo tabmién", says: "reject" }, { key: "ok", answer: "Ok", says: "accept" }] };
ck("a rejected line with a full stop is still rejected", itemRejected(items, "k", "Yo tabmién."));
ck("another line is not", !itemRejected(items, "k", "yo también"));
ck("an accepted line with marks is still accepted", decidedSays(items.k, "¡OK!") === "accept");
ck("a student's own accepted line the owner rejected goes, punctuated or not", same([...itemAccepted(new Set(["Yo tabmién!", "otro"]), items, "k")], ["otro", "Ok"]));
const cards = { "7:en": [{ key: "la mapa", answer: "la mapa", back: "the map", says: "reject" }] };
ck("the same for a card's accepted answers", same(cardAlternates(["La mapa.", "el plano"], cards, { id: 7, shownDir: "en", b: "the map" }), ["el plano"]));

// A Wrong the owner's decision made stays Wrong after a reload.
const key = "leccion2/4/16";
const item = findItem(EXERCISES_BY_ID, key)?.item;
const stored = { key, typed: S.typedText(item, "yo tabmién"), verdict: "wrong", markedBy: "key" };
ck("the key alone calls the line Almost", S.markByKey(item, "yo tabmién")?.verdict === "almost");
// The press can raise a verdict, never lower one (owner, 2026-12-21): a refused
// typo stays Almost, and only an answer the key can't settle is Wrong by it.
ck("a refused typo stays Almost, live and after a reload",
   S.markedNow(item, stored).verdict === "almost" && S.settled(item, "yo tabmién", { rejected: true })?.verdict === "almost");
ck("a line nobody rejected still is", S.markedNow(item, stored).verdict === "almost");
ck("lineRejected reads the carried map", lineRejected({ [REJECTED]: { [key]: ["yo tabmién"] } }, key, "Yo tabmién!") && !lineRejected({}, key, "yo tabmién"));

// The browser's copy of the deck: field names once, each card a list of values.
const { packCards, unpackCards } = await import("../../src/lib/deckCopy.js");
const deck = [
  { f: "le port", b: "the port", dates: ["2026-10-01"], freq: 1, row_id: 7, flagged: false, stability: null, last_answer_correct: false, lapses: 0, next_due_at: "2026-12-04T10:00:00Z" },
  { f: "la porte", b: "the door", dates: [], freq: 0, row_id: 8, flagged: true, stability: 3.5, last_answer_correct: null, lapses: 2, next_due_at: null },
];
ck("the packed deck reads back the same, field for field", JSON.stringify(unpackCards(JSON.parse(JSON.stringify(packCards(deck))))) === JSON.stringify(deck));
ck("and is smaller than the cards written as objects", JSON.stringify(packCards([...deck, ...deck, ...deck])).length < JSON.stringify([...deck, ...deck, ...deck]).length);
ck("a copy that isn't packed is not read", unpackCards(deck) === null && unpackCards(null) === null);

// Lesson tests and switches are saved over the account's copy, lesson by lesson.
const { mergedOver } = await import("../../src/lib/lessonChoice.js");
const passedElsewhere = { leccion1: { result: { passed: true } }, leccion2: { result: { passed: false } } };
const thisPage = { leccion2: { result: { passed: true } }, leccion3: { test: { items: [] } } };
const saved = mergedOver(passedElsewhere, thisPage, ["leccion2", "leccion3"]);
ck("a test passed on another computer stays when this page saves an older copy", saved.leccion1?.result?.passed === true);
ck("the lessons this page changed are written", saved.leccion2.result.passed === true && !!saved.leccion3);
ck("a lesson this page didn't change keeps the account's value", mergedOver(passedElsewhere, { leccion2: { result: { passed: true } } }, []).leccion2.result.passed === false);
ck("a lesson this page removed is removed", !("leccion2" in mergedOver(passedElsewhere, {}, ["leccion2"])));

ck.done();
