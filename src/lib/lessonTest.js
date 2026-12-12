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
//   - Until 2026-11-29 a card was asked as practice: the answer was kept and
//     changed no schedule. Now it counts as a review (owner: "Test card
//     answers count as normal reviews"), scored from the card's last answer
//     of any kind, and stays practice if the card was answered that day
//     (FlashcardApp testCards.record); the status check allows a test's
//     cards to come before they are due.
//   - The cards are asked a mix of both ways round (owner, 2026-11-26:
//     "should be a mix"): of the picked cards that go both ways, half show
//     the English to type the Spanish and half the Spanish to type the
//     English, at random. A card that goes one way only (a drill, a rule) is
//     asked that way.
//
// Kept on the student's account (Supabase's user_metadata, TESTS_KEY), as the
// lesson switches are: { [lessonId]: { test, result } }, `test` the one under
// way (null when none) and `result` the last one finished.
//
// French lessons have the same test since 2026-12-01 (owner: French and
// Spanish with "the same components at the same level of completion, same
// evaluation frameworks"), by kind, with every rule above. What differs is
// in "French", below: which exercises go to which section, and where the
// tests are kept (FR_TESTS_KEY). A French lesson can have several sheets and
// dialogues (Leçon 6 has three of each), all drawn on. Where a French lesson
// has nothing for a section (no grammar exercise in Leçon 8, no word cards in
// Les démonstratifs), the test asks the sections it has, and passing needs
// PASS_AT in each of those (owner, 2026-12-01: "Test the sections it has"),
// as scoreTest already counted a section with no questions.

import { directionsOf, isTwoWay } from "./directions.js";
import { countsAsRight, kindOf, findItem } from "./exerciseMarking.js";
import { LEARNED_AT } from "./lessonMastery.js";

export const TESTS_KEY = "es_lesson_tests";
// French's, with no prefix, as French tables have none (src/lib/course.js).
// The lessons' ids differ (lecon1, leccion1), so the two could share one, but
// a key per course keeps each course's tests its own.
export const FR_TESTS_KEY = "lesson_tests";
export const testsKeyOf = (course = "es") => (course === "fr" ? FR_TESTS_KEY : TESTS_KEY);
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
// part tests the dialogue by translating it into Spanish. French's are in
// "French", below.
const hasTextItems = (exercise) => (exercise?.items || []).some((it) => kindOf(it) === "truth" || kindOf(it) === "open");
export function needsTheText(exercise, course = "es") {
  return rulesOf(course).needsTheText(exercise);
}

// A test begun before that rule, without the items it now leaves out. Their
// answers, if any, stay kept; they just aren't part of the test.
export function withoutTextItems(test, exercisesById, course = "es") {
  if (!test?.items) return test;
  const items = test.items.filter((e) => !needsTheText(findItem(exercisesById, e.k)?.exercise, course));
  return items.length === test.items.length ? test : { ...test, items };
}

// The student's tests as kept, { [lessonId]: { test, result } }.
export function testsOf(user, course = "es") {
  const t = user?.user_metadata?.[testsKeyOf(course)];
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

// `n` dealt round the groups one at a time, the biggest first, skipping a
// group with nothing left: 16 over groups of 16, 11 and 8 is 6, 5 and 5.
function evenShares(sizes, n) {
  const take = sizes.map(() => 0);
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b] - sizes[a]);
  let left = Math.min(n, sizes.reduce((s, x) => s + x, 0));
  while (left > 0) {
    for (const i of order) {
      if (left === 0) break;
      if (take[i] < sizes[i]) { take[i]++; left--; }
    }
  }
  return take;
}

// ── Repeats (owner, 2026-11-28) ──────────────────────────────────────────
// A question's texts: its Spanish and its English, each way of saying it
// ("profesor / profesora" is two), in small letters, with no accents and no
// punctuation: "¿Y tú?" and "and you?" become "y tu" and "and you". A note in
// brackets stays, as words: it is what tells "we (women only)", nosotras,
// from "we (men, or men and women)", nosotros.
const plain = (s) => String(s ?? "")
  .normalize("NFD").replace(/[̀-ͯ]/g, "")
  .toLowerCase()
  .replace(/[()]/g, " ")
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
// A text's words are split out once and kept: Stats compares every sentence
// of a lesson with every other, and splitting both on each comparison held
// the French page's first draw for about a second (code review, 2026-12-03).
const WORDS_KEPT = 20000;
const wordsKept = new Map();
function wordsOf(text) {
  let words = wordsKept.get(text);
  if (!words) {
    words = text.split(" ");
    if (wordsKept.size >= WORDS_KEPT) wordsKept.clear();
    wordsKept.set(text, words);
  }
  return words;
}
function sameText(a, b) {
  if (a === b) return true;
  const x = wordsOf(a), y = wordsOf(b);
  const aShort = x.length <= y.length;
  const [short, long] = aShort ? [x, y] : [y, x];
  if (short.length < 3) return false;
  if (short.length === long.length) {
    let changed = 0;
    for (let i = 0; i < short.length; i++) if (short[i] !== long[i] && ++changed > 1) return false;
    return changed === 1;
  }
  if (short.length < 0.6 * long.length) return false;
  return aShort ? ` ${b} `.includes(` ${a} `) : ` ${a} `.includes(` ${b} `);
}
export const repeats = (textsA, textsB) => textsA.some((a) => textsB.some((b) => sameText(a, b)));

// A word list ("How do you say … in Spanish?"): its single words are the
// flashcards' job, and only its phrases are Grammar's (owner, 2026-11-28).
export const isWordList = (exercise, course = "es") => rulesOf(course).isWordList(exercise);
// Notes in brackets aren't words to say: "I am (ser)" is two.
const wordCount = (s) => (ways(String(s ?? "").replace(/\([^)]*\)/g, " "))[0] || "").split(" ").filter(Boolean).length;
export const isPhrase = (item) => wordCount(item?.prompt) >= 2 && wordCount(item?.answer) >= 2;

// `n` picks spread over groups as spreadPick does, passing over anything that
// repeats what is already in the test (`chosen`, a list of texts) or what this
// part has picked. A group left short gives its place to the others; when
// every group is short, repeats make up the number. `textsOf` gives a
// candidate's texts. `amongThemselves` false: the candidates are never
// repeats of each other, only of `chosen`. So for a lesson's cards, which are
// separate things to learn by design: "we (women only)", nosotras, and "they
// (women only)", ellas, differ by one English word but are two cards.
// `even`: every group gets the same share, whatever its size (a big exercise
// can't crowd out a small one), as far as each has questions.
export function pickFresh(groups, n, { textsOf, chosen = [], rng = Math.random, amongThemselves = true, even = false } = {}) {
  const cand = groups.map((g) => g.map((value, i) => ({ value, i, t: textsOf(value) })));
  const fresh = cand.map((g) => g.filter((e) => !chosen.some((c) => repeats(e.t, c))));
  const want = (even ? evenShares : shares)(fresh.map((g) => g.length), n);
  const taken = [...chosen];
  const picked = cand.map(() => new Set());
  let count = 0;
  const tryTake = (e, gi, force = false) => {
    if (count >= n || picked[gi].has(e)) return;
    if (!force && (amongThemselves ? taken : chosen).some((c) => repeats(e.t, c))) return;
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
//   dialogues   a French lesson's dialogues, in order (instead of `dialogue`)
//   course      "es" or "fr": which rules sort the exercises (above)
//   latest      key -> the latest answer kept for that item or sentence
export function newTest({ lessonId, cards, sectionOf = () => "", sheets = [], dialogue = null, dialogues = null, testSheet = null, course = "es", latest = () => null, direction = "mix", now = Date.now(), rng = Math.random, design = "kind" }) {
  if (testSheet) return newTestBySentences({ lessonId, cards, testSheet, direction, now, rng });
  if (design === "kind") return newTestByKind({ lessonId, cards, sectionOf, sheets, dialogue, dialogues, course, direction, now, rng });
  // The dialogue first: its sentences are spread from start to end, and a
  // short dialogue is asked in full, so the other parts make way for it.
  // A line the dialogue says twice ("Muchas gracias") is asked once.
  const ex = dialogue?.exercises?.[0];
  const said = new Set();
  const sentences = (ex?.items || [])
    .map((item, i) => ({ k: `${dialogue.id}/${ex.n}/${i + 1}`, item }))
    .filter((s) => !s.item.joined)
    .filter((s) => { const line = plain(s.item.answer); if (said.has(line)) return false; said.add(line); return true; });
  const pickedSentences = spreadIndexes(sentences.length, PER_PART, rng, (i) => itemTexts(sentences[i].item)).map((i) => sentences[i]);
  const chosen = pickedSentences.map((s) => itemTexts(s.item));

  const bySection = new Map();
  for (const c of cards || []) {
    const s = sectionOf(c) || "";
    if (!bySection.has(s)) bySection.set(s, []);
    bySection.get(s).push(c);
  }
  const pickedCards = pickFresh([...bySection.values()], PER_PART, { textsOf: cardTexts, chosen, rng, amongThemselves: false });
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

// ── A test by kind of question (owner, 2026-11-28, "build it for lesson 1") ──
// Knowing a lesson is knowing its words, applying its rules, and putting
// both together in sentences, as the dialogue does. So the test has one
// section for each, and a question goes to a section by what it asks, not
// by where it is written:
//   Vocab      the word and short-phrase cards (not the sentence cards), one
//              at a time, half each way round: 20, across the card sections.
//   Grammar    the sheet's rule exercises only (Conjugación, Gramática): one
//              blank or one change, nothing else to get wrong. Each exercise
//              gets an equal share of the 20. Lesson 1 has one, ser in the
//              present, with 16 sentences, so all 16 are asked.
//   Sentences  whole sentences to translate into Spanish: the dialogue's lines,
//              the sheet's sentences to translate, and the sentence cards,
//              each sentence once wherever it is written (the dialogue's
//              copy first, then the sheet's, then the card's). 20, in
//              proportion to what each place has left.
// The sheet's word list ("How do you say … in Spanish?") is left out: its
// words are the cards'. Nothing is asked in two sections (repeats()).
// The test keeps the three lists it always had, so answers are kept as
// before: a sentence card is in `cards` and a sheet sentence in `items`, each
// marked `s` for Sentences; scoreTest counts them there.
// Every lesson's test is by kind (owner, 2026-11-28: "update all lesson tests
// to match lesson 1 test format"). A test begun before keeps its own design.
export const BY_KIND = { has: () => true };

const titleOf = (ex) => String(ex?.title ?? "");
const englishOf = (ex) => String(ex?.english ?? "").trim();

// Spanish. Grammar: the conjugation and grammar exercises (Conjugación,
// Gramática). Sentences: whole sentences to translate, either way: Traducción
// (not a word list), Lectura and Comprensión escrita (into English). A
// sentence card: a section of sentences ("phrases", "estarphrases",
// "cortesiafrases"…), or a card whose Spanish is 5 words or more.
const SPANISH_RULES = {
  needsTheText: (ex) => hasTextItems(ex) || /\btexto\b|di[aá]logo|de la lecci[oó]n/i.test(`${ex?.instruction ?? ""} ${ex?.english ?? ""}`),
  isWordList: (ex) => /^(how do you say|give the spanish for)/i.test(englishOf(ex)),
  isRule: (ex) => /^(conjugaci|gram)/i.test(titleOf(ex)),
  isSentences: (ex) => /^(traducci|lectura|comprensi)/i.test(titleOf(ex)) && !SPANISH_RULES.isWordList(ex),
  sentenceSection: /phrases|frases/i,
  blanksAreGrammar: false,
};

// ── French (2026-12-01) ──────────────────────────────────────────────────
// Laura's French sheets name most exercises as her Spanish ones do
// (Conjugaison, Grammaire, Traduction, Compréhension écrite, Lecture), so the
// sections are drawn from the same kinds of exercise. Where French differs:
//   - Her topic lessons (L'impératif, Le subjonctif…) title each exercise by
//     its level (Basique, Intermédiaire, Avancé), and Leçon 15's second sheet
//     by its topic (Les enfants). Wherever a title names no kind, the
//     exercise goes by what it asks, as the owner defined the sections
//     (2026-11-28): Grammar is "one blank or one change" (fill a gap, write a
//     sentence again, turn advice into an order, make a sentence negative),
//     and Sentences is whole sentences to translate.
//   - A sheet titled Traduction can still ask for one change ("Rewrite each
//     sentence with ne … que", Leçon 13) or a rule on short phrases ("Say
//     each one in French, with the right possessive", Leçon 4, which the
//     Spanish sheet files under Gramática). Those are Grammar too.
//   - The word list is "Say each word or phrase in French".
//   - A blank in an exercise of sentences (Le gérondif's "simultanéité ou
//     manière ?" after each sentence) is Grammar's, not Sentences'.
//   - What needs the text: a true-or-false or free-writing item, or an
//     instruction about the lesson's text or dialogue ("Relever tous les
//     pronoms COD dans le texte", "Traduire le dialogue en anglais"). Not
//     "le texte suivant", which the exercise itself gives, and not an
//     exercise whose items are all blanks, each naming what goes in it
//     (Leçon 7's "Conjuguer tous les verbes du dialogue": "passer : ___…").
//   - A sentence card: a section of sentences ("phrases", "sentences",
//     "mesentences"…) or a card of 5 words or more, as in Spanish.
const FR_RULE_ASKS = /^(fill|write|rewrite|make|turn|put|report|add|say whether|for each sentence, type|say each form|each french sentence translates|say each (one|phrase) in french, with)/i;
const allBlanks = (ex) => (ex?.items || []).length > 0 && ex.items.every((it) => kindOf(it) === "gaps");
const FRENCH_RULES = {
  needsTheText: (ex) => hasTextItems(ex) ||
    (/\b(texte|dialogue)\b/i.test(String(ex?.instruction ?? "")) && !/texte suivant/i.test(String(ex?.instruction ?? "")) && !allBlanks(ex)),
  isWordList: (ex) => /^say each word or phrase in french/i.test(englishOf(ex)),
  isRule: (ex) => !FRENCH_RULES.isWordList(ex) && (/conjugaison|grammaire/i.test(titleOf(ex)) || FR_RULE_ASKS.test(englishOf(ex)) || allBlanks(ex)),
  isSentences: (ex) => !FRENCH_RULES.isWordList(ex) && !FRENCH_RULES.isRule(ex) &&
    (/translate|say each sentence/i.test(englishOf(ex)) || /^(traduction|lecture|compr)/i.test(titleOf(ex))),
  sentenceSection: /phrases|sentences/i,
  blanksAreGrammar: true,
};

const rulesOf = (course) => (course === "fr" ? FRENCH_RULES : SPANISH_RULES);

// Where an exercise goes in a by-kind test: "text" (left out: it needs the
// lesson's text), "words" (a word list, the cards' job), "grammar",
// "sentences", or null (none of them).
export function sectionOfExercise(ex, course = "es") {
  const r = rulesOf(course);
  if (r.needsTheText(ex)) return "text";
  if (r.isWordList(ex)) return "words";
  if (r.isRule(ex)) return "grammar";
  if (r.isSentences(ex)) return "sentences";
  return null;
}

export const isSentenceCard = (c, sectionOf, course = "es") => rulesOf(course).sentenceSection.test(sectionOf(c) || "") || wordCount(c?.f ?? c?.front) >= 5;

// The questions each section of a by-kind test is drawn from, worked out in
// one place for the test, which picks its questions from them, and for Stats,
// whose rows count every one of them (owner, 2026-11-29: Stats rows "become
// the test's three sections, covering the same questions"), so the two can't
// drift apart.
//   vocab          the lesson's word cards: every card that isn't a sentence card
//   rules          Grammar's items, one list per conjugation or grammar
//                  exercise, each { k, item }; an exercise that needs the text
//                  is left out
//   lines          the dialogue's lines        } Sentences, each { kind, k or c,
//   sheetSentences the sentence sheets' items, } t }: every sentence once,
//                  one list per exercise      } none that is itself a word
//   sentenceCards  the sentence cards          } card
// `dialogues`: a French lesson's dialogues, in order (Leçon 6 has three); a
// Spanish lesson passes its one as `dialogue`. `course` picks the rules above.
export function sectionPools({ cards, sectionOf = () => "", sheets = [], dialogue = null, dialogues = null, testSheet = null, course = "es" }) {
  // A lesson with test sentences (Sentences only, below): they are its one
  // section, on Stats as in the test.
  if (testSheet) {
    return { vocab: [], rules: [], lines: [], sentenceCards: [], sheetSentences: [testItems(testSheet).map((e) => ({ kind: "item", k: e.k, t: itemTexts(e.item) }))], bySentences: true };
  }
  const r = rulesOf(course);
  const all = cards || [];
  const vocab = all.filter((c) => !isSentenceCard(c, sectionOf, course));
  const exercises = (sheets || []).flatMap((sheet) => (sheet.exercises || [])
    .filter((ex) => !r.needsTheText(ex))
    .map((ex) => ({ ex, items: ex.items.map((item, i) => ({ k: `${sheet.id}/${ex.n}/${i + 1}`, item })) })));
  const isSentences = (ex) => !r.isRule(ex) && r.isSentences(ex);
  // French: an exercise of sentences gives its blanks to Grammar.
  const blank = (x) => r.blanksAreGrammar && kindOf(x.item) === "gaps";
  const rules = [];
  for (const e of exercises) {
    if (r.isRule(e.ex)) rules.push(e.items);
    else if (isSentences(e.ex) && e.items.some(blank)) rules.push(e.items.filter(blank));
  }

  // Every sentence once: a later copy of one already listed is dropped, and
  // so is a line that is itself a vocab card ("¿Y tú?", "Muy bien").
  const vocabTexts = vocab.map(cardTexts);
  const listed = [];
  const once = (list) => list.filter((q) => {
    if (vocabTexts.some((v) => v.some((a) => q.t.includes(a)))) return false;
    if (listed.some((t) => repeats(q.t, t))) return false;
    listed.push(q.t);
    return true;
  });
  const lines = once((dialogues || (dialogue ? [dialogue] : [])).flatMap((d) => {
    const dx = d?.exercises?.[0];
    return (dx?.items || []).flatMap((item, i) => (item.joined ? [] : [{ kind: "line", k: `${d.id}/${dx.n}/${i + 1}`, t: itemTexts(item) }]));
  }));
  const sheetSentences = exercises.filter((e) => isSentences(e.ex))
    .map((e) => once(e.items.filter((x) => !blank(x)).map((x) => ({ kind: "item", k: x.k, t: itemTexts(x.item) }))));
  const sentenceCards = once(all.filter((c) => isSentenceCard(c, sectionOf, course)).map((c) => ({ kind: "card", c, t: cardTexts(c) })));
  return { vocab, rules, lines, sheetSentences, sentenceCards };
}

// What Stats counts for a lesson, from its pools: Grammar's item keys,
// Sentences' written keys (dialogue lines and sheet sentences) and its cards.
export function statsQuestions(pools) {
  return {
    vocab: pools.vocab,
    grammar: pools.rules.flat().map((e) => e.k),
    sentenceKeys: [...pools.lines, ...pools.sheetSentences.flat()].map((q) => q.k),
    sentenceCards: pools.sentenceCards.map((q) => q.c),
  };
}

function newTestByKind({ lessonId, cards, sectionOf, sheets, dialogue, dialogues, course, direction, now, rng }) {
  const { vocab, rules, lines, sheetSentences, sentenceCards } = sectionPools({ cards, sectionOf, sheets, dialogue, dialogues, course });
  const bySection = new Map();
  for (const c of vocab) {
    const s = sectionOf(c) || "";
    if (!bySection.has(s)) bySection.set(s, []);
    bySection.get(s).push(c);
  }
  const pickedCards = pickFresh([...bySection.values()], PER_PART, { textsOf: cardTexts, rng, amongThemselves: false });
  const wayFor = mixedWays(pickedCards, rng);
  const chosen = pickedCards.map(cardTexts);

  const pickedRules = pickFresh(rules, PER_PART, { textsOf: (e) => itemTexts(e.item), chosen, rng, even: true });
  chosen.push(...pickedRules.map((e) => itemTexts(e.item)));

  const pickedSentences = pickFresh([lines, ...sheetSentences, sentenceCards], PER_PART, { textsOf: (q) => q.t, chosen, rng });
  // A sentence card is asked into Spanish, as every sentence here is.
  const intoSpanish = (c) => (directionsOf(c).includes("en") ? "en" : directionsOf(c)[0]);

  return {
    lesson: lessonId,
    design: "kind",
    started: new Date(now).toISOString(),
    direction,
    cards: [
      ...pickedCards.map((c) => cardEntry(c, wayFor(c))),
      ...pickedSentences.filter((q) => q.kind === "card").map((q) => ({ ...cardEntry(q.c, intoSpanish(q.c)), s: 1 })),
    ],
    items: [
      ...pickedRules.map((e) => ({ k: e.k })),
      ...pickedSentences.filter((q) => q.kind === "item").map((q) => ({ k: q.k, s: 1 })),
    ],
    sentences: pickedSentences.filter((q) => q.kind === "line").map((q) => ({ k: q.k })),
  };
}

// ── The Sentences section's one instruction (owner, 2026-12-09) ──────────
// "one fucking instruction at the fucking top!": the section's sentences come
// from the dialogue, the sheets and the sentence cards, and each sheet's
// instruction used to head its own sentences, so instructions showed between
// sentences (and under sentence 1, as the dialogue shows its lines one at a
// time). Now the section has one instruction at its top, and a sheet's
// sentences none of their own.
//
// Which way a sheet's sentences go: into English where its English line says
// so ("Translate each sentence into English"), else into the course's
// language.
export function sentencesInto(ex) {
  const m = /\binto (Spanish|French|English)\b/i.exec(String(ex?.english ?? ""));
  return m && /^english$/i.test(m[1]) ? "English" : null;
}

// The one instruction: into the course's language, and into English as well
// where the test has sentences that go that way.
export function sentencesInstruction(language, someIntoEnglish = false) {
  return someIntoEnglish
    ? `Translate each sentence into ${language}, or into English where it is in ${language}.`
    : `Translate each sentence into ${language}.`;
}

// What a sheet asks beyond translating, which changes the right answer ("with
// solo (only)", "speaking to a friend (tú)"), shown under each of its
// sentences, since the marking reads the sheet's whole instruction and marks
// an answer that ignores it wrong. It is what follows "into Spanish" (French,
// English) in the same sentence of the English line, after a comma or a
// space. What comes after a full stop or a colon only explains ("They mix
// ser, estar, ir and tener", ": times, dates and ages") and is left out, and
// so is "quickly". Returned as a sentence: "With solo (only)."
export function sentenceNote(ex) {
  const m = /\binto (?:Spanish|French|English)\b([\s\S]*)$/i.exec(String(ex?.english ?? ""));
  if (!m || !/^[, ]/.test(m[1])) return "";
  const rest = m[1];
  let depth = 0, end = rest.length;
  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "." && depth === 0 && (i === rest.length - 1 || /\s/.test(rest[i + 1]))) { end = i; break; }
  }
  const note = rest.slice(0, end).replace(/^[,\s]+/, "").replace(/^quickly\b,?\s*/i, "").trim();
  return note ? `${note[0].toUpperCase()}${note.slice(1)}.` : "";
}

// ── A test of sentences alone (owner, 2026-12-11) ─────────────────────────
// For a lesson with test sentences (data/exercises/es/pruebas.js), the test is
// PER_PART of them to translate into Spanish, and nothing else: "don't keep
// vocab and grammar, it's a waste of time. the point is to actually pass the
// module and remove the cards". The sentences were written to use only that
// lesson's and earlier lessons' words and grammar, and between them every
// word card of the lesson, so writing them is knowing the lesson.
//   - The 20 are picked so that every word card the bank uses is in one of
//     them where 20 allow it: the sentence using the most words not yet used
//     first, ties at random, then the rest at random. Each attempt picks
//     afresh, so a retest isn't the same 20.
//   - Marked as an exercise item is (Right and Almost are right; first try
//     only), pass with PASS_AT of them, and the test stops when that can no
//     longer be reached, as before.
//   - Each sentence keeps the deck's cards for its words (`c`, row ids). On a
//     pass, the lesson leaves the daily cards as before, but the cards of a
//     sentence got wrong stay in them (result.keep; keptInDaily).
// Kept as `items`, design "sentences": { k, c }.
export const testItems = (sheet) => (sheet?.exercises || []).flatMap((ex) =>
  (ex.items || []).map((item, i) => ({ k: `${sheet.id}/${ex.n}/${i + 1}`, item })));

export function pickCovering(entries, n, rng = Math.random) {
  const left = shuffledIn(entries, rng);
  const uncovered = new Set(entries.flatMap((e) => e.item.words || []));
  const picked = [];
  while (picked.length < n && left.length && uncovered.size) {
    let best = 0, bestGain = -1;
    left.forEach((e, i) => {
      const gain = (e.item.words || []).filter((w) => uncovered.has(w)).length;
      if (gain > bestGain) { best = i; bestGain = gain; }
    });
    if (bestGain <= 0) break;
    const [e] = left.splice(best, 1);
    picked.push(e);
    for (const w of e.item.words || []) uncovered.delete(w);
  }
  picked.push(...left.slice(0, Math.max(0, n - picked.length)));
  return shuffledIn(picked, rng);
}

function newTestBySentences({ lessonId, cards, testSheet, direction, now, rng }) {
  const byFront = new Map();
  for (const c of cards || []) {
    const f = c?.f ?? c?.front;
    if (f != null && !byFront.has(f)) byFront.set(f, c);
  }
  const picked = pickCovering(testItems(testSheet), PER_PART, rng);
  return {
    lesson: lessonId,
    design: "sentences",
    started: new Date(now).toISOString(),
    direction,
    cards: [],
    items: picked.map((e) => ({
      k: e.k,
      c: (e.item.words || []).map((w) => byFront.get(w)).filter(Boolean).map((c) => String(c.row_id ?? c.id)),
    })),
    sentences: [],
  };
}

// The cards of the sentences got wrong in a test of sentences, once each.
// `answerOf(k)` as for scoreTest.
export function missedCards(test, answerOf = () => null) {
  if (test?.design !== "sentences") return [];
  const out = new Set();
  for (const e of test.items || []) {
    const a = answerOf(e.k);
    if (!a || a.pending) continue;
    if (!(countsAsRight(a.verdict) && !(a.hints > 0))) for (const id of e.c || []) out.add(String(id));
  }
  return [...out];
}

// The cards kept in the daily cards by a passed test of sentences, though
// their lesson is off: { cards: Set of row ids, sig } (sig changes when the
// set does, for the set dealt).
export function keptInDaily(tests) {
  const ids = [];
  for (const [id, t] of Object.entries(tests || {})) {
    const r = t?.result;
    if (r?.passed === true && Array.isArray(r.keep)) for (const k of r.keep) ids.push(String(k));
  }
  return { cards: new Set(ids), sig: ids.sort().join(",") };
}

// The words before Start, for a test of sentences.
export function introBySentences(sheet) {
  const total = testItems(sheet).length;
  const n = Math.min(PER_PART, total);
  return `This test asks ${n} sentences to translate into Spanish, picked from ${total} written for this lesson. They use only this lesson's words and grammar and earlier lessons', and between them every word of the lesson. You pass with ${needed(n)} of ${n} or more right, and the lesson is then Mastered.`;
}

// A lesson's test left before its end (owner, 2026-12-09: "stop with the
// carry on test thing, if we leave the test is done and we have to restart
// it"): the test cleared and its attempt ended, as Restart ends one, with no
// result, so the last result stays as it is. The answers given in it still
// count on Stats (Attempts, below). A lesson with no test under way is kept
// as it is.
export function withTestLeft(cur, now = Date.now()) {
  if (!cur?.test) return cur;
  return { ...cur, test: null, att: withAttemptEnded(attemptsOf(cur), now) };
}

// The parts as a test of its design names them: by kind, Text is Sentences.
// A test of sentences alone has that one part.
const SENTENCES_PART = (p) => ({ ...p, label: "Sentences", one: "sentence", many: "sentences" });
export const partsOf = (design) => (design === "sentences"
  ? PARTS.filter((p) => p.id === "text").map(SENTENCES_PART)
  : design === "kind"
    ? PARTS.map((p) => (p.id === "text" ? SENTENCES_PART(p) : p))
    : PARTS);

// A by-kind test's entries in one section: Vocab, Grammar, or Sentences.
export const inSection = (entries, sentences) => (entries || []).filter((e) => !!e.s === !!sentences);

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
    return { k: e.k, ...(e.s ? { s: 1 } : null), r: !!got };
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
  const sum = (...ps) => ps.reduce((a, p) => Object.fromEntries(Object.keys(p).map((k) => [k, (a[k] || 0) + p[k]])), {});
  const parts = test?.design === "sentences"
    ? { text: part(test.items, false) }
    : test?.design === "kind"
    ? {
      words: part(inSection(test.cards, false), true),
      grammar: part(inSection(test.items, false), false),
      text: sum(part(test.sentences, false), part(inSection(test.items, true), false), part(inSection(test.cards, true), true)),
    }
    : {
      words: part(test?.cards, true),
      grammar: part(test?.items, false),
      text: part(test?.sentences, false),
    };
  const used = Object.values(parts).filter((p) => p.total > 0);
  const complete = used.length > 0 && used.every((p) => p.answered === p.total);
  const passed = complete && used.every((p) => p.right / p.total >= PASS_AT);
  // A part that can no longer reach its figure fails the test at once, so
  // the student doesn't answer on for nothing (owner, 2026-12-08: "the test
  // should immediately indicate a fail when you cannot mathematically
  // pass"). An answer still being marked may yet be right, so only answers
  // already marked wrong count against the part.
  const lost = Object.entries(parts).find(([, p]) => p.total > 0 && p.total - (p.answered - p.right) < needed(p.total));
  const failed = !passed && !!lost;
  return { parts, complete, passed, failed, ...(lost ? { failedPart: lost[0] } : null) };
}

// What the Test over card says when a part can no longer pass (owner,
// 2026-12-11, from a mockup): "That was your fifth wrong sentence, so you
// can't reach the 16 you need." Past the twentieth, the count as a number.
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
export function endingLine(score, design = "source") {
  const id = score?.failedPart;
  const p = score?.parts?.[id];
  const part = partsOf(design).find((x) => x.id === id);
  if (!p || !part) return "Too many answers were wrong to pass.";
  const wrong = p.answered - p.right;
  const nth = ORDINALS[wrong - 1];
  const first = nth ? `That was your ${nth} wrong ${part.one}` : `That makes ${wrong} wrong ${part.many}`;
  return `${first}, so you can’t reach the ${needed(p.total)} you need.`;
}

// The figure each part needs: 16 of 20.
export const needed = (total) => Math.ceil(PASS_AT * total - 1e-9);

// The result kept when a test is finished.
export function resultOf(score, at = Date.now(), design = "source") {
  const parts = {};
  for (const [id, p] of Object.entries(score.parts)) if (p.total > 0) parts[id] = { right: p.right, total: p.total };
  // A test stopped early keeps which part could no longer pass, and how many
  // of each part were answered, so the result can say where it stopped.
  const stopped = !score.complete && score.failed
    ? { stopped: score.failedPart, answered: Object.fromEntries(Object.entries(score.parts).filter(([, p]) => p.total > 0).map(([id, p]) => [id, p.answered])) }
    : null;
  return { passed: !!score.passed, at: new Date(at).toISOString(), parts, ...(design === "kind" || design === "sentences" ? { design } : null), ...stopped };
}

// ── Attempts (owner, 2026-11-29) ─────────────────────────────────────────
// "Doing the tests should count towards the stats", and "i should always be
// able to take the test". So an answer given in a test always becomes the
// answer Stats counts for that question (lib/lessonMastery.js), however soon
// after the last one, while an answer anywhere else still waits a week. To
// tell them apart, each attempt at a lesson's test is kept on the student's
// account as [start, end] in ms (`att`, beside `test` and `result`), end 0
// while it is under way. A finished or restarted attempt's span takes every
// answer given in it to the lesson's questions: on the test page, an attempt
// ends when its last question is answered. The attempt under way, which may
// be left open for days, takes only answers to its own questions. Spans that
// touch (a restart ends one as the next begins) are kept as one. Answers'
// times are the server's, the start and end the browser's, so a span reaches
// a little either side (ATTEMPT_SLACK_MS).
export const MAX_ATTEMPTS = 30;
export const ATTEMPT_SLACK_MS = 2 * 60 * 1000;
const msOf = (iso) => (typeof iso === "number" ? iso : Date.parse(iso));

// The attempt under way ended at `at`, joined to the span before it if they
// touch.
export function withAttemptEnded(att, at = Date.now()) {
  const list = (att || []).map((a) => [...a]);
  const last = list[list.length - 1];
  if (!last || last[1]) return list;
  last[1] = Math.max(last[0], msOf(at));
  const before = list[list.length - 2];
  if (before && before[1] && last[0] - before[1] <= ATTEMPT_SLACK_MS) {
    before[1] = Math.max(before[1], last[1]);
    list.pop();
  }
  return list;
}

// A lesson's entry once its test is finished: the result kept, the test
// cleared, the attempt ended. A pass takes the lesson's cards out of the
// daily cards (FlashcardApp, dailyOff); a later test failed puts them back
// (owner, 2026-11-29), which the result asks for with dailyBack false until
// it's done.
export function withFinish(cur, score, design, now = Date.now(), keep = []) {
  const result = resultOf(score, now, design);
  // A pass of a test of sentences: the cards of the sentences missed stay in
  // the daily cards (keptInDaily, above), though the lesson goes off.
  if (result.passed && design === "sentences" && keep.length) result.keep = keep;
  const back = !result.passed && cur?.result?.passed === true && cur?.result?.dailyOff === true;
  return { ...(cur || {}), test: null, result: back ? { ...result, dailyBack: false } : result, att: withAttemptEnded(attemptsOf(cur), now) };
}

// The lessons whose daily cards their last result switches, once: a pass
// not yet acted on goes off, a failed retest after a pass comes back on.
export function dailySwitches(tests) {
  const off = [], on = [];
  for (const [id, t] of Object.entries(tests || {})) {
    const r = t?.result;
    if (r?.passed === true && !r.dailyOff) off.push(id);
    if (r?.passed === false && r.dailyBack === false) on.push(id);
  }
  return { off, on };
}

// A lesson's attempts with the test under way among them: a test begun
// before attempts were kept has none of its own until this.
export function attemptsOf(entry) {
  const att = entry?.att || [];
  const last = att[att.length - 1];
  const started = msOf(entry?.test?.started);
  if (!Number.isFinite(started) || (last && !last[1])) return att;
  return [...att.map((a) => [...a]), [started, 0]].slice(-MAX_ATTEMPTS);
}

// A new attempt begun at `startedIso`: one still under way ends as it begins.
export function withAttemptStarted(att, startedIso) {
  const s = msOf(startedIso);
  if (!Number.isFinite(s)) return att || [];
  const list = withAttemptEnded(att, s);
  list.push([s, 0]);
  return list.slice(-MAX_ATTEMPTS);
}

// Every lesson's test answers as Stats tells them apart: { [lessonId]:
// { spans: [[start, end], …], open: { start, keys } | null } }, `spans` the
// finished and restarted attempts, `open` the test under way with the keys of
// its questions. A test begun before attempts were kept counts from its own
// start, as the test under way.
export function testSpans(tests) {
  const out = {};
  for (const [id, t] of Object.entries(tests || {})) {
    const spans = (t?.att || []).filter(([, e]) => e).map(([s, e]) => [s, e]);
    const started = t?.test?.started ? msOf(t.test.started) : NaN;
    const open = Number.isFinite(started)
      ? { start: started, keys: new Set([...(t.test.items || []), ...(t.test.sentences || [])].map((e) => e.k)) }
      : null;
    if (spans.length || open) out[id] = { spans, open };
  }
  return out;
}

// Whether an answer to `key` at `atMs` was given in a test of this lesson.
export function inTest(lessonSpans, key, atMs) {
  if (!lessonSpans || !Number.isFinite(atMs)) return false;
  if (lessonSpans.spans.some(([s, e]) => atMs >= s - ATTEMPT_SLACK_MS && atMs <= e + ATTEMPT_SLACK_MS)) return true;
  const o = lessonSpans.open;
  return !!o && o.keys.has(key) && atMs >= o.start - ATTEMPT_SLACK_MS;
}
