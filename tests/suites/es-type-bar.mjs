// The card-type bar on Spanish flashcards has no Grammar button (owner,
// 2026-11-29: "get rid of the grammar section"). Spanish flashcards are words
// and phrases only (2026-10-25), so Grammar could only ever say "You're all
// caught up".
//
// What must hold, in plain words:
//   - in Spanish the bar is All, Vocab, Phrases;
//   - a Spanish set kept under Grammar from before comes back as All, with
//     cards to study;
//   - in French the bar still has Grammar.

import { checker } from "../check.mjs";
import { openApp, pageOf, cardsSaved } from "../harness.mjs";
import leccion1 from "../../src/data/lessons/es/leccion1.js";

const ck = checker();
const DAY = 86400000, now = Date.now();
const USER = "00000000-0000-0000-0000-000000000001";
const deck = leccion1.cards.slice(0, 25).map(([front, back, category], i) => ({
  id: 9000 + i, front, back, category, dates: [], flagged_for_review: false, batch_id: null, source: "lesson:leccion1",
  next_due_at: new Date(now - DAY).toISOString(), lapses: 0, stability: 5, difficulty: 5, fsrs_state: 2, reps: 2,
  last_review: new Date(now - 6 * DAY).toISOString(), last_answer_correct: true,
  en_stability: null, en_difficulty: null, en_fsrs_state: 0, en_reps: 0, en_lapses: 0, en_next_due_at: null, en_last_review: null, en_last_answer_correct: null,
}));

const bar = (page) => page.$$eval("[data-type-filter] button", (els) => els.map((el) => el.textContent.trim()));

// Spanish, with a set kept under Grammar.
{
  const { browser, page } = await openApp({
    ready: "[data-type-filter]",
    route: async (p) => {
      await p.evaluate((u) => {
        localStorage.setItem(`course:${u}`, "es");
        localStorage.setItem(`study-place:es:${u}`, JSON.stringify({ v: 1, current: { typeFilter: "grammar", lessonFilter: "all", scope: "all" }, sets: {} }));
      }, USER);
      await p.route("**/rest/v1/es_user_cards*", (r) =>
        r.request().method() === "GET" ? r.fulfill({ json: pageOf(r.request().url(), deck) }) : cardsSaved(r));
    },
  });
  try {
    const labels = await bar(page);
    ck("Spanish: the bar is All, Vocab, Phrases", labels.join(",") === "All,Vocab,Phrases", labels.join(", "));
    await page.waitForTimeout(800);
    const caughtUp = await page.$$eval("p", (els) => els.some((el) => /all caught up/i.test(el.textContent)));
    ck("Spanish: a set kept under Grammar comes back with cards to study", !caughtUp);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  } finally {
    await browser.close();
  }
}

// French.
{
  const { browser, page } = await openApp({ ready: "[data-type-filter]" });
  try {
    const labels = await bar(page);
    ck("French: the bar still has Grammar", labels.join(",") === "All,Grammar,Vocab,Phrases", labels.join(", "));
  } finally {
    await browser.close();
  }
}

ck.done();
