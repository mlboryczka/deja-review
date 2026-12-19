// The guards on every endpoint that spends money.
//
// Written from the requirement, not the implementation: the requirement is
// "a caller without a verified session cannot cause an Anthropic request",
// so the check counts outbound calls to api.anthropic.com rather than
// inspecting how the handler decided. Three of these endpoints previously
// billed the deploy owner for any caller — /api/review-answer for a caller
// with no session at all.

import { checker } from "../check.mjs";

const ck = checker();

// Point Supabase at a closed port. Token verification then genuinely fails,
// which is what an invalid token does — no mock standing in for it.
process.env.SUPABASE_URL = "http://127.0.0.1:9";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key";
process.env.ADMIN_EMAIL = "owner@example.com";
process.env.ANTHROPIC_API_KEY = "sk-ant-server-key-must-never-be-spent-by-others";

// A stand-in for Anthropic that counts what reaches it. The SDK reads
// ANTHROPIC_BASE_URL, so every billable call lands here and nowhere else.
//
// This replaced a counter wrapped around globalThis.fetch. The SDK does go
// through globalThis.fetch, but a counter there missed requests that reached
// the server by another path ("0 Anthropic calls" while one was going out), and
// the suite passed with the auth hole put back on purpose. A stand-in server
// counts what actually arrives, which is what costs money.
import { createServer } from "node:http";

// With `signedInAs` set, Supabase verifies any token as that person.
let signedInAs = null;
const realFetch = globalThis.fetch;
globalThis.fetch = (url, init) =>
  signedInAs && String(url?.url || url).includes("/auth/v1/user")
    ? Promise.resolve(new Response(JSON.stringify(signedInAs), { status: 200, headers: { "content-type": "application/json" } }))
    : realFetch(url, init);

let anthropicCalls = 0;
const anthropic = createServer((req, res) => {
  anthropicCalls++;
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({
      id: "msg_test", type: "message", role: "assistant", model: "test",
      content: [{ type: "text", text: '{"verdict":"accept","reasoning":"ok"}' }],
      stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 },
    }));
  });
});
await new Promise((r) => anthropic.listen(0, "127.0.0.1", r));
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${anthropic.address().port}`;

// Token verification fails here by genuinely failing to reach Supabase, and
// @supabase/auth-js logs the resulting network error. That noise is the
// expected path, so mute it — an unexpected failure still shows as a ✗.
const realError = console.error;
console.error = (...a) => {
  const first = String(a[0] ?? "");
  if (/fetch failed|ECONNREFUSED|bad port|AuthRetryableFetchError/i.test(first)) return;
  realError(...a);
};
process.on("unhandledRejection", () => {});

function fakeRes() {
  const r = { code: 0, body: null, ended: false };
  r.status = (c) => { r.code = c; return r; };
  r.json = (b) => { r.body = b; r.ended = true; return r; };
  return r;
}
const post = (headers, body) => ({ method: "POST", headers, body, query: {} });

const SPENDERS = [
  ["/api/chat", "../../api/chat.js", { messages: [{ role: "user", content: "hi" }] }],
  ["/api/review-answer", "../../api/review-answer.js",
   { user_answer: "a hill", expected_answer: "a hill", card_id: "une colline" }],
  ["/api/review-answer (feedback)", "../../api/review-answer.js", { feedback: { action: "review" } }],
  ["/api/cahier-parse", "../../api/cahier-parse.js", { text: "bonjour = hello" }],
  // The notes upload and the linked notebook both call Claude.
  ["/api/parse-cahier (commit)", "../../api/parse-cahier.js", { action: "commit", classes: [] }],
  ["/api/cahier-sync", "../../api/cahier-sync.js", { action: "sync" }],
  // Podcasts (2026-10-09): the three actions that can call Claude. Open to the
  // owner alone, so the forged admin token below matters here too.
  ["/api/podcasts (episode: writing its questions)", "../../api/podcasts.js",
   { action: "episode", episodeId: "00000000-0000-4000-8000-000000000001" }],
  ["/api/podcasts (mark)", "../../api/podcasts.js",
   { action: "mark", episodeId: "00000000-0000-4000-8000-000000000001", key: "s1-00000000", typed: "The drivers are on strike." }],
  ["/api/podcasts (add-card: the same-card question)", "../../api/podcasts.js",
   { action: "add-card", episodeId: "00000000-0000-4000-8000-000000000001", front: "un cortège", back: "a protest march" }],
];

console.log("\n  no session: the endpoint refuses, and nothing is billed");
for (const [name, path, body] of SPENDERS) {
  const { default: handler } = await import(path);
  const before = anthropicCalls;

  const anon = fakeRes();
  await handler(post({}, body), anon);
  ck(`${name} refuses a caller with no token`,
     anon.code === 401 && !!anon.body?.error && !anon.body?.verdict,
     `HTTP ${anon.code} ${JSON.stringify(anon.body).slice(0, 80)}`);

  const forged = fakeRes();
  // A JWT whose payload decodes to the admin. This exact shape used to pass:
  // the old auth helper base64-decoded the payload and trusted it.
  const payload = Buffer.from(
    JSON.stringify({ sub: "attacker", email: "owner@example.com" })
  ).toString("base64url");
  await handler(post({ authorization: `Bearer h.${payload}.nosignature` }, body), forged);
  ck(`${name} refuses a forged admin token`, forged.code === 401,
     `HTTP ${forged.code}`);

  // The one that matters: an unauthenticated caller must not be able to
  // cause a billable request, whatever status code comes back.
  ck(`${name} spent nothing`, anthropicCalls === before,
     `${anthropicCalls - before} Anthropic call(s) reached the API`);
}

console.log("\n  admin-only endpoints refuse a forged admin token too");
for (const [name, path] of [
  ["/api/admin-users", "../../api/admin-users.js"],
  ["/api/parse-corrections", "../../api/parse-corrections.js"],
]) {
  const { default: handler } = await import(path);
  const payload = Buffer.from(
    JSON.stringify({ sub: "attacker", email: "owner@example.com" })
  ).toString("base64url");
  const res = fakeRes();
  await handler(
    { method: "GET", headers: { authorization: `Bearer h.${payload}.nosignature` }, query: {}, body: {} },
    res
  );
  ck(`${name} refuses it`, res.code === 401,
     `HTTP ${res.code}`);
}

console.log("\n  a signed-in student is refused what is the owner's alone");
{
  signedInAs = { id: "00000000-0000-4000-8000-000000000002", aud: "authenticated", email: "student@example.com" };
  const before = anthropicCalls;
  const asked = async (path, req) => {
    const { default: handler } = await import(path);
    const res = fakeRes();
    await handler({ headers: { authorization: "Bearer a.student.token", "x-anthropic-key": "sk-ant-api03-" + "z".repeat(40) }, query: {}, body: {}, ...req }, res);
    return res;
  };
  const users = await asked("../../api/admin-users.js", { method: "GET" });
  ck("/api/admin-users says 403 and lists nobody", users.code === 403 && !users.body?.users, `HTTP ${users.code}`);
  const corrections = await asked("../../api/parse-corrections.js", { method: "GET" });
  ck("/api/parse-corrections says 403", corrections.code === 403, `HTTP ${corrections.code}`);
  for (const action of ["list", "episode", "mark", "add-card"]) {
    const r = await asked("../../api/podcasts.js", { method: "POST", body: { action, episodeId: "00000000-0000-4000-8000-000000000001", key: "s1-00000000", typed: "x", front: "un cortège", back: "a march" } });
    ck(`/api/podcasts (${action}) says 403`, r.code === 403, `HTTP ${r.code}`);
  }
  const long = await asked("../../api/review-answer.js", { method: "POST", body: { user_answer: "x".repeat(301), expected_answer: "a hill", card_id: "une colline" } });
  ck("an answer over 300 characters isn't sent to Claude", long.code === 400 && /too long/.test(long.body?.error || ""), `HTTP ${long.code}`);
  const odd = await asked("../../api/review-answer.js", { method: "POST", body: { user_answer: { a: 1 }, expected_answer: "a hill", card_id: "une colline" } });
  ck("nor one that isn't text", odd.code === 400, `HTTP ${odd.code}`);
  ck("and none of it reached Claude", anthropicCalls === before, `${anthropicCalls - before} calls`);
  signedInAs = null;
}

console.log("\n  fitting a student's FSRS settings needs a signed-in student");
{
  const { default: handler } = await import("../../api/fsrs-fit.js");
  const res = fakeRes();
  await handler({ method: "POST", headers: {}, query: {}, body: { timeZone: "America/New_York" } }, res);
  ck("/api/fsrs-fit refuses a caller with no session", res.code === 401, `HTTP ${res.code}`);
}

console.log("\n  who pays: the caller, unless they are the deploy owner");
const { resolveAnthropicKey } = await import("../../api/_lib/anthropicKey.js");
const OWNER = { id: "u1", email: "owner@example.com" };
const STUDENT = { id: "u2", email: "student@example.com" };
const USER_KEY = "sk-ant-api03-" + "z".repeat(40);

let r = resolveAnthropicKey({ headers: {} }, STUDENT);
ck("a student with no key is refused", r.code === "byok_required" && r.status === 402,
   `${r.code} / HTTP ${r.status}`);

r = resolveAnthropicKey({ headers: { "x-anthropic-key": USER_KEY } }, STUDENT);
ck("a student's own key is what pays", r.key === USER_KEY && r.payer === "user", r.payer);

r = resolveAnthropicKey({ headers: {} }, OWNER);
ck("the deploy owner falls back to the server key",
   r.key === process.env.ANTHROPIC_API_KEY && r.payer === "server", r.payer);

r = resolveAnthropicKey({ headers: { "x-anthropic-key": USER_KEY } }, OWNER);
ck("the owner's own key still wins over the server's", r.key === USER_KEY, r.payer);

r = resolveAnthropicKey({ headers: { "x-anthropic-key": "not-a-key" } }, STUDENT);
ck("junk is rejected before it reaches Anthropic", r.code === "bad_key" && r.status === 400,
   `${r.code} / HTTP ${r.status}`);

// The server key must never be reachable by claiming to be someone else:
// isAdmin compares against the VERIFIED email, and these are the values a
// handler would pass in.
r = resolveAnthropicKey({ headers: {} }, { id: "u3", email: "Owner@Example.com " });
ck("a near-miss on the owner's address does not get the server key",
   r.code === "byok_required", r.code || r.payer);

// On the test app the owner's key also pays for the accounts they named
// (owner, 2026-10-19: "she can just use mine"), by id, and only there.
console.log("\n  who pays on the test app: the owner's key for the accounts they named");
{
  const { OWNERS_KEY_ON_TEST_APP } = await import("../../src/lib/testApp.js");
  const LAURA = { id: OWNERS_KEY_ON_TEST_APP[0], email: "laura@example.com" };
  const on = (host, extra = {}) => ({ headers: { host, ...extra } });
  r = resolveAnthropicKey(on("dejareview-mlb.vercel.app"), LAURA);
  ck("Laura on the test app falls back to the server key",
     r.key === process.env.ANTHROPIC_API_KEY && r.payer === "server", r.code || r.payer);
  r = resolveAnthropicKey(on("french-flashcards-git-testing-mlboryczkas-projects.vercel.app"), LAURA);
  ck("  at its other address too", r.payer === "server", r.code || r.payer);
  r = resolveAnthropicKey(on("dejareview.vercel.app"), LAURA);
  ck("Laura on the students' app brings her own key, as any student does", r.code === "byok_required", r.code || r.payer);
  r = resolveAnthropicKey(on("dejareview-mlb.vercel.app"), STUDENT);
  ck("another student on the test app brings their own key", r.code === "byok_required", r.code || r.payer);
  r = resolveAnthropicKey(on("dejareview-mlb.vercel.app"), { id: "u9", email: LAURA.email });
  ck("  even with the same email on another account: it's the id that counts", r.code === "byok_required", r.code || r.payer);
  r = resolveAnthropicKey(on("dejareview-mlb.vercel.app", { "x-anthropic-key": USER_KEY }), LAURA);
  ck("Laura's own key, if she adds one, still wins", r.key === USER_KEY && r.payer === "user", r.payer);
  r = resolveAnthropicKey(on("dejareview-mlb.vercel.app"), OWNER);
  ck("the owner on the test app is unchanged", r.payer === "server", r.code || r.payer);
}

anthropic.close();

ck.done();
