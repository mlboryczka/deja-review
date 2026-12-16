// Spanish words that share an English word, on the page (shared-english tests
// the rules). The owner, 2026-12-16, feedback #74 and #75.
//
// What must hold, in plain words, with "to show" on screen:
//   - typing enseñar on the mostrar card is right, and the answer side shows
//     both words, numbered;
//   - the answer is saved to the card that asked, and to no other;
//   - a word that isn't either is still wrong;
//   - "outside", on two cards, is asked once in the set.
//
// Then the same in French (the owner, the same day: "Yes, do it for French"):
// "to work" takes bosser on the travailler card and shows both, and "to break"
// on two cards is asked once.

import { checker } from "../check.mjs";
import { openApp, pageOf, enableTypeMode } from "../harness.mjs";

const ck = checker();
const DAY = 86400000, now = Date.now();
const USER = "00000000-0000-0000-0000-000000000001";
const at = (d) => new Date(now + d * DAY).toISOString();
const row = (id, front, back, enAgo) => ({
  id, front, back, category: "V", dates: [], flagged_for_review: false, batch_id: null, source: "cahier-upload",
  next_due_at: at(90), lapses: 0, stability: 100, difficulty: 5, fsrs_state: 2, reps: 5, last_review: at(-10), last_answer_correct: true,
  en_stability: 5, en_difficulty: 5, en_fsrs_state: 2, en_reps: 2, en_lapses: 0,
  en_next_due_at: enAgo ? at(-1) : at(90), en_last_review: at(-(enAgo || 10)), en_last_answer_correct: true,
});
// Due from English: mostrar, la mesa, and both "outside" cards.
const deck = [
  row(9101, "mostrar", "to show", 6), row(9102, "enseñar", "to show // to teach", 0), row(9103, "la mesa", "the table", 6),
  row(9104, "afuera", "outside", 9), row(9105, "fuera", "outside", 4),
];
const saved = [];
const { browser, page } = await openApp({
  ready: "[data-type-filter]",
  route: async (p) => {
    await p.evaluate((u) => localStorage.setItem(`course:${u}`, "es"), USER);
    await p.route("**/rest/v1/es_user_cards*", (r) => {
      const q = r.request();
      if (q.method() === "GET") return r.fulfill({ json: pageOf(q.url(), deck) });
      if (q.method() === "PATCH") saved.push({ id: Number(new URL(q.url()).searchParams.get("id")?.replace("eq.", "")), body: q.postDataJSON() });
      return r.fulfill({ json: [] });
    });
  },
});
try {
  await enableTypeMode(page);
  const questions = [];
  const answers = { "to show": "enseñar", outside: "afuera", "the table": "la silla" };
  for (let i = 0; i < 4; i++) {
    const input = await page.$('input[placeholder^="Type"]');
    if (!input) break;
    const text = await page.evaluate(() => document.body.innerText);
    const q = Object.keys(answers).find((k) => new RegExp(`^${k}$`, "m").test(text));
    if (!q) break;
    questions.push(q);
    await input.fill(answers[q]);
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => /Continue →/.test(document.body.innerText), null, { timeout: 5000 });
    const after = await page.evaluate(() => document.body.innerText);
    if (q === "to show") {
      ck("enseñar is right on the mostrar card", /✓ Correct!/.test(after));
      ck("and both words are shown, numbered", /\(1\) mostrar\s*\n\s*\(2\) enseñar/.test(after));
      if (process.env.SHOT) { await page.waitForTimeout(700); await page.screenshot({ path: process.env.SHOT }); }
    }
    if (q === "outside" && questions.filter((x) => x === q).length === 1) ck("afuera is right on the fuera card", /✓ Correct!/.test(after));
    if (q === "the table" && questions.filter((x) => x === q).length === 1) ck("a wrong word is still wrong", /✗/.test(after) && !/✓ Correct!/.test(after));
    await page.click('button:has-text("Continue →")');
    await page.waitForTimeout(600);
    if (new Set(questions).size === 3 && questions.length >= 3) break;
  }
  ck("the set asks to show, outside and the table", new Set(questions).size === 3, questions.join(", "));
  ck("outside is asked once", questions.filter((x) => x === "outside").length === 1);
  const ids = saved.filter((s) => "en_last_review" in s.body).map((s) => s.id);
  ck("each answer is saved to the card that asked it, and to no other",
     ids.includes(9101) && ids.includes(9105) && !ids.includes(9102) && !ids.includes(9104), ids.join(", "));
} finally {
  await browser.close();
}

const frDeck = [
  row(9201, "travailler", "to work", 6), row(9202, "bosser", "to work (informal)", 0), row(9203, "la table", "the table", 6),
  row(9204, "casser", "to break", 9), row(9205, "briser", "to break", 4),
];
const fr = await openApp({
  ready: "[data-type-filter]",
  route: async (p) => {
    await p.evaluate((u) => localStorage.setItem(`course:${u}`, "fr"), USER);
    await p.route("**/rest/v1/user_cards*", (r) => (r.request().method() === "GET" ? r.fulfill({ json: pageOf(r.request().url(), frDeck) }) : r.fulfill({ json: [] })));
  },
});
try {
  await enableTypeMode(fr.page);
  const asked = [];
  const answers = { "to work": "bosser", "to break": "casser", "the table": "la table" };
  for (let i = 0; i < 3; i++) {
    const input = await fr.page.$('input[placeholder^="Type"]');
    if (!input) break;
    const text = await fr.page.evaluate(() => document.body.innerText);
    const q = Object.keys(answers).find((k) => new RegExp(`^${k}$`, "m").test(text));
    if (!q) break;
    asked.push(q);
    await input.fill(answers[q]);
    await fr.page.keyboard.press("Enter");
    await fr.page.waitForFunction(() => /Continue →/.test(document.body.innerText), null, { timeout: 5000 });
    const after = await fr.page.evaluate(() => document.body.innerText);
    if (q === "to work") {
      ck("French: bosser is right on the travailler card", /✓ Correct!/.test(after));
      ck("French: both words are shown, numbered", /\(1\) travailler\s*\n\s*\(2\) bosser/.test(after));
      if (process.env.SHOT) { await fr.page.waitForTimeout(700); await fr.page.screenshot({ path: process.env.SHOT }); }
    }
    if (q === "to break") ck("French: casser is right on the briser card", /✓ Correct!/.test(after));
    await fr.page.click('button:has-text("Continue →")');
    await fr.page.waitForTimeout(600);
  }
  ck("French: to work, to break and the table are each asked once", [...asked].sort().join() === "the table,to break,to work", asked.join(", "));
} finally {
  await fr.browser.close();
}
ck.done();
