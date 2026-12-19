// "How much to remember": the student's one FSRS setting, and the daily check
// behind it (useFsrsSettings). Judged by what is written to fsrs_settings and
// sent to /api/fsrs-fit, not by what the dialog says; and since 2026-12-01 the
// Spanish deck's, written to es_fsrs_settings.
import { openApp, finish, checker, pageOf, cardsSaved } from "../harness.mjs";
import leccion1 from "../../src/data/lessons/es/leccion1.js";

const ck = checker();
const CORS = { "access-control-allow-origin": "*" };
// The student's day, 4am to 4am (lib/studyDay.js).
const studyDay = (t = Date.now()) => {
  const d = new Date(t);
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

async function open({ table = true, row = null } = {}) {
  const saves = [];
  const fits = [];
  const attempts = [];
  let current = row;
  const { browser, page } = await openApp({
    route: async (p) => {
      await p.route("**/rest/v1/fsrs_settings*", async (r) => {
        const method = r.request().method();
        if (method !== "GET") attempts.push({ method, body: r.request().postData() });
        if (!table) {
          return r.fulfill({ status: 404, contentType: "application/json", headers: CORS, body: JSON.stringify({ code: "PGRST205", message: "Could not find the table 'public.fsrs_settings' in the schema cache" }) });
        }
        if (method === "GET") {
          return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify(current ? [current] : []) });
        }
        if (method === "POST") {
          const body = JSON.parse(r.request().postData() || "{}");
          saves.push(body);
          current = { target_mode: "auto", target: 0.9, days: [], ...(current || {}), ...body };
          return r.fulfill({ status: 201, contentType: "application/json", headers: CORS, body: JSON.stringify([current]) });
        }
        return r.continue();
      });
      await p.route("**/api/fsrs-fit", async (r) => {
        fits.push(JSON.parse(r.request().postData() || "{}"));
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, status: "waiting", answers: 420, needed: 1000, recomputed: 0 }) });
      });
    },
  });
  await page.waitForTimeout(1500);
  const openDialog = async () => {
    await page.locator("[data-sidebar] button", { hasText: /^[A-Z]$/ }).click();
    await page.waitForTimeout(200);
    await page.locator("[data-fsrs-settings-toggle]").click();
    await page.waitForSelector("[data-fsrs-settings]", { timeout: 5000 });
  };
  const checked = () => page.evaluate(() => document.querySelector('[data-fsrs-settings] [aria-checked="true"]')?.dataset.choice || null);
  return { browser, page, saves, fits, attempts, openDialog, checked };
}

console.log("\n  once a study day: the day is recorded and the server is asked");
{
  const t = await open();
  const day = t.saves.find((s) => Array.isArray(s.days));
  ck("the day is recorded, under the student's own date", day && day.days.length === 1 && day.days[0].date === studyDay(), JSON.stringify(day));
  ck("with whether it began with due cards left over", typeof day?.days[0].behind === "boolean", JSON.stringify(day?.days));
  ck("the server is asked once, with the student's time zone",
     t.fits.length === 1 && t.fits[0].timeZone === Intl.DateTimeFormat().resolvedOptions().timeZone, JSON.stringify(t.fits));

  console.log("\n  the setting");
  await t.openDialog();
  ck("four choices, and a new student is on Automatic", (await t.page.locator("[data-fsrs-settings] [role=radio]").count()) === 4 && (await t.checked()) === "auto");
  ck("it says how many answers there are so far", /420 so far/.test(await t.page.locator("[data-fsrs-settings]").innerText()));
  await t.page.locator('[data-choice="more"]').click();
  await t.page.waitForTimeout(400);
  const more = t.saves.at(-1);
  ck("Remember more saves a fixed 95%", more?.target_mode === "fixed" && more?.target === 0.95, JSON.stringify(more));
  ck("and shows as chosen", (await t.checked()) === "more");
  await t.page.locator('[data-choice="auto"]').click();
  await t.page.waitForTimeout(400);
  const auto = t.saves.at(-1);
  ck("Automatic goes back to 90%, automatic", auto?.target_mode === "auto" && auto?.target === 0.9, JSON.stringify(auto));

  console.log("\n  not twice in a day");
  const before = { saves: t.saves.length, fits: t.fits.length };
  await t.page.reload({ waitUntil: "commit" });
  await t.page.waitForSelector('button:has-text("Previous card")', { timeout: 20000 });
  await t.page.waitForTimeout(1500);
  ck("a second open the same day records nothing and asks nothing",
     t.saves.length === before.saves && t.fits.length === before.fits, `${t.saves.length - before.saves} saves, ${t.fits.length - before.fits} fits`);
  await t.browser.close();
}

console.log("\n  before migration_012");
{
  const t = await open({ table: false });
  ck("nothing is written and the server isn't asked", t.attempts.length === 0 && t.saves.length === 0 && t.fits.length === 0, `${t.attempts.length} save attempts, ${t.fits.length} fits`);
  await t.openDialog();
  ck("the dialog says the standard settings are in use", /standard settings/.test(await t.page.locator("[data-fsrs-settings]").innerText()));
  await t.browser.close();
}

// The Spanish deck's settings of its own (migration_041, 2026-12-01): written
// to es_fsrs_settings, starting from the French ones, and fitted by asking
// the server with course "es".
const USER = "00000000-0000-0000-0000-000000000001";
const FRENCH = { user_id: USER, weights: Array.from({ length: 21 }, (_, i) => 0.1 + i / 10), fitted_at: "2026-10-18T22:56:02.045Z", fitted_answers: 688,
  fit_checked_at: "2026-11-25T22:12:31.700Z", fit_checked_answers: 960, fit_result: { inUse: "first-gaps", adopted: false },
  computed_with: "fit:2026-10-18T22:56:02.045Z", target_mode: "auto", target: 0.85, target_changed_at: "2026-11-20T10:00:00.000Z",
  days: [{ date: "2026-11-30", behind: true }] };
async function openSpanish({ esTable = true, esRow = null } = {}) {
  const esSaves = [];
  const frWrites = [];
  const fits = [];
  let current = esRow;
  const { browser, page } = await openApp({
    ready: "[data-type-filter]",
    route: async (p) => {
      await p.evaluate((u) => localStorage.setItem(`course:${u}`, "es"), USER);
      // A Spanish deck (the stand-in database has none), so the deck comes fresh.
      const deck = leccion1.cards.slice(0, 25).map(([front, back, category], i) => ({
        id: 9000 + i, front, back, category, dates: [], flagged_for_review: false, batch_id: null, source: "lesson:leccion1",
        next_due_at: null, lapses: 0, stability: null, difficulty: null, fsrs_state: 0, reps: 0, last_review: null, last_answer_correct: null,
        en_stability: null, en_difficulty: null, en_fsrs_state: 0, en_reps: 0, en_lapses: 0, en_next_due_at: null, en_last_review: null, en_last_answer_correct: null,
      }));
      await p.route("**/rest/v1/es_user_cards*", (r) =>
        r.request().method() === "GET" ? r.fulfill({ json: pageOf(r.request().url(), deck) }) : cardsSaved(r));
      await p.route("**/rest/v1/fsrs_settings*", async (r) => {
        if (r.request().method() !== "GET") { frWrites.push(r.request().postData()); return r.fulfill({ status: 201, contentType: "application/json", headers: CORS, body: "[]" }); }
        return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify([FRENCH]) });
      });
      await p.route("**/rest/v1/es_fsrs_settings*", async (r) => {
        const method = r.request().method();
        if (!esTable) {
          return r.fulfill({ status: 404, contentType: "application/json", headers: CORS, body: JSON.stringify({ code: "PGRST205", message: "Could not find the table 'public.es_fsrs_settings' in the schema cache" }) });
        }
        if (method === "GET") return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify(current ? [current] : []) });
        if (method === "POST") {
          const body = JSON.parse(r.request().postData() || "{}");
          esSaves.push(body);
          current = { days: [], ...(current || {}), ...body };
          return r.fulfill({ status: 201, contentType: "application/json", headers: CORS, body: JSON.stringify([current]) });
        }
        return r.continue();
      });
      await p.route("**/api/fsrs-fit", async (r) => {
        fits.push(JSON.parse(r.request().postData() || "{}"));
        return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, status: "kept", answers: 1584, needed: 350, recomputed: 0 }) });
      });
    },
  });
  await page.waitForTimeout(1500);
  return { browser, page, esSaves, frWrites, fits };
}

console.log("\n  Spanish settings of their own (2026-12-01)");
{
  const t = await openSpanish();
  const first = t.esSaves[0];
  ck("the Spanish study day is recorded in the Spanish settings, not the French ones",
     !!first && Array.isArray(first.days) && first.days.length === 1 && first.days[0].date === studyDay() && t.frWrites.length === 0, JSON.stringify(first)?.slice(0, 200));
  ck("its first save carries the start it was spaced with: the French numbers and target, not the French days, fit record or record of worked-out estimates",
     JSON.stringify(first?.weights) === JSON.stringify(FRENCH.weights) && first.target === 0.85 && first.target_mode === "auto" &&
     first.computed_with === null && first.fit_result?.from === "fr" && !("fit_checked_at" in first), JSON.stringify(first)?.slice(0, 300));
  ck("the server is asked to fit the Spanish deck", t.fits.length === 1 && t.fits[0].course === "es", JSON.stringify(t.fits));
  await t.browser.close();
}
{
  const t = await openSpanish({ esTable: false });
  ck("before migration_041: nothing is written and the server isn't asked, as before",
     t.esSaves.length === 0 && t.frWrites.length === 0 && t.fits.length === 0, `${t.esSaves.length} Spanish saves, ${t.frWrites.length} French writes, ${t.fits.length} fits`);
  await t.browser.close();
}

await finish(null, ck);
