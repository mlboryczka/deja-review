// Typed flashcard answers, kept with their verdict (card_answers,
// migration_042; owner, 2026-12-21: every typed answer is kept with who marked
// it). The page keeps the ones its own key marked; the server keeps the ones it
// or Claude marked (api/_lib/cardMark.js).

import { missingTable } from "./dealLog.js";

// Before migration_042 there is no table: asked once, then left alone until the
// page is loaded again.
let noTable = false;

const line = (v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 300);

export function cardAnswerRow({ userId, course, card_id, direction, french, english, expected, typed, place = "cards", mark }) {
  return {
    user_id: userId,
    course: course === "es" ? "es" : "fr",
    card_id: line(card_id),
    direction: direction === "en" ? "en" : "fr",
    place: place === "test" ? "test" : "cards",
    shown: line(direction === "en" ? english : french),
    expected: line(expected),
    typed: line(typed),
    verdict: mark.verdict,
    marked_by: "key",
    rule: mark.rule || null,
    note: mark.note || "",
    correct: mark.correct || "",
  };
}

// Never holds up the card: an answer that can't be kept is logged and let go.
export async function keepCardAnswer(db, row) {
  if (noTable) return;
  try {
    const { error } = await db.from("card_answers").insert(row);
    if (!error) return;
    if (missingTable(error)) noTable = true;
    else console.error("card_answers write failed:", error.message || error);
  } catch (e) {
    console.error("card_answers write failed:", e?.message || e);
  }
}

// How many typed flashcard answers since a moment were Almost, or null when it
// can't be read. A lesson test's vocab questions count too: they are cards.
export async function countAlmost(db, { userId, course, since }) {
  if (noTable) return null;
  try {
    const { count, error } = await db.from("card_answers").select("id", { count: "exact", head: true })
      .eq("user_id", userId).eq("course", course).eq("verdict", "almost").gte("answered_at", new Date(since).toISOString());
    if (error && missingTable(error)) noTable = true;
    return error ? null : count ?? 0;
  } catch {
    return null;
  }
}
