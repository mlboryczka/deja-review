// The lesson panel: its tabs, and the rules its layout has to keep.
//
// Everything here is read back from the lesson data rather than typed in, so
// adding a second lesson or renaming a section can't silently go stale. The
// deck served to the app IS the lesson's own cards. The once-per-mount sync
// still sends its writes; this suite's stand-in serves reads only and
// does not look at them. lesson-sync.mjs is where the sync's writes
// are checked.

import { openApp, finish, checker, sessionCounter } from "../harness.mjs";
import LESSON from "../../src/data/lessons/imperatif.js";

const ck = checker();

// Serve the lesson's own cards as the deck.
const rows = LESSON.cards.map(([front, back, category], i) => ({
  id: i + 1,
  front,
  back,
  category,
  dates: [],
  flagged_for_review: false,
  batch_id: null,
  source: `lesson:${LESSON.id}`,
  next_due_at: null,
  lapses: 0,
  stability: null,
  difficulty: null,
  fsrs_state: 0,
  reps: 0,
  last_review: null,
  last_answer_correct: null,
}));

// None of these cards has been answered, so the lesson is off on Cards
// (lib/lessonChoice.js) and Cards would have nothing to show. The student has
// switched it on, which is where these checks start.
const route = async (page) => {
  await page.route("**/rest/v1/user_cards**", async (r) => {
    if (r.request().method() !== "GET") return r.continue();
    await r.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(rows),
    });
  });
  await page.route("**/auth/v1/user**", async (r) => {
    if (r.request().method() === "OPTIONS") return r.continue();
    await r.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        id: "00000000-0000-0000-0000-000000000001",
        email: "test@example.com",
        aud: "authenticated",
        user_metadata: { lessons_in_cards: { [LESSON.id]: true } },
      }),
    });
  });
};

const { browser, page } = await openApp({ width: 1400, height: 900, route });

console.log(`  fixture: ${rows.length} cards from "${LESSON.title}"`);

// ── Get into the lesson ───────────────────────────────────────────────
// Click through the nav the way a person does: Lessons, then the lesson.
// The Lessons button holds its icons as well as its word, so it is found by
// its text as a whole. (Looking for an element with no children whose text is
// "Lessons" found nothing, and this click silently never happened — harmless
// while the lessons were always listed, fatal now that they drop down.)
await page.evaluate(() => {
  [...document.querySelectorAll("aside button")]
    .find((b) => b.textContent.trim() === "Lessons")?.click();
});
await page.waitForTimeout(400);
// L'impératif is in no stage, so it is under "More lessons", closed until
// pressed (2026-11-25).
await page.evaluate(() => {
  [...document.querySelectorAll("aside button[aria-expanded=false]")]
    .find((b) => b.textContent.trim() === "More lessons")?.click();
});
await page.waitForTimeout(400);
await page.evaluate((title) => {
  const n = [...document.querySelectorAll("aside *")].filter(
    (x) => x.textContent.trim() === title && !x.children.length
  ).pop();
  for (let el = n; el; el = el.parentElement) { el.click(); if (el.tagName === "BUTTON") break; }
}, LESSON.title);
await page.waitForTimeout(600);

// ── The lesson names itself as written ────────────────────────────────
// Requirement: the badge and the filter chip show the lesson's title. A title
// is a name, so it appears the way the lesson spells it — not case-folded.
const naming = await page.evaluate((title) => {
  const wanted = title.toLowerCase();
  const hits = [...document.querySelectorAll("div, button, span")]
    .filter((el) => el.textContent.trim().toLowerCase().startsWith(wanted))
    .filter((el) => ![...el.children].some((c) => c.textContent.trim().toLowerCase().startsWith(wanted)))
    .map((el) => ({
      text: el.textContent.trim(),
      transform: getComputedStyle(el).textTransform,
      rendered: el.getBoundingClientRect().width > 0,
    }))
    .filter((h) => h.rendered);
  return hits;
}, LESSON.title);

ck(
  "the lesson names itself somewhere on the study screen",
  naming.length > 0,
  naming.map((n) => n.text).join(" | ")
);
ck(
  "and does so as written, not case-folded",
  naming.every((n) => n.transform === "none"),
  naming.map((n) => `${n.text}=${n.transform}`).join(" | ")
);

// ── Open the notes ────────────────────────────────────────────────────
await page.evaluate(() => document.querySelector("[data-lesson-toggle]")?.click());
await page.waitForTimeout(700);

ck("the lesson notes panel opens", (await page.$("[data-lesson-panel]")) !== null);

// ── Laura's PDF, not the rewritten notes ──────────────────────────────
//
// Owner, 2026-11-29: the panel shows the lesson's own PDF from Laura, and the
// notes rewritten for the app stay unshown. The PDF comes from the private
// storage bucket, which this mock doesn't serve, so the panel can only be
// checked for holding the PDF's place and for showing no notes.
ck("the panel holds the lesson's PDF", (await page.$("[data-lesson-panel] [data-lesson-pdf]")) !== null);
ck("and none of the rewritten notes' sections",
  (await page.$$("[data-lesson-panel] [role=tab]")).length === 0);

// ── The panel stays up while you work the card ────────────────────────
//
// Requirement: the notes are reference material you keep beside the work, so
// nothing ambient may put them away. Written as the things a person actually
// does mid-answer — click the card, click into the answer box, type, press
// Escape to clear a field — not as "the dismiss handler is gone".
const stillOpen = async (what) =>
  ck(`${what} leaves the notes open`, (await page.$("[data-lesson-panel]")) !== null);

// A real click at the centre of the card itself (the element that turns), not a
// script click on an outer frame that the card never hears.
{
  const box = await page.evaluate(() => {
    const el = [...document.querySelectorAll("div")].find((d) => getComputedStyle(d).transformStyle === "preserve-3d");
    const r = el?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  });
  if (box) await page.mouse.click(box.x, box.y);
}
await page.waitForTimeout(400);
await stillOpen("clicking the card");

await page.keyboard.press("Escape");
await page.waitForTimeout(400);
await stillOpen("pressing Escape");

// ── ...and the ✕ does close it ────────────────────────────────────────
await page.evaluate(() => {
  const panel = document.querySelector("[data-lesson-panel]");
  [...panel.querySelectorAll("button")].find((b) => b.textContent.trim() === "✕").click();
});
await page.waitForTimeout(700);
ck("the ✕ closes the panel", (await page.$("[data-lesson-panel]")) === null);

// ── The lesson's progress in its top bar ─────────────────────────────
// Requirement: inside a lesson, the bar says about how many of its cards are
// remembered, out of the lesson's size. It is read when a block is dealt and
// at the checkpoint, never after each answer.
// Entering a lesson deals a new block, and a new block starts at its first
// card. It used to keep the card on screen by jumping to wherever that card
// landed in the shuffled block — card 35 of 50 on one run, skipping 34 cards
// and ending the block after 16 answers.
{
  const c = await sessionCounter(page);
  ck("the lesson's block starts at card 1", c?.index === 1 && c?.total === 50, JSON.stringify(c));
}
const barText = () => page.evaluate(() => document.querySelector("[data-lesson-progress]")?.textContent.trim() || null);
const total = LESSON.cards.length;
const startBar = `0/${total} remembered`;
ck("the bar shows the lesson's progress", (await barText()) === startBar, await barText());
// Answer the card for real: on a card not yet turned over the first press only
// turns it, so press until the counter moves on (at most three times).
{
  let c = await sessionCounter(page);
  for (let i = 0; i < 3 && c?.index === 1; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(300);
    c = await sessionCounter(page);
  }
  ck("a card was really answered (the counter moved on)", c?.index === 2, JSON.stringify(c));
}
ck("an answer does not move it", (await barText()) === startBar, await barText());
{
  // Work the rest of the block through to its checkpoint.
  let guard = 0;
  while (!(await page.$("[data-checkpoint]")) && guard++ < 120) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(110);
  }
}
ck("the block ends in a checkpoint", !!(await page.$("[data-checkpoint]")));
const shown = await barText();
const n = Number(/(\d+)\//.exec(shown || "")?.[1]);
// The block is the lesson's first 50 cards in teaching order, each met one way.
// Just answered right, each grammar card is very likely remembered; a phrase
// met only one way is not remembered yet — that needs both ways, which can't
// happen on its first day. So the figure moves by the grammar cards alone.
const firstFifty = LESSON.cards
  .map((c, i) => ({ category: c[2], rank: [LESSON.teachingOrder.indexOf(c[3]), i] }))
  .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1])
  .slice(0, 50);
const grammarInBlock = firstFifty.filter((c) => c.category === "G").length;
ck("at the checkpoint it moves by the grammar just learned, not the phrases met one way",
   Math.abs(n - grammarInBlock) <= 1, `${shown}; ${grammarInBlock} grammar cards in the block`);
ck("and the checkpoint names the lesson as what moved", await page.evaluate((t) =>
  document.querySelector("[data-checkpoint]").innerText.includes(t), LESSON.title));

await finish(browser, ck);
