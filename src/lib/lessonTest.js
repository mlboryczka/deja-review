// A lesson test (Spanish; owner, 2026-11-25): one sitting that samples a
// lesson's three parts, so passing it says the lesson is known, and the
// lesson is then Mastered. Pure: no React, no Supabase.
//
// The owner's words: a way "to take a test and evaluate my knowledge for a
// certain lesson so that I can 'pass' or 'clear' it and then those cards are
// automatically removed and only retested much more rarely", the test being
// a "representative sampling of exercises, vocab, and dialogue", and a
// Mastered badge wherever the lesson shows, "less intimidating and gives me
// optimism for having completed goals".
//
// What was agreed with the owner, the same day:
//   - PER_PART questions from each part: the lesson's flashcards (Vocab), its
//     exercise items (Grammar) and its dialogue's sentences (Text). A part
//     with fewer is asked in full. Exercise items come from every sheet, at
//     least one each, the rest in proportion to each sheet's size; dialogue
//     sentences are spread from the start of the text to its end; cards
//     across the lesson's sections.
//   - Every question picked is asked (owner, 2026-11-26: "you are supposed
//     to give me 20 questions for each section"). Until then, something
//     answered in the last 7 days wasn't asked again and its answer counted,
//     and a card never studied counted as not known without being asked: a
//     part could ask 15 and say 5 were already answered.
//   - Marking as everywhere else: Right and Almost are right; first try only.
//     The test shows no Hint, so nothing is typed with one.
//   - Passing: PASS_AT or more right in every part (the line Stats calls
//     Learned, and like Stats the weakest part decides).
//   - On a pass the lesson's cards are scheduled with a target of
//     PASSED_TARGET instead of the student's own, so a card got right comes
//     back about 3.5 times later; one got wrong is scheduled as before. From
//     each card's next answer, not at once (owner, 2026-11-25: "agree on
//     this"): every due date stays the result of its card's last answer,
//     which the status check holds the app to.
//   - The badge stays until a later test on that lesson fails.
//
// Owner, 2026-11-28, after taking Lesson 1's test: "there are some repeats
// between words and grammar etc.", and "the questions for translation in
// grammar should be phrases not words (single words go in vocab)". So:
//   - A word list ("How do you say … in Spanish?") gives Grammar only its
//     phrases: an item whose English or Spanish is one word ("but", pero;
//     "to learn", aprender) is left to the flashcards.
//   - No question repeats another in the same test (repeats()): the dialogue's
//     sentences are picked first, then the cards, then the exercise items,
//     each passing over what repeats something already picked. Only when a
//     part hasn't enough questions left does a repeat make up its number.
//
// Two things follow from the app's own rules rather than the owner's choice:
//   - A card is asked as practice (practiceSession in lib/sessionQueue.js): the
//     answer is kept and changes no schedule, as for every card answered
//     before it is due ("Nothing was asked before it was due").
//   - The cards are asked a mix of both ways round (owner, 2026-11-26:
//     "should be a mix"): of the picked cards that go both ways, half show
//     the English to type the Spanish and half the Spanish to type the
//     English, at random. A card that goes one way only (a drill, a rule) is
//     asked that way.
//
// Kept on the student's account (Supabase's user_metadata, TESTS_KEY), as the
// lesson switches are: { [lessonId]: { test, result } }, `test` the one under
// way (null when none) and `result` the last one finished.

import { directionsOf, isTwoWay } from "./directions.js";
import { countsAsRight, kindOf, findItem } from "./exerciseMarking.js";
import { LEARNED_AT } from "./lessonMastery.js";

export const TESTS_KEY = "es_lesson_tests";
export const PER_PART = 20;
export const PASS_AT = LEARNED_AT;
export const PASSED_TARGET = 0.8;
const DAY_MS = 86400000;

export const PARTS = Object.freeze([
  // Its id stays "words", as the results already kept have it; its name is
  // Vocab (owner, 2026-11-28).
  { id: "words", label: "Vocab", list: "cards", one: "card", many: "cards" },
  { id: "grammar", label: "Grammar", list: "items", one: "exercise item", many: "exercise items" },
  { id: "text", label: "Text", list: "sentences", one: "dialogue sentence", many: "dialogue sentences" },
]);

// An exercise that can only be answered with the lesson's text in front of
// you: true or false about the dialogue, free writing, or one whose
// instruction sends you to the text or the dialogue (Lessons 1–6's
// Comprensión escrita, Lesson 16's text to translate, Lesson 17's pronouns in
// the dialogue). The test leaves these out (owner, 2026-11-26: "don't ask me
// questions about the dialogue ... the dialogue isn't even loaded"); its Text
// part tests the dialogue by translating it into Spanish.
export function needsTheText(exercise) {
  if ((exercise?.items || []).some((it) => kindOf(it) === "truth" || kindOf(it) === "open")) return true;
  return /\btexto\b|di[aá]logo|de la lecci[oó]n/i.test(`${exercise?.instruction ?? ""} ${exercise?.english ?? ""}`);
}

// A test begun before that rule, without the items it now leaves out. Their
// answers, if any, stay kept; they just aren't part of the test.
export function withoutTextItems(test, exercisesById) {
  if (!test?.items) return test;
  const items = test.items.filter((e) => !needsTheText(findItem(exercisesById, e.k)?.exercise));
  return items.length === test.items.length ? test : { ...test, items };
}

// The student's tests as kept, { [lessonId]: { test, result } }.
export function testsOf(user) {
  const t = user?.user_metadata?.[TESTS_KEY];
  return t && typeof t === "object" && !Array.isArray(t) ? t : {};
}

// The lessons whose last finished test was passed.
export function masteredOf(tests) {
  const out = new Set();
  for (const [id, t] of Object.entries(tests || {})) if (t?.result?.passed === true) out.add(id);
  return out;
}

const indexed = (list) => list.map((value, i) => ({ value, i }));

function shuffledIn(list, rng) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// `n` picks spread over groups (arrays): one from each group while `n`
// allows (the biggest groups first), the rest in proportion to what each has
// left, by largest remainder; chosen at random inside a group. Everything
// when the groups hold `n` or fewer. Each group's picks keep their order.
export function spreadPick(groups, n, rng = Math.random) {
  const live = groups.filter((g) => g.length > 0);
  const total = live.reduce((s, g) => s + g.length, 0);
  if (total <= n) return live.flat();
  const take = shares(live.map((g) => g.length), n);
  return live.flatMap((g, gi) =>
    shuffledIn(indexed(g), rng).slice(0, take[gi]).sort((a, b) => a.i - b.i).map((x) => x.value)
  );
}

// How many of `n` to take from groups of these sizes: one from each while `n`
// allows (the biggest first), the rest in proportion to what each has left.
function shares(sizes, n) {
  const take = sizes.map(() => 0);
  const total = sizes.reduce((s, x) => s + x, 0);
  if (total <= n) return [...sizes];
  let left = n;
  for (const i of sizes.map((_, i) => i).filter((i) => sizes[i] > 0).sort((a, b) => sizes[b] - sizes[a])) {
    if (left === 0) break;
    take[i] = 1;
    left--;
  }
  if (left > 0) {
    const room = sizes.map((s, i) => s - take[i]);
    const roomTotal = room.reduce((a, b) => a + b, 0);
    const exact = room.map((r) => (r * left) / roomTotal);
    const whole = exact.map(Math.floor);
    let given = whole.reduce((a, b) => a + b, 0);
    for (const [, i] of exact.map((e, i) => [e - whole[i], i]).sort((a, b) => b[0] - a[0])) {
      if (given >= left) break;
      if (whole[i] < room[i]) { whole[i]++; given++; }
    }
    whole.forEach((w, i) => { take[i] += w; });
  }
  return take;
}

// ── Repeats (owner, 2026-11-28) ──────────────────────────────────────────
// A question's texts: its Spanish and its English, each way of saying it
// ("profesor / profesora" is two), in small letters, with no accents, no
// punctuation and no notes in brackets: "¿Y tú?" and "and you?" become
// "y tu" and "and you".
const plain = (s) => String(s ?? "")
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase()
  .replace(/\([^)]*\)/g, " ")
  .replace(/\[\[|\]\]/g, "")
  .replace(/_{3,}/g, " ")
  .replace(/['’]/g, "")
  .replace(/[¿?¡!.,;:…"“”«»]/g, " ")
  .replace(/\s+/g, " ")
  .trim();
const ways = (s) => String(s ?? "").split(/\s+\/\s+/).map(plain).filter(Boolean);
const uniq = (list) => [...new Set(list)];

// A card's: its Spanish (f) and its English (b), as the app holds them.
export const cardTexts = (c) => uniq([...ways(c?.f ?? c?.front), ...ways(c?.b ?? c?.back)]);

// An exercise item's: a sentence with blanks is the sentence filled in with
// the key's first answer ("Ella ___ profesora." is "ella es profesora"); any
// other is its prompt and every answer the key takes.
export function itemTexts(item) {
  if (kindOf(item) === "gaps") {
    const parts = String(item.prompt ?? "").split("___");
    const filled = parts.map((p, i) => (i < parts.length - 1 ? `${p} ${item.gaps?.[i]?.[0] ?? ""} ` : p)).join("");
    return uniq(ways(filled));
  }
  return uniq([...ways(item?.prompt), ...ways(item?.answer), ...(item?.also || []).flatMap(ways)]);
}

// Two questions repeat each other when either one's Spanish or English is the
// other's, or is the other's with one word changed ("Mi esposa se llama
// Linda" and "… Jessica"), or makes up most of the other ("Estoy aquí con mi
// esposo" is 5 of the 8 words of "Estoy aquí con mi esposo para aprender
// inglés"). The last two only for three words or more, and "most" is at
// least 60%: "me llamo" in "Me llamo James", or "el fin de semana" in a
// sentence of 14 words, is a phrase put to use, not the same question.
function sameText(a, b) {
  if (a === b) return true;
  const x = a.split(" "), y = b.split(" ");
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  if (short.length < 3) return false;
  if (short.length === long.length) return short.filter((w, i) => w !== long[i]).length === 1;
  return short.length >= 0.6 * long.length && ` ${long.join(" ")} `.includes(` ${short.join(" ")} `);
}
export const repeats = (textsA, textsB) => textsA.some((a) => textsB.some((b) => sameText(a, b)));

// A word list ("How do you say … in Spanish?"): its single words are the
// flashcards' job, and only its phrases are Grammar's (owner, 2026-11-28).
export const isWordList = (exercise) => /^(how do you say|give the spanish for)/i.test(String(exercise?.english ?? "").trim());
const wordCount = (s) => (ways(s)[0] || "").split(" ").filter(Boolean).length;
export const isPhrase = (item) => wordCount(item?.prompt) >= 2 && wordCount(item?.answer) >= 2;

// `n` picks spread over groups as spreadPick does, passing over anything that
// repeats what is already in the test (`chosen`, a list of texts) or what this
// part has picked. A group left short gives its place to the others; when
// every group is short, repeats make up the number. `textsOf` gives a
// candidate's texts.
export function pickFresh(groups, n, { textsOf, chosen = [], rng = Math.random } = {}) {
  const cand = groups.map((g) => g.map((value, i) => ({ value, i, t: textsOf(value) })));
  const fresh = cand.map((g) => g.filter((e) => !chosen.some((c) => repeats(e.t, c))));
  const want = shares(fresh.map((g) => g.length), n);
  const taken = [...chosen];
  const picked = cand.map(() => new Set());
  let count = 0;
  const tryTake = (e, gi, force = false) => {
    if (count >= n || picked[gi].has(e)) return;
    if (!force && taken.some((c) => repeats(e.t, c))) return;
    picked[gi].add(e); taken.push(e.t); count++;
  };
  const order = fresh.map((g) => shuffledIn(g, rng));
  order.forEach((g, gi) => { for (const e of g) { if (picked[gi].size >= want[gi]) break; tryTake(e, gi); } });
  if (count < n) for (const { e, gi } of shuffledIn(order.flatMap((g, gi) => g.map((e) => ({ e, gi }))), rng)) tryTake(e, gi);
  if (count < n) for (const { e, gi } of shuffledIn(cand.flatMap((g, gi) => g.map((e) => ({ e, gi }))), rng)) tryTake(e, gi, true);
  return cand.flatMap((g, gi) => [...picked[gi]].sort((a, b) => a.i - b.i).map((e) => e.value));
}

// `count` positions split into `n` runs, one from each, so the picks reach
// from the first sentence to the last. With `textsOf` (position -> texts), a
// position that repeats one already picked is passed over where another
// can take its place (pickFresh).
export function spreadIndexes(count, n, rng = Math.random, textsOf = null) {
  if (count <= n) return Array.from({ length: count }, (_, i) => i);
  const runs = Array.from({ length: n }, (_, r) => {
    const from = Math.floor((r * count) / n), to = Math.floor(((r + 1) * count) / n);
    return Array.from({ length: to - from }, (_, k) => from + k);
  });
  return textsOf ? pickFresh(runs, n, { textsOf, rng }) : spreadPick(runs, n, rng);
}

// One card as the test holds it: `k`, its row and way round ("12:fr"), and
// once answered `r`, its result.
const cardEntry = (card, dir) => ({ k: `${card.row_id ?? card.id}:${dir}` });

// The way round each picked card is asked: the two-way ones half and half,
// at random; the others their one way.
export function mixedWays(cards, rng = Math.random) {
  const ways = new Map();
  const twoWay = shuffledIn((cards || []).filter((c) => isTwoWay(c) && directionsOf(c).length > 1), rng);
  twoWay.forEach((c, i) => ways.set(c, i % 2 === 0 ? "en" : "fr"));
  return (c) => ways.get(c) || directionsOf(c)[0];
}

// A test begun before every question was asked: what it counted without
// asking (`why` "recent" or "unseen") is asked after all.
export function allAsked(test) {
  if (!test) return test;
  const ask = (list) => (list || []).map((e) => (e.why ? { k: e.k } : e));
  const any = [test.cards, test.items, test.sentences].some((l) => (l || []).some((e) => e.why));
  return any ? { ...test, cards: ask(test.cards), items: ask(test.items), sentences: ask(test.sentences) } : test;
}

// A new test.
//   cards       the lesson's cards in the deck, with their schedule
//   sectionOf   card -> the lesson section it is from (for the spread)
//   sheets      the lesson's exercise sheets ([{ id, exercises }]: the
//               lesson's own and any annex, as EXERCISES_BY_ID has them)
//   dialogue    the lesson's dialogue (DIALOGUE_OF), or null
//   latest      key -> the latest answer kept for that item or sentence
export function newTest({ lessonId, cards, sectionOf = () => "", sheets = [], dialogue = null, latest = () => null, direction = "mix", now = Date.now(), rng = Math.random }) {
  // The dialogue first: its sentences are spread from start to end, and a
  // short dialogue is asked in full, so the other parts make way for it.
  // A line the dialogue says twice ("Muchas gracias") is asked once.
  const ex = dialogue?.exercises?.[0];
  const said = new Set();
  const sentences = (ex?.items || [])
    .map((item, i) => ({ k: `${dialogue.id}/${ex.n}/${i + 1}`, item }))
    .filter((s) => { const line = plain(s.item.answer); if (said.has(line)) return false; said.add(line); return true; });
  const pickedSentences = spreadIndexes(sentences.length, PER_PART, rng, (i) => itemTexts(sentences[i].item)).map((i) => sentences[i]);
  const chosen = pickedSentences.map((s) => itemTexts(s.item));

  const bySection = new Map();
  for (const c of cards || []) {
    const s = sectionOf(c) || "";
    if (!bySection.has(s)) bySection.set(s, []);
    bySection.get(s).push(c);
  }
  const pickedCards = pickFresh([...bySection.values()], PER_PART, { textsOf: cardTexts, chosen, rng });
  chosen.push(...pickedCards.map(cardTexts));
  const wayFor = mixedWays(pickedCards, rng);

  const sheetGroups = [];
  for (const sheet of sheets) {
    for (const exercise of sheet.exercises || []) {
      if (needsTheText(exercise)) continue;
      const wordList = isWordList(exercise);
      const group = exercise.items
        .map((item, i) => ({ k: `${sheet.id}/${exercise.n}/${i + 1}`, item }))
        .filter((e) => !wordList || isPhrase(e.item));
      if (group.length) sheetGroups.push(group);
    }
  }
  const pickedItems = pickFresh(sheetGroups, PER_PART, { textsOf: (e) => itemTexts(e.item), chosen, rng }).map((e) => e.k);
  return {
    lesson: lessonId,
    started: new Date(now).toISOString(),
    direction,
    cards: pickedCards.map((c) => cardEntry(c, wayFor(c))),
    items: pickedItems.map((k) => ({ k })),
    sentences: pickedSentences.map((s) => ({ k: s.k })),
  };
}

// The entries still to ask in a part.
export const toAsk = (entries) => (entries || []).filter((e) => typeof e.r !== "boolean");

// A card answered in the test: its first answer counts, and a correction to
// that answer (Previous card) replaces it.
export function withCardAnswer(test, k, got, { correction = false } = {}) {
  if (!test) return test;
  let changed = false;
  const cards = test.cards.map((e) => {
    if (e.k !== k) return e;
    if (typeof e.r === "boolean" && !e.why && !correction) return e;
    changed = true;
    return { k: e.k, r: !!got };
  });
  return changed ? { ...test, cards } : test;
}

// How the test stands. `answerOf(k)` gives an item's or sentence's first
// answer since the test started (or null), as { verdict, pending?, hints? }.
// Each part: { total, right, answered, pending, recent, unseen }.
export function scoreTest(test, answerOf = () => null) {
  const part = (entries, isCard) => {
    let right = 0, answered = 0, pending = 0, recent = 0, unseen = 0;
    for (const e of entries || []) {
      let r = e.r;
      if (e.why === "recent") recent++;
      if (e.why === "unseen") unseen++;
      if (typeof r !== "boolean" && !isCard) {
        const a = answerOf(e.k);
        if (a?.pending) { pending++; continue; }
        if (a) r = countsAsRight(a.verdict) && !(a.hints > 0);
      }
      if (typeof r !== "boolean") continue;
      answered++;
      if (r) right++;
    }
    return { total: (entries || []).length, right, answered, pending, recent, unseen };
  };
  const parts = {
    words: part(test?.cards, true),
    grammar: part(test?.items, false),
    text: part(test?.sentences, false),
  };
  const used = Object.values(parts).filter((p) => p.total > 0);
  const complete = used.length > 0 && used.every((p) => p.answered === p.total);
  const passed = complete && used.every((p) => p.right / p.total >= PASS_AT);
  return { parts, complete, passed };
}

// The figure each part needs: 16 of 20.
export const needed = (total) => Math.ceil(PASS_AT * total - 1e-9);

// The result kept when a test is finished.
export function resultOf(score, at = Date.now()) {
  const parts = {};
  for (const [id, p] of Object.entries(score.parts)) if (p.total > 0) parts[id] = { right: p.right, total: p.total };
  return { passed: !!score.passed, at: new Date(at).toISOString(), parts };
}
