// Shared code, not a route. This was POST /api/split-senses; nothing in the
// app called it any more, so it moved here (2026-10-06) to stop counting
// toward the Hobby plan's 12 routes. scripts/fix-multi-sense.mjs imports the
// prompt, tool and model from it; its handler went on 2026-12-19.
//
// Decides which cards are secretly two cards.
//
// The cahier parser sometimes emits one card for two headwords that share a
// spelling — "les frais" (costs) and "frais" (fresh) become a single card
// backed by "the costs; the expenses; fresh". That card is unstudiable: there
// is no single right answer, so FSRS has nothing to schedule on.
//
// scripts/fix-multi-sense.mjs shortlists candidates with lib/multiSense (cheap,
// local, over-selects) and sends them to Claude in batches. Claude is asked to make
// the actual call — split or keep — because getting the FRONT right for each
// sense is the part that needs judgement: the noun keeps its article ("les
// frais"), the adjective doesn't ("frais"), a verb goes to the infinitive.
//
// Nothing is written here. The script performs the writes
// (scripts/lib/multiSenseWrites.mjs).

export const MODEL = "claude-opus-5";
export const MAX_CARDS = 25;

export const SYSTEM_PROMPT = `You are auditing a French flashcard deck built from a learner's class notebook. Each card has a French front and an English back.

Some cards conflate two DIFFERENT French headwords that happen to share a spelling. The classic case:

  front: "les frais"   back: "the costs; the expenses; fresh"

"les frais" is a plural noun meaning costs/expenses. "frais" is a separate adjective meaning fresh. One card cannot teach both — there is no single correct answer to type — so it must become two cards:

  { front: "les frais",  back: "the costs / the expenses" }
  { front: "frais (adj)", back: "fresh" }

Your job, for each card: decide whether it is ONE headword or SEVERAL, and when it is several, write the correct card for each.

SPLIT when the glosses belong to different words:
- Different parts of speech (a noun gloss and an adjective gloss; a noun and a verb).
- Unrelated meanings that only share a spelling (homographs).

KEEP when the glosses are one word's near-synonyms or shades of one meaning:
- "to unload / to discharge" — one verb, two English renderings.
- "gros, grosse" — one adjective, masculine and feminine.
- "un vendeur / une vendeuse" — one noun, two genders.
- "half; the middle" — genuinely close senses of one noun; keep unless the French really is two words.
- Anything where you are not confident it's two headwords. Keeping a slightly untidy card is much better than inventing a wrong one.

When you split, get the FRONT right for each sense — this is the whole point:
- Nouns carry their article and number as the deck writes them: "les frais", "une colline", "le verre".
- Adjectives are bare and tagged: "frais (adj)", "léger (adj)".
- Verbs are infinitives: "louer", "geler".
- Never leave two split cards with the same front. If you cannot give them distinct, correct fronts, KEEP instead.
- Never put English on the front, and never invent a French word that wasn't implied by the original front.

Backs: use " / " between near-synonyms of the one sense you kept for that card. Never use a semicolon.
Category: keep the original card's category unless the split clearly changes it ("vocab" single words, "expr" multi-word expressions, "gram" grammar, "pron" pronunciation).

Call report_splits exactly once, with one entry for every card you were given, in the order given.`;

export const REPORT_TOOL = {
  name: "report_splits",
  description:
    "Report, for every card you were given, whether it should be split into separate headwords and what those cards should be.",
  input_schema: {
    type: "object",
    properties: {
      results: {
        type: "array",
        description: "One entry per input card, in the same order.",
        items: {
          type: "object",
          properties: {
            row_id: { type: "string", description: "The row_id of the card, echoed back exactly." },
            action: {
              type: "string",
              enum: ["split", "keep"],
              description: "\"split\" if this is more than one headword, otherwise \"keep\".",
            },
            reason: {
              type: "string",
              description: "One short sentence the learner will read, saying why.",
            },
            cards: {
              type: "array",
              description:
                "When action is \"split\", the 2+ cards to replace it with. Omit or leave empty when keeping.",
              items: {
                type: "object",
                properties: {
                  front: { type: "string", description: "French side." },
                  back: { type: "string", description: "English side." },
                  category: { type: "string", enum: ["vocab", "expr", "gram", "pron"] },
                },
                required: ["front", "back", "category"],
              },
            },
          },
          required: ["row_id", "action", "reason"],
        },
      },
    },
    required: ["results"],
  },
};
