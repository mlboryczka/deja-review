// A Spanish lesson test of sentences alone, in the browser (owner,
// 2026-12-11: "don't keep vocab and grammar, it's a waste of time"). Lesson 1
// has test sentences (src/data/exercises/es/pruebas.js), so its test is 20 of
// them to translate into Spanish.
//
// What must hold, in plain words:
//   - before Start, the test says it asks 20 sentences picked from the ones
//     written for the lesson, and that you pass with 16;
//   - after Start there is one section, Sentences, with one instruction and
//     20 sentences numbered 1 to 20, and no Vocab or Grammar and no Hint;
//   - a sentence answered with the key's answer is marked right, and the
//     section's figure counts it.
//
// The deck is Lesson 1's cards. Marking by the server is refused here, so
// only the key's own verdict shows, as when the server can't be reached.

import { checker } from "../check.mjs";
import { openApp, pageOf, cardsSaved } from "../harness.mjs";
import leccion1 from "../../src/data/lessons/es/leccion1.js";
import { EXERCISES_BY_ID } from "../../src/data/exercises/es/index.js";
import { findItem } from "../../src/lib/exerciseMarking.js";

const ck = checker();
const DAY = 86400000, now = Date.now();
const USER = "00000000-0000-0000-0000-000000000001";
const deck = leccion1.cards.map(([front, back, category], i) => ({
  id: 9100 + i, front, back, category, dates: [], flagged_for_review: false, batch_id: null, source: "lesson:leccion1",
  next_due_at: new Date(now + 10 * DAY).toISOString(), lapses: 0, stability: 20, difficulty: 5, fsrs_state: 2, reps: 3,
  last_review: new Date(now - 30 * DAY).toISOString(), last_answer_correct: true,
  en_stability: null, en_difficulty: null, en_fsrs_state: 0, en_reps: 0, en_lapses: 0, en_next_due_at: null, en_last_review: null, en_last_answer_correct: null,
}));

let refuseAccount = false, accountSaves = 0;
const { browser, page } = await openApp({
  ready: "[data-module]",
  route: async (p) => {
    await p.evaluate((u) => localStorage.setItem(`course:${u}`, "es"), USER);
    await p.route("**/rest/v1/es_user_cards*", (r) => (r.request().method() === "GET" ? r.fulfill({ json: pageOf(r.request().url(), deck) }) : cardsSaved(r)));
    await p.route("**/auth/v1/user*", (r) => {
      if (r.request().method() !== "PUT") return r.continue();
      accountSaves++;
      return refuseAccount ? r.fulfill({ status: 503, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"message":"down"}' }) : r.continue();
    });
    await p.route("**/api/review-answer", (r) => r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "not here" }) }));
  },
});
try {
  await page.click('[data-tour="nav-lessons"]');
  await page.waitForSelector("[data-lesson-test-open='leccion1']", { timeout: 10000 });
  await page.click("[data-lesson-test-open='leccion1']");
  await page.waitForSelector("[data-lesson-test-start]:not([disabled])", { timeout: 10000 });
  const intro = await page.textContent("[data-lesson-test-by-sentences]").catch(() => "");
  ck("before Start: 20 sentences, picked from the ones written for the lesson, 16 to pass", /asks 20 sentences to translate into Spanish, picked from \d+ written for this lesson/.test(intro) && /16 of 20/.test(intro), intro);
  refuseAccount = true;
  await page.click("[data-lesson-test-start]");
  await page.waitForSelector("[data-lesson-test-part='text'] [data-ex-item]", { timeout: 10000 });
  await page.waitForTimeout(500);
  // A lesson test is kept on the account. A save that failed used to say
  // nothing, and the test was gone at the next visit (2026-12-19).
  await page.waitForSelector("[data-unsaved]", { timeout: 8000 }).catch(() => {});
  ck("a test that couldn't be saved says so, on the test's own page", !!(await page.$("[data-unsaved]")) && await page.$eval("[data-unsaved]", (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.bottom <= innerHeight; }));
  const tries = accountSaves;
  refuseAccount = false;
  await page.waitForFunction(() => !document.querySelector("[data-unsaved]"), null, { timeout: 15000 }).catch(() => {});
  ck("and is saved again by itself, and the notice goes", accountSaves > tries && !(await page.$("[data-unsaved]")), `${accountSaves} saves`);
  const layout = await page.evaluate(() => {
    const part = document.querySelector("[data-lesson-test-part='text']");
    return {
      parts: [...document.querySelectorAll("[data-lesson-test-part]")].map((el) => el.querySelector("span")?.textContent),
      numbers: [...part.querySelectorAll("[data-ex-number]")].map((el) => el.textContent.trim()),
      keys: [...part.querySelectorAll("[data-ex-item]")].map((el) => el.dataset.exItem),
      instructions: [...part.querySelectorAll("[data-lesson-test-instruction]")].map((el) => el.textContent),
      cards: document.querySelectorAll("[data-test-card]").length,
      hints: document.querySelectorAll("[data-ex-hint-btn], [data-dialogue-hint-btn]").length,
      figure: document.querySelector("[data-lesson-test-figure='text']")?.textContent,
    };
  });
  ck("one section, Sentences", layout.parts.join() === "Sentences", layout.parts.join());
  ck("20 sentences numbered 1 to 20, all from Lesson 1's test sentences", layout.numbers.join() === Array.from({ length: 20 }, (_, i) => i + 1).join()
    && layout.keys.length === 20 && layout.keys.every((k) => k.startsWith("prueba-leccion1/")), layout.numbers.join());
  ck("one instruction: Translate each sentence into Spanish.", layout.instructions.join("|") === "Translate each sentence into Spanish.", layout.instructions.join("|"));
  ck("no flashcards and no Hint", layout.cards === 0 && layout.hints === 0);
  ck("the figure starts at 0 of 20, 16 needed", layout.figure === "0 of 20 sentences answered · 0 right · 16 needed", layout.figure);

  const key = layout.keys[0];
  const item = findItem(EXERCISES_BY_ID, key).item;
  const box = `[data-ex-item='${key}']`;
  await page.fill(`${box} input`, item.answer);
  await page.click(`${box} [data-ex-check]`);
  await page.waitForSelector(`${box} [data-ex-verdict]`, { timeout: 5000 });
  const verdict = await page.getAttribute(`${box} [data-ex-verdict]`, "data-ex-verdict");
  ck("the key's answer is marked right", verdict === "right", `${verdict} for "${item.answer}"`);
  await page.waitForTimeout(300);
  const fig = await page.textContent("[data-lesson-test-figure='text']");
  ck("and counted", fig === "1 of 20 sentences answered · 1 right · 16 needed", fig);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
} finally {
  await browser.close();
}
ck.done();
