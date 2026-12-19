// The graph on Stats without the wait (owner, 2026-12-15: "why does this
// graph always take a second to load when i click on stats page?"). The
// record of answers is kept in the browser (src/lib/historyCopy.js), so:
//   - the first visit still waits for the server, then keeps what it sent;
//   - on the next visit the graph is there before the server has answered,
//     with the answers given here since, and only newer answers are asked for;
//   - an answer given on another device is picked up, even one given before
//     the last answer here;
//   - once a day the whole record is read again, which brings an answer saved
//     late and drops one that never reached the server;
//   - signing out clears it, and without storage Stats works as it did.
// The server is held back by the suite, so "before the server has answered"
// is a fact and not a matter of timing.

import { openApp, finish, checker, gotoStats, answerCard, pageOf, cardsSaved } from "../harness.mjs";

const ck = checker();
const USER = "00000000-0000-0000-0000-000000000001";
const MIN = 60000, DAY = 86400000, now = Date.now();
const iso = (t) => new Date(t).toISOString();

// 40 cards met ten days ago, ten of them due, and 1,300 answers: two requests.
const deck = Array.from({ length: 40 }, (_, i) => ({
  id: 7000 + i, front: `mot ${i}`, back: `word ${i}`, category: "G", dates: [], flagged_for_review: false, batch_id: null, source: "cahier-upload",
  fsrs_state: 2, stability: 20, difficulty: 5, reps: 3, lapses: 0, last_answer_correct: true,
  last_review: iso(now - 3 * DAY), next_due_at: iso(now + (i < 10 ? -1 : 9) * DAY),
}));
const answer = (id, card, at, over = {}) => ({ id, card_id: card, direction: "fr", answered_at: iso(at), correct: true, counted: false, state_before: null, stability_after: null, ...over });
let records = [
  ...deck.map((c, i) => answer(`first-${i}`, c.id, now - 10 * DAY + i, { counted: true, state_before: 0, stability_after: 5 })),
  ...Array.from({ length: 1260 }, (_, i) => answer(`again-${String(i).padStart(4, "0")}`, 7000 + (i % 40), now - 9 * DAY + i * MIN)),
];

const asked = []; // each read of the record: what it asked from, or "all"
let held = null;
const hold = () => { let open; held = new Promise((r) => { open = r; }); return () => { held = null; open(); }; };
const until = async (test, ms = 6000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await test()) return true; await new Promise((r) => setTimeout(r, 40)); } return !!(await test()); };
const shape = (r) => Object.fromEntries(["id", "card_id", "direction", "answered_at", "correct", "counted", "state_before", "stability_after"].map((k) => [k, r[k] ?? null]));

const { browser, page } = await openApp({
  route: async (p) => {
    await p.route("**/rest/v1/user_cards*", (r) => (r.request().method() === "GET" ? r.fulfill({ json: pageOf(r.request().url(), deck) }) : cardsSaved(r)));
    await p.route("**/rest/v1/card_reviews*", async (r) => {
      const req = r.request();
      if (req.method() === "POST") {
        for (const row of [req.postDataJSON()].flat()) records = [...records.filter((x) => x.id !== row.id), shape(row)];
        return r.fulfill({ status: 201, json: [] });
      }
      const url = new URL(req.url());
      // Only Stats' own reads ask for the memory strength each answer left.
      if (!/stability_after/.test(url.searchParams.get("select") || "")) return r.fulfill({ json: [] });
      const since = url.searchParams.get("answered_at")?.replace(/^gte\./, "") ?? null;
      asked.push(since ?? "all");
      if (held) await held;
      const rows = records.filter((x) => !since || Date.parse(x.answered_at) >= Date.parse(since)).sort((a, b) => Date.parse(a.answered_at) - Date.parse(b.answered_at));
      return r.fulfill({ json: pageOf(req.url(), rows) });
    });
  },
});

const graph = () => page.evaluate(() => !!document.querySelector("[data-stats-chart] path"));
const today = () => page.evaluate(() => Number(document.querySelector("[data-stats-today]")?.innerText.match(/(\d+)\s*cards?/)?.[1]));
// Back to the cards first: a refresh opens the page the student was on.
const reopen = async () => {
  await page.click('[data-tour="nav-cards"]');
  await page.waitForSelector('button:has-text("Previous card")', { timeout: 10000 });
  await page.reload({ waitUntil: "commit" });
  await page.waitForSelector('button:has-text("Previous card")', { timeout: 20000 });
  asked.length = 0;
};
// The copy as the browser holds it: its answers' ids and when it was read.
const copy = () => page.evaluate((u) => new Promise((resolve) => {
  const req = indexedDB.open("deja-review", 1);
  req.onsuccess = () => {
    const db = req.result, tx = db.transaction(["answers", "answer-reads"]);
    const ids = tx.objectStore("answers").getAllKeys(), read = tx.objectStore("answer-reads").get([u, "fr"]);
    tx.oncomplete = () => { db.close(); resolve({ ids: ids.result.map((k) => k[2]), read: read.result ?? null }); };
  };
}), USER);

try {
  console.log("\n  the first visit");
  let release = hold();
  await gotoStats(page);
  ck("with no copy yet, the graph waits for the server", !(await graph()) && asked.length === 1 && asked[0] === "all", JSON.stringify(asked));
  release();
  ck("and is drawn once the whole record has come", (await until(graph)) && asked.length === 2, JSON.stringify(asked));
  ck("nothing studied today yet", (await today()) === 0 || /nothing studied/.test(await page.innerText("[data-stats-today]")));
  ck("the whole record is kept in the browser", await until(async () => { const c = await copy(); return c.read && c.ids.length === records.length; }), `${(await copy()).ids.length} of ${records.length}`);

  console.log("\n  the next visit");
  await reopen();
  release = hold();
  await gotoStats(page);
  ck("the graph is there before the server has answered", await graph());
  ck("only the answers since the last one are asked for", (await until(() => asked.length === 1)) && Date.parse(asked[0]) === Math.max(...records.map((r) => Date.parse(r.answered_at))), JSON.stringify(asked));
  release();
  await page.waitForTimeout(400);
  ck("in one request", asked.length === 1, JSON.stringify(asked));
  release = hold();
  await page.reload({ waitUntil: "commit" });
  ck("refreshed on Stats itself, the graph is there before the server has answered too", await until(graph, 20000));
  release();

  console.log("\n  answers given since");
  await reopen();
  await answerCard(page, "Got It");
  await answerCard(page, "Got It");
  ck("two answers were saved", await until(() => records.length === 1302), String(records.length));
  // One given on another device before those two, which this browser hasn't seen.
  records.push(answer("elsewhere", 7030, Date.now() - 5 * MIN, { counted: true, state_before: 2, stability_after: 30 }));
  await reopen();
  release = hold();
  await gotoStats(page);
  ck("after a refresh, the answers given here count before the server has answered", (await graph()) && (await today()) === 2, String(await today()));
  release();
  ck("one given earlier on another device is added when it does", await until(async () => (await today()) === 3), String(await today()));

  console.log("\n  the whole record, once a day");
  // Saved late: given five days ago on a phone that was offline until now.
  records.push(answer("late", 7031, now - 5 * DAY));
  // And one kept here whose save never reached the server.
  await page.evaluate((u) => new Promise((resolve) => {
    const req = indexedDB.open("deja-review", 1);
    req.onsuccess = () => {
      const db = req.result, tx = db.transaction(["answers", "answer-reads"], "readwrite");
      tx.objectStore("answers").put({ id: "never-saved", card_id: 7032, direction: "fr", answered_at: new Date().toISOString(), correct: true, counted: false, state_before: null, stability_after: null }, [u, "fr", "never-saved"]);
      const reads = tx.objectStore("answer-reads"), get = reads.get([u, "fr"]);
      get.onsuccess = () => reads.put({ ...get.result, wholeAt: Date.now() - 25 * 3600000 }, [u, "fr"]);
      tx.oncomplete = () => { db.close(); resolve(); };
    };
  }), USER);
  await reopen();
  release = hold();
  await gotoStats(page);
  ck("a copy last read whole a day ago is still drawn at once", (await graph()) && (await today()) === 4, String(await today()));
  release();
  ck("then the whole record is read again", await until(() => asked.filter((a) => a === "all").length === 2), JSON.stringify(asked));
  ck("an answer saved late is kept, and one the server never had is gone", await until(async () => { const { ids } = await copy(); return ids.includes("late") && !ids.includes("never-saved") && ids.length === records.length; }));
  ck("and today's count is the server's", (await today()) === 3, String(await today()));
  await reopen();
  await gotoStats(page);
  await page.waitForTimeout(400);
  ck("the next visit asks only for newer answers again", asked.length === 1 && asked[0] !== "all", JSON.stringify(asked));

  console.log("\n  signing out");
  await page.route("**/auth/v1/logout*", (r) => r.fulfill({ status: 204, body: "" }));
  await page.click('[data-tour="avatar"]');
  await page.click('button:text-is("Sign out")');
  ck("leads to the sign-in page", await until(() => page.evaluate(() => !document.querySelector("[data-tour='avatar']"))));
  ck("clears the copy", await until(async () => { const c = await copy(); return !c.ids.length && !c.read; }), JSON.stringify((await copy()).read));
} catch (e) {
  ck("the suite ran to its end", false, e.message.split("\n")[0]);
}
await browser.close();

// A browser that refuses storage: Stats as it was before the copy.
{
  const { browser: b2, page: p2 } = await openApp({
    route: async (p) => {
      await p.addInitScript(() => { indexedDB.open = () => { throw new DOMException("refused", "SecurityError"); }; });
      await p.route("**/rest/v1/user_cards*", (r) => r.fulfill({ json: r.request().method() === "GET" ? pageOf(r.request().url(), deck) : [] }));
      await p.route("**/rest/v1/card_reviews*", (r) => r.fulfill({ json: r.request().method() === "GET" ? pageOf(r.request().url(), records) : [] }));
    },
  });
  console.log("\n  with storage refused");
  await gotoStats(p2);
  ck("the graph still comes from the server", await until(() => p2.evaluate(() => !!document.querySelector("[data-stats-chart] path"))));
  await finish(b2, ck);
}
