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
//   - the owner's answer on a Morning review card, applied with
//     scripts/answer-decisions.mjs --decide;
//   - the owner's earlier calls, brought in once with
//     scripts/answer-decisions.mjs --apply.

export const DECISIONS_TABLE = "answer_decisions";

// An answer as compared: lowercased, spaces collapsed and trimmed. Accents
// stay, because in Spanish one can change a verb's tense.
export const answerKey = (text) => String(text ?? "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();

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
  const rejected = new Set(list.filter((d) => d.says === "reject").map((d) => d.key));
  return [
    ...(own || []).filter((a) => !rejected.has(answerKey(a))),
    ...list.filter((d) => d.says === "accept").map((d) => d.answer),
  ];
}

// The lines an exercise item takes as right beyond its key: the student's
// own accepted lines (`own`, a Set or list), less those the owner marked
// wrong, plus those the owner accepted.
export function itemAccepted(own, items, key) {
  const list = items?.[key] || [];
  const rejected = new Set(list.filter((d) => d.says === "reject").map((d) => d.key));
  const out = new Set([...(own || [])].filter((l) => !rejected.has(answerKey(l))));
  for (const d of list) if (d.says === "accept") out.add(d.answer);
  return out;
}

// Whether the owner marked this line wrong for this item.
export const itemRejected = (items, key, line) =>
  (items?.[key] || []).some((d) => d.says === "reject" && d.key === answerKey(line));

// Every accepted answer the page reads, both kinds, for one course. Before
// migration_039 is run (or when the read fails) there are none, and the app
// marks as it did before.
export async function loadDecisions({ supabase, course }) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(DECISIONS_TABLE)
      .select("kind, item, back, direction, answer, answer_key, says")
      .eq("course", course === "es" ? "es" : "fr")
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) break;
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return decisionMaps(rows);
}

// The owner's decision on one answer, on the server: "accept", "reject" or
// null (none, or before migration_039). `db` is a Supabase client.
export async function decisionFor(db, { course, kind, item, back = "", direction = "", answer }) {
  const want = decisionRow({ course, kind, item, back, direction, answer, says: "accept" });
  try {
    const { data, error } = await db
      .from(DECISIONS_TABLE)
      .select("says")
      .eq("course", want.course).eq("kind", want.kind).eq("item", want.item)
      .eq("back", want.back).eq("direction", want.direction).eq("answer_key", want.answer_key)
      .limit(1);
    if (error) return null;
    return data?.[0]?.says || null;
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
