// The deck as the browser keeps it between visits (src/useUserDeck.js): the
// field names once, then each card as a list of its values. Written as
// objects, a French deck of several thousand cards was too big to keep, so
// every visit began with "Loading…" (code review, 2026-12-03). Pure.

export function packCards(cards) {
  const keys = cards.length ? Object.keys(cards[0]) : [];
  return { keys, rows: cards.map((c) => keys.map((k) => c[k])) };
}

// The cards back, field for field; null for anything that isn't a packed deck.
export function unpackCards(packed) {
  if (!packed || Array.isArray(packed) || !Array.isArray(packed.keys) || !Array.isArray(packed.rows)) return null;
  return packed.rows.map((row) => Object.fromEntries(packed.keys.map((k, i) => [k, row[i]])));
}
