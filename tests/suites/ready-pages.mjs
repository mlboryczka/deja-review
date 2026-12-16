// Pages and lesson notes that are ready before they are asked for (owner,
// 2026-12-16: "Yes, build all three", of the waits left in the app; the third,
// Podcasts, is tested in podcasts.mjs):
//   - once the cards are on screen, the app downloads the code of this
//     course's other pages, so the first opening after a release doesn't wait
//     (src/lib/lazyPage.js), and never Podcasts for a student;
//   - a background download that fails does nothing: no reload, and the page
//     still opens when it is asked for;
//   - opening a lesson downloads its PDF, so Lesson notes shows it at once,
//     and the browser keeps it for the next visit (src/lib/lessonPdfs.js);
//   - one kept for over a day is shown, and downloaded again behind it;
//   - signing out clears the PDFs.

import { checker, finish, openApp } from "../harness.mjs";

const ck = checker();
const until = async (test, ms = 8000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await test()) return true; await new Promise((r) => setTimeout(r, 40)); } return !!(await test()); };

// A one-page PDF, as small as they come.
const PDF = (() => {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 400] /Contents 4 0 R >>",
    "<< /Length 23 >>\nstream\n0 0 1 rg 40 40 90 90 re f\nendstream".replace("23", String("0 0 1 rg 40 40 90 90 re f".length)),
  ];
  let out = "%PDF-1.4\n";
  const at = objects.map((o, i) => { const here = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return here; });
  const xref = out.length;
  out += `xref\n0 5\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
})();

// ── The pages' code ──────────────────────────────────────────────────────
console.log("\n  the pages' code, before a page is opened");
{
  const files = new Set();
  let refuse = false;
  const { browser, page } = await openApp({
    route: (p) => p.route(/\/src\/[A-Za-z]+Page(Es|Fr)?\.jsx/, (r) => {
      files.add(new URL(r.request().url()).pathname.replace(/^\/src\/|\.jsx$/g, ""));
      return refuse ? r.abort() : r.continue();
    }),
  });
  const want = ["ExercisesPageFr", "ExercisesPage", "DialoguesPageFr", "DialoguesPage", "LessonTestPageFr", "LessonTestPage"];
  ck("Exercises, Dialogues and the lesson test are downloaded with nothing pressed", await until(() => want.every((f) => files.has(f))), [...files].join(", "));
  ck("the other course's are not", ![...files].some((f) => f.endsWith("Es")), [...files].join(", "));
  ck("nor Podcasts, which a student doesn't have", !files.has("PodcastsPage"));
  ck("the card on screen hasn't moved", !!(await page.$('button:has-text("Previous card")')));
  // From here the server has nothing more to give.
  await page.waitForTimeout(800);
  refuse = true;
  await page.click("[data-module='exercises']");
  ck("Exercises opens without another download", await until(() => page.evaluate(() => /^Exercises/.test(document.querySelector("main")?.innerText || "")), 3000));
  await page.click("[data-module='dialogues']");
  ck("and so does Dialogues", await until(() => page.evaluate(() => /^Dialogues/.test(document.querySelector("main")?.innerText || "")), 3000));
  await browser.close();
}

console.log("\n  a background download that fails");
{
  let refuse = true, refused = 0, loads = 0;
  const { browser, page } = await openApp({
    route: (p) => p.route(/\/src\/ExercisesPage(Fr)?\.jsx/, (r) => { if (!refuse) return r.continue(); refused++; return r.abort(); }),
  });
  page.on("load", () => { loads++; });
  ck("the download was tried and refused", await until(() => refused > 0), `${refused} times`);
  await page.waitForTimeout(1200);
  ck("the app doesn't reload for it", loads === 0, `${loads} loads`);
  ck("and the card stays on screen", !!(await page.$('button:has-text("Previous card")')));
  refuse = false;
  await page.click("[data-module='exercises']");
  ck("Exercises still opens when asked for", await until(() => page.evaluate(() => /^Exercises/.test(document.querySelector("main")?.innerText || "")), 15000), `${loads} reloads`);
  await browser.close();
}

// ── Lesson notes ─────────────────────────────────────────────────────────
console.log("\n  a lesson's PDF, before its notes are opened");
{
  const asked = [];
  let held = null;
  const { browser, page } = await openApp({
    route: (p) => p.route("**/storage/v1/object/**/lesson-pdfs/**", serve).then(() => p.route("**/storage/v1/object/lesson-pdfs/**", serve)),
  });
  async function serve(r) {
    if (r.request().method() === "OPTIONS") return r.fallback();
    asked.push(new URL(r.request().url()).pathname.replace(/.*lesson-pdfs\//, ""));
    if (held) await held;
    return r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "application/pdf", body: PDF }).catch(() => {});
  }
  const openLesson = async () => {
    await page.click("[data-module='exercises']");
    // Flashcards has buttons in main too: wait for the list of lessons.
    await page.locator("main button", { hasText: /^Lesson 1 / }).first().click({ timeout: 10000 });
    await page.waitForSelector("main button:has-text('Lesson notes')", { timeout: 10000 });
  };
  const notes = () => page.click("main button:has-text('Lesson notes')");
  const drawn = () => page.evaluate(() => document.querySelectorAll("[data-lesson-pdf] canvas").length > 0 && !/Opening/.test(document.querySelector("[data-lesson-pdf]").innerText));
  ck("no PDF is asked for while no lesson is open", asked.length === 0, asked.join());
  await openLesson();
  ck("opening a lesson asks for its PDF, with the notes still closed", await until(() => asked.length === 1) && (await page.$("[data-lesson-panel]")) === null, asked.join());
  await page.waitForTimeout(500);
  await notes();
  ck("Lesson notes shows it", await until(drawn));
  ck("without a second download", asked.length === 1, asked.join());

  // The next visit, with the server saying nothing at all. A refresh opens
  // the exercises the student was on.
  asked.length = 0;
  let open; held = new Promise((r) => { open = r; });
  await page.reload({ waitUntil: "commit" });
  await page.waitForSelector("main button:has-text('Lesson notes')", { timeout: 20000 });
  await notes();
  ck("after a refresh the notes are there without the server", await until(drawn, 4000));
  ck("and the PDF wasn't asked for again", asked.length === 0, asked.join());

  // A day and more later.
  const age = (ms) => page.evaluate((ms) => new Promise((resolve, reject) => {
    const req = indexedDB.open("deja-review-kept");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction("kept", "readwrite"), store = tx.objectStore("kept"), key = ["lesson-pdfs", "fr/lecon1.pdf"];
      const get = store.get(key);
      get.onsuccess = () => store.put({ ...get.result, at: get.result.at - ms }, key);
      tx.oncomplete = () => { req.result.close(); resolve(true); };
      tx.onerror = () => reject(tx.error);
    };
  }), ms);
  await age(25 * 60 * 60 * 1000);
  await page.reload({ waitUntil: "commit" });
  await page.waitForSelector("main button:has-text('Lesson notes')", { timeout: 20000 });
  await notes();
  ck("one kept for over a day is still shown at once", await until(drawn, 4000));
  ck("and is asked for again behind it", await until(() => asked.length === 1), asked.join());
  open(); held = null;

  // Signing out.
  const kept = () => page.evaluate(() => new Promise((resolve) => {
    const req = indexedDB.open("deja-review-kept");
    req.onsuccess = () => {
      if (!req.result.objectStoreNames.contains("kept")) return resolve(-1);
      const all = req.result.transaction("kept").objectStore("kept").getAllKeys();
      all.onsuccess = () => { req.result.close(); resolve(all.result.length); };
    };
    req.onerror = () => resolve(-1);
  }));
  ck("the browser holds the PDF", (await kept()) === 1, String(await kept()));
  await page.click('[data-tour="avatar"]');
  await page.click('button:text-is("Sign out")');
  ck("signing out clears it", await until(async () => (await kept()) === 0), String(await kept()));
  await browser.close();
}

await finish(null, ck);
