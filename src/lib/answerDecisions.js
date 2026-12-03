// Answers the owner has decided for every student (migration_039).
//
// The owner, 2026-11-29: "the point in making a correction is to determine
// objectively if the answer should be accepted ... it's an objective
// question, not subjective per student." A student's own accepted answers
// (card_alternates, es_exercise_disputes) still count for that student, but
// the owner's decision on an answer wins for everyone:
//   - an answer the owner accepted is right for every student with that card
//     or exercise;
//   - an answer the owner marked wrong is wrong for every student, even one
//     who had it accepted before, by Claude or with Accept anyway.
// It counts from each student's next answer on: nothing already marked is
// marked again.
//
// "The same card" is the same front, the same back and the same way round,
// so "voler" (to steal) and "voler" (to fly) stay apart. An exercise is its
// item key, which every student shares.
//
// The owner's decisions come from three places, all written by the server:
//   - the owner's own disputes, as the marking test reads them
//     (api/_lib/answerChecks.js, ownerCall): Accept anyway, or Claude
//     accepting, means right; a refusal the owner moves on from means wrong;
//   - the owner's answer on a Daily Review card, applied with
//     scripts/answer-decisions.mjs --decide;
//   - the owner's earlier calls, brought in once with
//     scripts/answer-decisions.mjs --apply.

export const DECISIONS_TABLE = "answer_decisions";

// An answer as compared: lowercased, spaces collapsed and trimmed. Accents
// stay, because in Spanish one can change a verb's tense.
export const answerKey = (text) => String(text ?? "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

// The same answer with its sentence punctuation set aside, for telling whether
// a typed line is one the owner decided (2026-12-03: "Yo tabmién." with a full
// stop got past a decision on "yo tabmién"). The kept answer_key stays as
// answerKey writes it; this is only compared. Apostrophes and hyphens stay:
// they are part of a word.
export const looseAnswerKey = (text) => answerKey(answerKey(text).replace(/[.,;:!?¿¡…"“”«»]/g, " "));
const looseOf = (d) => looseAnswerKey(d.answer ?? d.key);

// What the owner said about one line, among an item's or a card's decisions
// ([{ key, answer, says }]): the decision on exactly that answer, else on the
// same answer punctuated differently. null when there is none.
export function decidedSays(list, line) {
  const exact = answerKey(line);
  const loose = looseAnswerKey(line);
  const found = (list || []).find((d) => d.key === exact) || (list || []).find((d) => looseOf(d) === loose);
  return found?.says || null;
}

// The row kept for one decision. `card` decisions name the card's front id,
// back and direction; `exercise` decisions name the item key.
export function decisionRow({ course, kind, item, back = "", direction = "", answer, says, from_table = null, from_id = null }) {
  const card = kind === "card";
  return {
    course: course === "es" ? "es" : "fr",
    kind: card ? "card" : "exercise",
    item: String(item ?? ""),
    back: card ? answerKey(back) : "",
    direction: card ? (direction === "en" ? "en" : "fr") : "",
    answer: String(answer ?? "").trim(),
    answer_key: answerKey(answer),
    says: says === "accept" ? "accept" : "reject",
    from_table,
    from_id,
  };
}

// What one decision is about, as one string: two decisions with the same
// identity are about the same answer.
export const identityOf = (d) => [d.course, d.kind, d.item, d.kind === "card" ? answerKey(d.back) : "", d.kind === "card" ? d.direction : "", answerKey(d.answer_key ?? d.answer)].join("\u0001");

// Decision rows (as read from answer_decisions) arranged for marking:
//   cards: { "cardId:direction": [{ back, key, answer, says }] }
//   items: { itemKey: [{ key, answer, says }] }
export function decisionMaps(rows) {
  const cards = {};
  const items = {};
  for (const r of rows || []) {
    const entry = { key: r.answer_key || answerKey(r.answer), answer: r.answer, says: r.says };
    if (r.kind === "card") (cards[`${r.item}:${r.direction}`] ||= []).push({ ...entry, back: r.back });
    else (items[r.item] ||= []).push(entry);
  }
  return { cards, items };
}

// The answers a card takes beyond its own: the student's own accepted
// answers (`own`, as card_alternates has them for this card and direction),
// less those the owner marked wrong, plus those the owner accepted.
// `card` is the app's card: { id, shownDir, b }.
export function cardAlternates(own, cards, card) {
  const list = (cards?.[`${card.id}:${card.shownDir}`] || []).filter((d) => d.back === answerKey(card.b));
  const rejected = new Set(list.filter((d) => d.says === "reject").map(looseOf));
  return [
    ...(own || []).filter((a) => !rejected.has(looseAnswerKey(a))),
    ...list.filter((d) => d.says === "accept").map((d) => d.answer),
  ];
}

// The lines an exercise item takes as right beyond its key: the student's
// own accepted lines (`own`, a Set or list), less those the owner marked
// wrong, plus those the owner accepted.
export function itemAccepted(own, items, key) {
  const list = items?.[key] || [];
  const rejected = new Set(list.filter((d) => d.says === "reject").map(looseOf));
  const out = new Set([...(own || [])].filter((l) => !rejected.has(looseAnswerKey(l))));
  for (const d of list) if (d.says === "accept") out.add(d.answer);
  return out;
}

// Whether the owner marked this line wrong for this item.
export const itemRejected = (items, key, line) => decidedSays(items?.[key], line) === "reject";

// The lines the owner marked wrong, carried with a student's accepted lines
// (exerciseApi's loadAccepted) under a key no item has, so the pages that copy
// that map keep them: { [REJECTED]: { [item key]: [answers] } }.
export const REJECTED = "\u0000rejected";
export const rejectedLinesOf = (items) => {
  const out = {};
  for (const [key, list] of Object.entries(items || {})) {
    const lines = list.filter((d) => d.says === "reject").map((d) => d.answer ?? d.key);
    if (lines.length) out[key] = lines;
  }
  return out;
};
// Whether the owner marked this line wrong for this item, read from that map.
export const lineRejected = (accepted, key, line) => {
  const loose = looseAnswerKey(line);
  return (accepted?.[REJECTED]?.[key] || []).some((l) => looseAnswerKey(l) === loose);
};

// Every accepted answer the page reads, both kinds, for one course. Before
// migration_039 is run (or when the read fails) there are none, and the app
// marks as it did before.
//
// One read serves everything that asks within a minute: the Cards page, the
// Exercises and Dialogues pages and Stats each asked for the same list, a
// trip to the database apiece (code review, 2026-12-03). A read that failed
// is not kept.
const DECISIONS_KEPT_MS = 60_000;
const decisionsKept = new WeakMap(); // Supabase client -> { [course]: { at, promise } }
export function loadDecisions({ supabase, course }) {
  const which = course === "es" ? "es" : "fr";
  let kept = decisionsKept.get(supabase);
  if (!kept) decisionsKept.set(supabase, (kept = {}));
  const have = kept[which];
  if (have && Date.now() - have.at < DECISIONS_KEPT_MS) return have.promise;
  const mine = { at: Date.now(), promise: null };
  mine.promise = readDecisions(supabase, which).then(({ maps, failed }) => {
    if (failed && kept[which] === mine) delete kept[which];
    return maps;
  }, (e) => {
    if (kept[which] === mine) delete kept[which];
    throw e;
  });
  kept[which] = mine;
  return mine.promise;
}

async function readDecisions(supabase, which) {
  const rows = [];
  let failed = false;
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(DECISIONS_TABLE)
      .select("kind, item, back, direction, answer, answer_key, says")
      .eq("course", which)
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) { failed = true; break; }
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return { maps: decisionMaps(rows), failed };
}

// The owner's decision on one answer, on the server: "accept", "reject" or
// null (none, or before migration_039). `db` is a Supabase client.
export async function decisionFor(db, { course, kind, item, back = "", direction = "", answer }) {
  const want = decisionRow({ course, kind, item, back, direction, answer, says: "accept" });
  try {
    const { data, error } = await db
      .from(DECISIONS_TABLE)
      .select("says, answer, answer_key")
      .eq("course", want.course).eq("kind", want.kind).eq("item", want.item)
      .eq("back", want.back).eq("direction", want.direction)
      .limit(200);
    if (error) return null;
    return decidedSays((data || []).map((r) => ({ key: r.answer_key, answer: r.answer, says: r.says })), answer);
  } catch {
    return null;
  }
}

// Keep one decision, replacing an earlier one on the same answer: the
// owner's latest word wins. Returns { ok } or { error }.
export async function saveDecision(db, row) {
  try {
    const { error } = await db.from(DECISIONS_TABLE).upsert(
      { ...row, decided_at: new Date().toISOString() },
      { onConflict: "course,kind,item,back,direction,answer_key" },
    );
    return error ? { error: error.message } : { ok: true };
  } catch (e) {
    return { error: e?.message || String(e) };
  }
}

// What a student is told when the owner has already decided their answer.
export const DECIDED_RIGHT = "This answer has already been checked and accepted for this card.";
export const DECIDED_WRONG = "This answer has already been checked and marked wrong, so it can’t be accepted.";
export const DECIDED_RIGHT_EXERCISE = "This answer has already been checked and accepted.";
