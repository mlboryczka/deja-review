// The status check on every student (api/_lib/statusDaily.js), against a
// stand-in Supabase holding three accounts: a simulated student studying by
// the app's rules, the same student's record with one answer scheduled nine
// days off, and an account that has never answered a card. Checks that each
// student is judged on their own record, that a fault is reported against the
// right student and nobody else, that an account with nothing to judge is
// left out, what is kept, and that before migration_015 the reports still come
// back but aren't kept. No browser, nothing leaves the machine.
process.env.TZ = "America/New_York";

import http from "node:http";
import { createClient } from "@supabase/supabase-js";
import { checker } from "../check.mjs";
import { simulate, USER_ID } from "../simulate/student.mjs";

const ck = checker();
const DAY = 86400000;
const KEY = "stand-in-service-key";

const rec = simulate({ days: 40, seed: 7, cards: 260, student: "typical" });
const now = Date.parse(rec.answers.at(-1).answered_at) + 3600000;

// The second student: the same record under another account, with one answer
// whose due date is nine days off what FSRS says.
const OTHER = "00000000-0000-0000-0000-00000000cafe";
const swap = (rows) => rows.map((r) => ({ ...r, user_id: OTHER }));
const other = { answers: swap(rec.answers), cards: swap(rec.cards), deals: swap(rec.deals), settings: { ...rec.settings, user_id: OTHER } };
const off = other.answers.find((r) => r.counted && r.state_before === 2 && r.correct);
off.due_after = new Date(Date.parse(off.due_after) + 9 * DAY).toISOString();

const state = { migrated: true, kept: [], methods: new Set() };
const server = http.createServer((req, res) => {
  // A fresh connection for every request. On GitHub's runs of Nov 11 the save
  // failed with "fetch failed" before reaching here, after seconds of checking
  // with the stand-in's connections idle: by every sign a connection the
  // stand-in had already closed, reused for the save.
  res.setHeader("connection", "close");
  const url = new URL(req.url, "http://x");
  state.methods.add(`${req.method} ${url.pathname}`);
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const send = (code, json) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(json)); };
    if (req.headers.apikey !== KEY) return send(401, { message: "no key" });
    if (url.pathname === "/auth/v1/admin/users") {
      return send(200, { users: [
        { id: USER_ID, email: "Typical@Example.com" },
        { id: OTHER, email: "faulty@example.com" },
        { id: "00000000-0000-0000-0000-0000000000aa", email: "new@example.com" },
      ] });
    }
    const m = url.pathname.match(/^\/rest\/v1\/(\w+)$/);
    if (m?.[1] === "status_reports") {
      if (!state.migrated) return send(404, { code: "PGRST205", message: "Could not find the table 'public.status_reports' in the schema cache" });
      if (req.method === "POST") {
        const rows = [].concat(JSON.parse(body));
        // Before migration_040 the table has no course column.
        if (state.noCourse && rows.some((r) => "course" in r)) return send(400, { code: "PGRST204", message: "Could not find the 'course' column of 'status_reports' in the schema cache" });
        state.kept.push(...rows); res.writeHead(201); return res.end();
      }
      // Newest first only when the request asks for it, as the database would.
      const ordered = url.searchParams.get("order") === "checked_at.desc";
      return send(200, ordered ? [...state.kept].sort((a, b) => (a.checked_at < b.checked_at ? 1 : -1)) : [...state.kept]);
    }
    if (req.method !== "GET") return send(405, { message: "only status_reports is written" });
    const tables = {
      card_reviews: [...rec.answers, ...other.answers],
      user_cards: [...rec.cards, ...other.cards],
      dealt_sets: [...rec.deals, ...other.deals],
      fsrs_settings: [rec.settings, other.settings],
    };
    if (!m || !(m[1] in tables)) return send(404, { code: "PGRST205", message: "no such table" });
    const user = (url.searchParams.get("user_id") || "").replace(/^eq\./, "");
    let rows = tables[m[1]].filter((r) => r.user_id === user);
    if (url.searchParams.get("order") === "id.asc") rows = [...rows].sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1));
    const after = url.searchParams.get("id");
    if (after) rows = rows.filter((r) => String(r.id) > after.replace(/^gt\./, ""));
    const offset = Number(url.searchParams.get("offset") || 0);
    const limit = Number(url.searchParams.get("limit") || rows.length);
    const page = rows.slice(offset, offset + limit);
    if (m[1] === "card_reviews") state.afterPage?.(page);
    return send(200, page);
  });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
// A request that never reaches the stand-in says why, which "fetch failed" alone doesn't.
const traced = (...a) => fetch(...a).catch((e) => {
  console.log(`  (a request to the stand-in failed: ${[e.cause?.code, e.cause?.message].filter(Boolean).join(" ") || e.message})`);
  throw e;
});
const db = createClient(`http://127.0.0.1:${server.address().port}`, KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: traced } });

const { checkEveryone, loadStudent, saveReports, latestReports, checkAndKeep, STATUS_SCHEDULE } = await import("../../api/_lib/statusDaily.js");

console.log("\n  every student, each on their own record");
// The simulated students follow today's rules from their first day.
const reports = await checkEveryone(db, { now, rulesFrom: { repeatsCount: "2026-09-27", oneWayADay: "2026-09-27", recentPlaces: "2026-09-27" } });
const byEmail = Object.fromEntries(reports.map((r) => [r.user_email, r]));
ck("the two students who have answered are checked; the one who hasn't is left out",
   reports.length === 2 && byEmail["typical@example.com"] && byEmail["faulty@example.com"] && !byEmail["new@example.com"],
   reports.map((r) => r.user_email).join(", "));
const good = byEmail["typical@example.com"];
// Every check but the two of FSRS against results: the simulated student's
// memory is deliberately not FSRS's, so they pass or fail on the seed's luck
// (tests/suites/status.mjs says more, and tests them on their own).
const LUCK = new Set(["predictions", "first-gaps"]);
const goodFails = (good?.report?.results || []).filter((r) => r.status === "fail" && !LUCK.has(r.id));
ck("the student studying by the app's rules passes every check", !!good && !good.error && goodFails.length === 0,
   JSON.stringify(goodFails.map((r) => r.summary)));
ck("and it says how many of their answers were judged", good?.answers > 0 && good.answers === good.report.answers, String(good?.answers));
const bad = byEmail["faulty@example.com"];
const fsrs = bad?.report?.results?.find((r) => r.id === "fsrs");
ck("the answer nine days off fails its check, for that student only", bad?.ok === false && fsrs?.status === "fail" && bad.failing >= 1,
   fsrs?.summary);
ck("and the report names the card", (fsrs?.details || []).some((d) => /comes back in \d+ days, where FSRS says/.test(d)), fsrs?.details?.[0]);

console.log("\n  answers saved while the record is being read (2026-12-19)");
{
  // Read by position, a row added on a page already read pushes the last row
  // of it onto the next, where it is read again.
  ck("  (the record is longer than one page)", rec.answers.length > 1000, String(rec.answers.length));
  const added = { ...rec.answers[0], id: "00000000-0000-0000-0000-000000000000" };
  state.afterPage = (page) => { if (page.length) { rec.answers.push(added); state.afterPage = null; } };
  const r = await loadStudent(db, { id: USER_ID, email: "typical@example.com" });
  rec.answers.splice(rec.answers.indexOf(added), 1);
  const ids = r.answers.map((a) => a.id);
  ck("no answer is read twice", new Set(ids).size === ids.length, `${ids.length - new Set(ids).size} twice`);
  ck("and none that was there is missed", rec.answers.every((a) => ids.includes(a.id)), `${ids.length} of ${rec.answers.length}`);
}

console.log("\n  kept for the Status window");
const saved = await saveReports(db, reports);
// What the save said, and what reached the stand-in: on Nov 11 GitHub's run
// (43094579586) kept nothing, where every run here keeps both rows.
ck("the reports are kept, one row a student", saved.ok && state.kept.length === 2,
   JSON.stringify({ saved, kept: state.kept.length, methods: [...state.methods].filter((m) => m.includes("status_reports")) }));
const row = state.kept.find((r) => r.user_email === "faulty@example.com");
ck("each with whether it passed, how many checks failed, how many answers were judged and the report",
   row && row.ok === false && row.failing >= 1 && row.answers > 0 && Array.isArray(row.report?.results) && row.user_id === OTHER,
   JSON.stringify({ ok: row?.ok, failing: row?.failing, answers: row?.answers }));
// Added before the newer row, so a query that loses its newest-first order reads this one first.
state.kept.unshift({ ...row, ok: true, failing: 0, checked_at: new Date(Date.parse(row.checked_at) - DAY).toISOString() });
const latest = await latestReports(db);
ck("the window reads the latest for each student, not an older one", latest.reports.length === 2 &&
   latest.reports.find((r) => r.user_email === "faulty@example.com").ok === false);
ck("nothing but the reports was written", [...state.methods].every((m) => m.startsWith("GET ") || m === "POST /rest/v1/status_reports"),
   [...state.methods].filter((m) => !m.startsWith("GET ")).join(", "));

console.log("\n  each report says which deck it is about (migration_040, 2026-12-01)");
ck("a French deck's report is kept as French", state.kept.filter((r) => r.course === "fr").length >= 2, JSON.stringify(state.kept.map((r) => r.course)));
{
  const spanish = reports.map((r) => ({ ...r, course: "es", ok: true, failing: 0 }));
  await saveReports(db, spanish);
  const fr = await latestReports(db);
  const es = await latestReports(db, { course: "es" });
  ck("the latest French report is read for French and the latest Spanish one for Spanish",
     fr.reports.length === 2 && fr.reports.every((r) => (r.course || "fr") === "fr") && fr.reports.find((r) => r.user_email === "faulty@example.com").ok === false &&
     es.reports.length === 2 && es.reports.every((r) => r.course === "es"), JSON.stringify({ fr: fr.reports.map((r) => r.course), es: es.reports.map((r) => r.course) }));
  state.kept.push({ ...state.kept[0], course: undefined, checked_at: new Date(Date.parse(state.kept[0].checked_at) - 2 * DAY).toISOString() });
  ck("a report kept before migration_040, with no course, reads as French", (await latestReports(db, { course: "es" })).reports.every((r) => r.course === "es"));
  state.noCourse = true;
  const before = state.kept.length;
  const both = await saveReports(db, [...reports, ...spanish]);
  state.noCourse = false;
  const added = state.kept.slice(before);
  ck("before migration_040 the French reports are kept without a course and the Spanish ones aren't kept",
     both.ok && both.noCourse === 2 && added.length === 2 && added.every((r) => !("course" in r)), JSON.stringify({ both, added: added.length }));
}

console.log("\n  each language checked and kept on its own (2026-12-01)");
{
  // Spanish fails partway: the French reports are kept all the same, and the
  // run says which language failed.
  const before = state.kept.length;
  const check = async (db2, { course }) => {
    if (course === "es") throw new Error("the Spanish decks couldn't be listed");
    return checkEveryone(db2, { now, rulesFrom: { repeatsCount: "2026-09-27", oneWayADay: "2026-09-27", recentPlaces: "2026-09-27" }, course });
  };
  const runs = await checkAndKeep(db, { check });
  const fr = runs.find((r) => r.course === "fr");
  const es = runs.find((r) => r.course === "es");
  const added = state.kept.slice(before);
  ck("when Spanish fails, the French reports are still kept", fr?.kept && fr.checked === 2 && added.length === 2 && added.every((r) => r.course === "fr"),
     JSON.stringify({ fr, kept: added.length }));
  ck("  and the run says Spanish failed, and why", es?.error === "the Spanish decks couldn't be listed" && es.kept === false, JSON.stringify(es));
  const order = [];
  await checkAndKeep(db, {
    check: async (db2, { course }) => { order.push(`check ${course}`); return []; },
    save: async (db2, reports) => { order.push("save"); return { ok: true }; },
  });
  ck("  French is checked and kept before Spanish is checked", order.join(", ") === "check fr, save, check es, save", order.join(", "));
}

console.log("\n  before migration_015");
state.migrated = false;
const notKept = await saveReports(db, reports);
ck("the reports aren't kept, and it says why rather than failing", notKept.missing === true);
const none = await latestReports(db);
ck("and the window is told it's waiting", none.missing === true && none.reports.length === 0);

ck("the daily run's schedule is the one in vercel.json", (await import("node:fs")).readFileSync(new URL("../../vercel.json", import.meta.url), "utf8").includes(`"schedule": "${STATUS_SCHEDULE}"`));

server.close();
ck.done();
