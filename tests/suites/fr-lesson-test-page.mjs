// A French lesson's test in the browser, and French Stats by part
// (2026-12-01; owner: French and Spanish with "the same components at the
// same level of completion, same evaluation frameworks").
//
// What must hold, in plain words:
//   - Lessons has Test on a French lesson, and it opens the test;
//   - Leçon 1's test has Vocab, Grammar and Sentences, Grammar numbered 1 to
//     16 (être, every sentence of the sheet's one grammar exercise);
//   - a Vocab card is asked on the page: the right answer is marked Correct,
//     a wrong one is not, and the answer is saved to the French tables;
//   - Leçon 8, which has no grammar exercise, says so before Start, and its
//     test has Vocab and Sentences only (owner: "Test the sections it has");
//   - the test is saved under French's key, not Spanish's;
//   - French Stats shows Leçon 1 as Vocab, Grammar and Sentences, with the
//     French Exercises answer counted in Grammar, and Leçon 8 with no
//     Grammar row.
//
// The French deck is a stand-in: Leçon 1's and Leçon 8's first 25 cards, each
// studied French side up 30 days ago.

import { checker } from "../check.mjs";
import { openApp, pageOf, cardsSaved } from "../harness.mjs";
import lecon1 from "../../src/data/lessons/lecon1.js";
import lecon8 from "../../src/data/lessons/lecon8.js";

const ck = checker();
const DAY = 86400000, now = Date.now();
const USER = "00000000-0000-0000-0000-000000000001";
const cardsOf = (lesson, base) => lesson.cards.slice(0, 25).map(([front, back, category], i) => ({
  id: base + i, front, back, category, dates: [], flagged_for_review: false, batch_id: null, source: `lesson:${lesson.id}`,
  next_due_at: new Date(now + 10 * DAY).toISOString(), lapses: 0, stability: 20, difficulty: 5, fsrs_state: 2, reps: 3,
  last_review: new Date(now - 30 * DAY).toISOString(), last_answer_correct: true,
  en_stability: null, en_difficulty: null, en_fsrs_state: 0, en_reps: 0, en_lapses: 0, en_next_due_at: null, en_last_review: null, en_last_answer_correct: null,
}));
const deck = [...cardsOf(lecon1, 9000), ...cardsOf(lecon8, 9100)];
const byId = new Map(deck.map((c) => [c.id, c]));
const saved = [], metadata = [];
const bodyOf = (r) => { try { return JSON.parse(r.request().postData() || "null"); } catch { return null; } };
// One French Exercises answer, Leçon 1's first être sentence, right.
const exerciseAnswers = [{ item_key: "lecon1/1/1", typed: "suis", verdict: "right", marked_by: "key", note: null, correct: null, answered_at: new Date(now - 2 * DAY).toISOString(), hints: 0 }];

const { browser, page } = await openApp({
  ready: "[data-module]",
  route: async (p) => {
    await p.evaluate((u) => localStorage.setItem(`course:${u}`, "fr"), USER);
    await p.route("**/rest/v1/user_cards*", (r) =>
      r.request().method() === "GET" ? r.fulfill({ json: pageOf(r.request().url(), deck) }) : cardsSaved(r));
    await p.route("**/rest/v1/card_reviews*", (r) => {
      if (r.request().method() === "GET") return r.fulfill({ json: [] });
      const b = bodyOf(r);
      saved.push(...(Array.isArray(b) ? b : [b]));
      return r.fulfill({ status: 201, json: [] });
    });
    await p.route("**/rest/v1/exercise_answers*", (r) =>
      r.request().method() === "GET" ? r.fulfill({ json: pageOf(r.request().url(), exerciseAnswers) }) : r.fulfill({ status: 201, json: [] }));
    // What the account is asked to keep: the lesson tests among it.
    await p.route("**/auth/v1/user*", (r) => {
      if (r.request().method() === "PUT") metadata.push(bodyOf(r)?.data || {});
      return r.fallback();
    });
  },
});
try {
  await page.click('[data-tour="nav-lessons"]');
  await page.waitForSelector("[data-lesson-test-open='lecon1']", { timeout: 10000 });
  ck("Lessons has Test on Leçon 1", true);

  // Leçon 8 first: no grammar exercise, so no Grammar section.
  await page.click("[data-lesson-test-open='lecon8']");
  await page.waitForSelector("[data-lesson-test-start]:not([disabled])", { timeout: 10000 });
  const intro8 = await page.textContent("[data-lesson-test-by-kind]");
  ck("Leçon 8 says before Start that it has two sections and no Grammar", /This test has two sections/.test(intro8) && /no Grammar section/.test(intro8), intro8);
  await page.click("[data-lesson-test-start]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 10000 });
  const titles8 = await page.$$eval("[data-lesson-test-part]", (els) => els.map((el) => el.getAttribute("data-lesson-test-part")).join());
  ck("Leçon 8's test has Vocab and Sentences only", titles8 === "words,text", titles8);
  await page.click("[data-lesson-test-back]");

  await page.waitForSelector("[data-lesson-test-open='lecon1']", { timeout: 10000 });
  await page.click("[data-lesson-test-open='lecon1']");
  await page.waitForSelector("[data-lesson-test-start]:not([disabled])", { timeout: 10000 });
  const intro1 = await page.textContent("[data-lesson-test-by-kind]");
  ck("Leçon 1 has three sections", /This test has three sections/.test(intro1), intro1);
  await page.click("[data-lesson-test-start]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 10000 });
  await page.waitForTimeout(800);
  const layout = await page.evaluate(() => ({
    titles: [...document.querySelectorAll("[data-lesson-test-part]")].map((el) => el.querySelector("span")?.textContent).join(),
    numbers: [...document.querySelectorAll("[data-lesson-test-part='grammar'] [data-ex-number]")].map((el) => el.textContent.trim()).join(),
    hints: document.querySelectorAll("[data-ex-hint-btn], [data-dialogue-hint-btn]").length,
    exercice: /Ejercicio/.test(document.querySelector("[data-lesson-test-part='grammar']")?.textContent || ""),
  }));
  ck("the sections are Vocab, Grammar and Sentences", layout.titles === "Vocab,Grammar,Sentences", layout.titles);
  ck("Grammar is numbered 1 to 16", layout.numbers === Array.from({ length: 16 }, (_, i) => i + 1).join(), layout.numbers);
  ck("no Hint button anywhere", layout.hints === 0, String(layout.hints));
  ck("no Spanish heading in a French test", !layout.exercice);

  const key = await page.getAttribute("[data-test-card]", "data-test-card");
  const [id, dir] = key.split(":");
  const c = byId.get(Number(id));
  const right = (dir === "fr" ? c.back : c.front).split(/[;,(/]/)[0].trim();
  await page.fill("[data-test-card-input]", right);
  await page.press("[data-test-card-input]", "Enter");
  await page.waitForSelector("[data-test-card-verdict]", { timeout: 5000 });
  const v1 = await page.getAttribute("[data-test-card-verdict]", "data-test-card-verdict");
  ck("the right answer is marked Correct", v1 === "correct" || v1 === "close", `${v1} for "${right}"`);
  await page.click("[data-test-card-next]");
  await page.waitForSelector("[data-test-card-input]", { timeout: 5000 });
  await page.fill("[data-test-card-input]", "zzzz");
  await page.press("[data-test-card-input]", "Enter");
  await page.waitForSelector("[data-test-card-verdict]", { timeout: 5000 });
  ck("a wrong answer is marked wrong", (await page.getAttribute("[data-test-card-verdict]", "data-test-card-verdict")) === "wrong");
  await page.click("[data-test-card-next]");
  await page.waitForTimeout(800);
  const fig = await page.textContent("[data-lesson-test-figure='words']");
  ck("Vocab counts both answers, one right", /^2 of 20 cards answered · 1 right/.test(fig), fig);
  const rows = saved.filter((r) => r && r.card_id != null);
  ck("each answer is saved to the French record of answers", rows.length === 2, JSON.stringify(rows.map((r) => [r.card_id, r.correct])));
  const keys = metadata.flatMap((d) => Object.keys(d));
  ck("the test is kept under French's key, not Spanish's", keys.includes("lesson_tests") && !keys.includes("es_lesson_tests"), keys.join());
  ck("with Leçon 1's test under way", metadata.some((d) => d.lesson_tests?.lecon1?.test?.design === "kind"));
  await page.click("[data-lesson-test-back]");

  // French Stats: each lesson by the test's sections.
  await page.click('[data-tour="nav-stats"]');
  // The stages fold their lessons away (Lessons 1–5, Lessons 6–10): open each.
  await page.waitForSelector("[data-stats-area^='group:']", { timeout: 15000 });
  for (const g of await page.$$("[data-stats-area^='group:']")) await g.click();
  await page.waitForSelector("[data-stats-area='lesson:lecon1'] [data-stats-part]", { timeout: 15000 });
  const parts1 = await page.$$eval("[data-stats-area='lesson:lecon1'] [data-stats-part]", (els) => els.map((el) => el.getAttribute("data-stats-part")).join());
  ck("Stats shows Leçon 1 as Vocab, Grammar and Sentences", parts1 === "words,grammar,text", parts1);
  const grammar1 = await page.textContent("[data-stats-area='lesson:lecon1'] [data-stats-part='grammar']");
  ck("its Grammar counts the French Exercises answer: 1 of 16 items right", /1 of 16 items right/.test(grammar1), grammar1);
  const parts8 = await page.$$eval("[data-stats-area='lesson:lecon8'] [data-stats-part]", (els) => els.map((el) => el.getAttribute("data-stats-part")).join());
  ck("and Leçon 8 with no Grammar row", parts8 === "words,text", parts8);
} finally {
  await browser.close();
}
ck.done();
