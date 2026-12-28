// Instagram videos the owner saved, as far as they can be worked out without
// a browser or a database: reading Instagram's own export of the Saved list,
// choosing which videos a weekly run reads, the limits that run keeps, and
// the shape of a proposed card. (The owner, 2026-12-27: "Build export
// version".)
//
// The plan the owner approved, in five steps:
//   1. They keep tapping Save. Instagram's own export sends the Saved list to
//      their Google Drive on a schedule.
//   2. Once a week a run reads the newest list and picks up to 10 new videos.
//   3. It opens each one in a browser with no account signed in
//      (instagramReader.mjs) and reads the French and English on screen.
//   4. It checks each phrase in a dictionary, because creators make mistakes.
//   5. Proposed cards wait on the owner's review page, and only the ones they
//      approve join their French deck (instagramDeck.mjs).
//
// The limits are promises to the owner, and tests/suites/instagram-saves.mjs
// holds them: at most 10 videos opened a day, a pause between two, nothing
// more opened that day once Instagram blocks one or shows a robot check, or
// once two in a row fail to load.

export const MAX_A_DAY = 10;
export const PAUSE_MS = 8000;
// A post that didn't load at this many runs is given up on.
export const MAX_TRIES = 3;
// How many days of the opening record are kept.
const DAYS_KEPT = 60;

const clean = (x) => String(x ?? "").replace(/\s+/g, " ").trim();

// ── One saved post ──────────────────────────────────────────────────────

// A post's link, in any of the ways Instagram writes one: /p/<code>/,
// /reel/<code>/, /reels/<code>/, /tv/<code>/, and /<user>/p/<code>/.
const POST = /instagram\.com\/(?:[A-Za-z0-9._]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]{5,})/;
// Pages under /reels/ that are no post: a sound's page, the feed of videos.
const NOT_CODES = new Set(["audio", "videos", "explore"]);

const postFrom = (m) => {
  if (!m || NOT_CODES.has(m[2].toLowerCase())) return null;
  const kind = m[1] === "p" || m[1] === "tv" ? m[1] : "reel";
  return { code: m[2], kind, url: `https://www.instagram.com/${kind}/${m[2]}/` };
};

export const postOf = (text) => (typeof text === "string" ? postFrom(text.match(POST)) : null);
// Every post link in a text.
export const postsIn = (text) => (typeof text === "string" ? [...text.matchAll(new RegExp(POST.source, "g"))].map(postFrom).filter(Boolean) : []);

export const isCode = (code) => /^[A-Za-z0-9_-]{5,}$/.test(String(code || "")) && !NOT_CODES.has(String(code).toLowerCase());

// Instagram's export writes each byte of an accented letter as a character of
// its own: "français" arrives as "franÃ§ais". Put back when, and only when,
// the text reads as that: it has one of the pairs such text is made of (the
// first bytes of accented Latin letters, of typographic punctuation and of
// emoji), every character is a single byte, and the bytes are valid together.
// Text that was written correctly, such as "BEAUTÉ" before a non-breaking
// space, is left alone.
export function fixText(text) {
  const s = String(text ?? "");
  if (!/[\u00c2\u00c3\u00c5\u00e2\u00f0][\u0080-\u00bf]/.test(s) || /[^\u0000-\u00ff]/.test(s)) return s;
  const back = Buffer.from(s, "latin1").toString("utf8");
  return back.includes("\ufffd") ? s : back;
}

// Seconds since 1970 (or milliseconds), as a date; null when it is neither.
const when = (stamp) => {
  const n = Number(stamp);
  if (!Number.isFinite(n) || n <= 0) return null;
  const d = new Date(n > 1e11 ? n : n * 1000);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

// ── Reading the export ──────────────────────────────────────────────────
//
// Instagram has written the Saved list three ways, and may write it a fourth:
//
//   saved_posts.json, the older way:
//     { saved_saved_media: [ { title: <who posted it>,
//         string_map_data: { "Saved on": { href, timestamp } } } ] }
//   saved_posts.json, the newer way, a list of
//     { timestamp, label_values: [ { label: "URL", value, href },
//         { title: "Owner", dict: [ { dict: [ { label: "Username", value } ] } ] },
//         { label: "Caption", value } ] }
//   saved_collections.json:
//     { saved_saved_collections: [ { title: "Collection",
//         string_map_data: { Name: { value: <the collection> } } },
//       { title: <who posted it>, string_map_data: { Name: { value, href },
//         "Added Time": { timestamp } } }, ... ] }
//
// In those, only the field that holds the post's own link is read, so a link
// somebody wrote in a caption is never taken for a saved post. A file written
// some other way gives every post link found anywhere in it, with nothing
// known about each but the link.

// Instagram names a plain value with "label" and a nested one, such as the
// post's owner, with "title". A post can carry the same name twice, the
// first one empty.
const allLabelled = (values, name) => (Array.isArray(values) ? values : []).filter((v) => v && (v.label === name || v.title === name));
const labelled = (values, name) => allLabelled(values, name)[0];
const firstText = (values, name) => allLabelled(values, name).map((v) => v.value).find((t) => typeof t === "string" && t.trim());

function deepLabel(node, name, depth = 0) {
  if (!node || typeof node !== "object" || depth > 6) return null;
  if (node.label === name && typeof node.value === "string") return node.value;
  for (const v of Array.isArray(node) ? node : Object.values(node)) {
    const hit = deepLabel(v, name, depth + 1);
    if (hit) return hit;
  }
  return null;
}

function everyString(node, each, depth = 0) {
  if (typeof node === "string") return each(node);
  if (!node || typeof node !== "object" || depth > 40) return;
  if (!Array.isArray(node)) for (const k of Object.keys(node)) each(k);
  for (const v of Array.isArray(node) ? node : Object.values(node)) everyString(v, each, depth + 1);
}

// Every saved post in one export file: [{ code, kind, url, owner, caption,
// savedAt, collections }]. `data` is the parsed JSON, or the text of a file
// that isn't JSON (the export can be asked for as web pages).
export function parseExport(data) {
  const found = new Map();
  const put = ({ code, kind, url, owner, caption, savedAt, collection }) => {
    const had = found.get(code) || { code, kind, url, owner: null, caption: null, savedAt: null, collections: [] };
    had.owner ||= clean(fixText(owner)) || null;
    had.caption ||= clean(fixText(caption)) || null;
    had.savedAt ||= savedAt || null;
    if (collection && !had.collections.includes(collection)) had.collections.push(collection);
    found.set(code, had);
  };

  if (typeof data === "string") {
    for (const post of postsIn(data)) put(post);
    return [...found.values()];
  }

  const lists = Array.isArray(data) ? [data] : Object.values(data || {}).filter(Array.isArray);
  for (const list of lists) {
    for (const e of list) {
      if (!e || !Array.isArray(e.label_values)) continue;
      const link = labelled(e.label_values, "URL");
      const post = postOf(link?.href) || postOf(link?.value);
      if (!post) continue;
      put({
        ...post, owner: deepLabel(labelled(e.label_values, "Owner"), "Username"),
        caption: firstText(e.label_values, "Caption"), savedAt: when(e.timestamp),
      });
    }
  }

  for (const e of Array.isArray(data?.saved_saved_media) ? data.saved_saved_media : []) {
    const fields = Object.values(e?.string_map_data || {});
    const on = e?.string_map_data?.["Saved on"] || fields.find((v) => postOf(v?.href));
    const post = postOf(on?.href) || postOf(on?.value);
    if (post) put({ ...post, owner: e.title, savedAt: when(on.timestamp) });
  }

  let collection = null;
  for (const e of Array.isArray(data?.saved_saved_collections) ? data.saved_saved_collections : []) {
    const name = e?.string_map_data?.Name;
    const post = postOf(name?.href);
    if (!post) {
      if (e?.title === "Collection") collection = clean(fixText(name?.value)) || null;
      continue;
    }
    put({ ...post, owner: name?.value || e.title, savedAt: when(e.string_map_data?.["Added Time"]?.timestamp), collection });
  }

  if (!found.size) everyString(data, (s) => { for (const post of postsIn(s)) put(post); });
  return [...found.values()];
}

// ── What the run keeps between weeks ────────────────────────────────────
//
// state.saves[code]: the post, and how far it has got:
//   new         in the export, not opened yet
//   read        opened and its pictures saved; the run hasn't judged it yet
//   proposed    its cards wait for the owner
//   in-deck     every phrase it teaches is already in the owner's deck
//   not-french  it teaches no French
//   no-text     French, but nothing readable on screen (never guessed from)
//   unavailable Instagram no longer shows it, or it didn't load at three runs
//   added       the owner chose, and the chosen cards are in their deck
//   declined    the owner wanted none
// state.days[YYYY-MM-DD]: which posts were opened that day, how many in a row
// failed to load, and whether Instagram blocked one.
// state.lastOpenAt: when the reader last asked Instagram for a page.
// state.creators[username] = "french": someone whose videos teach French.
// state.notes[id]: something a person should see once (no export in Drive).

export const emptyState = () => ({ version: 1, saves: {}, days: {}, creators: {}, exports: [], notes: {}, lastOpenAt: 0 });

export function withShape(state) {
  const s = state && typeof state === "object" ? state : {};
  return {
    ...emptyState(), ...s, saves: s.saves || {}, days: s.days || {}, creators: s.creators || {}, exports: s.exports || [],
    notes: s.notes || {}, lastOpenAt: Number(s.lastOpenAt) || 0,
  };
}

// Adds the posts an export holds. One already known keeps its place and gains
// only what was missing (the newer export has captions, the older has none).
export function mergeSaves(state, items, nowIso) {
  let added = 0;
  for (const it of items || []) {
    if (!it || !isCode(it.code)) continue;
    const had = state.saves[it.code];
    if (!had) {
      state.saves[it.code] = {
        code: it.code, kind: it.kind || "reel", url: it.url, owner: it.owner || null, caption: it.caption || null,
        savedAt: it.savedAt || null, collections: [...(it.collections || [])], firstSeen: nowIso, status: "new",
      };
      added++;
      continue;
    }
    had.owner ||= it.owner || null;
    had.caption ||= it.caption || null;
    had.savedAt ||= it.savedAt || null;
    had.collections = [...new Set([...(had.collections || []), ...(it.collections || [])])];
  }
  return added;
}

// ── Which videos the run reads ──────────────────────────────────────────

const FRENCH = /fran[cç]ais|french|francés|verlan|\bargot\b/i;

// 0: very likely French (a collection the owner named for it, a creator
//    already known to teach French, or the caption or the account's name
//    says so);
// 1: not known either way;
// 2: from someone whose videos were twice found to teach no French, and
//    never found to teach any, whatever their name or captions say
//    ("frenchbulldog.daily").
export function tierOf(save, state) {
  const owner = save.owner || "";
  if ((save.collections || []).some((c) => FRENCH.test(c))) return 0;
  if (owner && state.creators?.[owner] === "french") return 0;
  if (owner) {
    const theirs = Object.values(state.saves).filter((s) => s.owner === owner);
    const taught = theirs.some((s) => ["proposed", "in-deck", "added", "declined", "no-text"].includes(s.status));
    if (!taught && theirs.filter((s) => s.status === "not-french").length >= 2) return 2;
  }
  return FRENCH.test(save.caption || "") || FRENCH.test(owner) ? 0 : 1;
}

const savedOrSeen = (s) => String(s.savedAt || s.firstSeen || "");

// What to do this run: the videos opened earlier and not yet judged, then the
// new ones to open, likeliest French first, those that never failed to load
// before those that did, newest first, as many as the day still has room for.
// A post already tried today is not offered again today.
export function pickNext(state, { today, max = MAX_A_DAY } = {}) {
  const day = state.days?.[today] || {};
  const opened = day.opened || [];
  const room = day.blocked ? 0 : Math.max(0, max - opened.length);
  const all = Object.values(state.saves);
  const fresh = all.filter((s) => s.status === "new" && !opened.includes(s.code))
    .map((s) => ({ s, tier: tierOf(s, state) }))
    .sort((a, b) => a.tier - b.tier || (a.s.tries || 0) - (b.s.tries || 0) || savedOrSeen(b.s).localeCompare(savedOrSeen(a.s)) || a.s.code.localeCompare(b.s.code));
  const brief = ({ s, tier }) => ({
    code: s.code, url: s.url, owner: s.owner, caption: s.caption, savedAt: s.savedAt, collections: s.collections || [],
    likelyFrench: tier === 0,
  });
  return {
    room, blocked: day.blocked || null,
    unfinished: all.filter((s) => s.status === "read").map((s) => ({ code: s.code, url: s.url, owner: s.owner, caption: s.caption, sheets: s.sheets || [] })),
    take: fresh.slice(0, room).map(brief),
    waiting: Math.max(0, fresh.length - room),
  };
}

// ── The limits ──────────────────────────────────────────────────────────

// Whether one more video may be opened now, and how long to wait first.
export function canOpen(state, code, { today, now, max = MAX_A_DAY, pauseMs = PAUSE_MS } = {}) {
  const day = state.days?.[today] || {};
  if (day.blocked) return { ok: false, why: "blocked", says: `Instagram stopped the reader today (${day.blocked.why}). Nothing more is opened today.` };
  const opened = day.opened || [];
  if (opened.includes(code)) return { ok: false, why: "opened", says: "That video was already opened today." };
  if (opened.length >= max) return { ok: false, why: "limit", says: `${max} videos were opened today, which is the limit.` };
  return { ok: true, waitMs: Math.max(0, (state.lastOpenAt || 0) + pauseMs - now) };
}

// Written before the page is asked for, so a run that dies still counted it.
export function noteOpen(state, code, { today, now }) {
  const day = (state.days[today] ||= { opened: [] });
  day.opened = [...(day.opened || []), code];
  state.lastOpenAt = now;
  const keep = Object.keys(state.days).sort().slice(-DAYS_KEPT);
  for (const d of Object.keys(state.days)) if (!keep.includes(d)) delete state.days[d];
}

export function noteBlock(state, code, why, { today, nowIso }) {
  const day = (state.days[today] ||= { opened: [] });
  day.blocked ||= { code, why, at: nowIso };
}

// What the reader came back with (instagramReader.mjs), written down:
//   ok, no-video  the post is "read"; its pictures wait for the run
//   unavailable   Instagram no longer shows it
//   blocked       nothing more is opened today
//   failed        tried again at a later run; two in a row end the day, since
//                 a block doesn't always say that it is one
// A post that was blocked or failed at three runs is given up on, so one post
// can't hold up every week.
export function noteResult(state, code, got, { today, nowIso, now }) {
  const s = state.saves[code];
  const day = (state.days[today] ||= { opened: [] });
  state.lastOpenAt = now;
  s.owner ||= clean(got.owner) || null;
  s.caption ||= clean(got.caption) || null;
  s.readAt = nowIso;
  if (got.status === "ok" || got.status === "no-video") {
    s.status = "read"; s.sheets = got.sheets || []; day.failedInARow = 0;
    return;
  }
  if (got.status === "unavailable") { s.status = "unavailable"; day.failedInARow = 0; return; }
  s.tries = (s.tries || 0) + 1;
  if (s.tries >= MAX_TRIES) { s.status = "unavailable"; s.note = `It didn't load at ${MAX_TRIES} runs.`; }
  if (got.status === "blocked") { noteBlock(state, code, got.why || "it refused the page", { today, nowIso }); return; }
  day.failedInARow = (day.failedInARow || 0) + 1;
  if (day.failedInARow >= 2) noteBlock(state, code, "two videos in a row didn't load", { today, nowIso });
}

// ── A proposed card ─────────────────────────────────────────────────────

export const CATEGORIES = ["V", "E", "G", "P"];
const ARTICLE = /^(?:(?:une|un|les|le|la|des|du)\s+|l['’]\s*)/i;

// A card's French with its capitals, its commas and full stops and its kind
// of apostrophe set aside. "?" and "!" stay: "Je pense !" is not "je pense".
export const bareFrench = (x) => String(x ?? "").normalize("NFC").toLowerCase().replace(/[’`]/g, "'")
  .replace(/[.,;:«»"…]/g, " ").replace(/\s+([?!])/g, "$1").replace(/\s+/g, " ").trim();

// The cards a run proposes for one video, checked for shape. A card is left
// out, with the reason, when it has no French or no English, when it names no
// dictionary page it was checked on (step 4 of the plan), when it holds two
// phrases at once, or when another card of the video has the same French.
//   { front, back, category?, check: { source, says }, shown? }
// `shown` is what the video wrote when the run corrected it.
export function tidyCards(cards) {
  const good = [], problems = [];
  (Array.isArray(cards) ? cards : []).forEach((c, i) => {
    const n = i + 1;
    const front = clean(c?.front), back = clean(c?.back), source = clean(c?.check?.source), shown = clean(c?.shown);
    if (!front || !back) return problems.push(`Card ${n} has no French or no English.`);
    if (front.length > 200 || back.length > 200) return problems.push(`Card ${n} ("${front.slice(0, 40)}…") is longer than 200 characters.`);
    if (/\s\/\s/.test(front)) return problems.push(`Card ${n} ("${front}") holds two phrases. Write one card for each.`);
    if (!/^https:\/\/\S+$/.test(source)) return problems.push(`Card ${n} ("${front}") names no dictionary page it was checked on.`);
    if (good.some((g) => bareFrench(g.front) === bareFrench(front))) return problems.push(`Card ${n} ("${front}") is on this video's list twice.`);
    const category = CATEGORIES.includes(c.category) ? c.category : /\s/.test(front.replace(ARTICLE, "")) ? "E" : "V";
    good.push({ front, back, category, check: { source, says: clean(c.check.says) }, ...(shown && shown !== front ? { shown } : null) });
  });
  return { cards: good, problems };
}

const DICTIONARIES = [
  [/(^|\.)larousse\.fr$/, "Larousse"], [/(^|\.)lerobert\.com$/, "Le Robert"], [/(^|\.)cnrtl\.fr$/, "CNRTL"],
  [/(^|\.)dictionnaire-academie\.fr$/, "the Académie française's dictionary"], [/(^|\.)oqlf\.gouv\.qc\.ca$/, "the OQLF"],
  [/(^|\.)wiktionary\.org$/, "Wiktionnaire"],
];

export function sourceName(url) {
  try {
    const host = new URL(url).hostname;
    return DICTIONARIES.find(([re]) => re.test(host))?.[1] || host;
  } catch { return ""; }
}

// ── The owner's choice ──────────────────────────────────────────────────

// A card the owner is asked about: not one they have or once removed, and not
// one already settled.
export const offered = (card) => !card.result && card.have !== "have" && card.have !== "removed";

// The cards an approval covers. `only` is the list of card numbers the owner
// kept (null: all). `backs` is { number: English } for cards whose English
// they changed. Returns { chosen: [{ card, n }], error }: an error, and
// nothing chosen, when a number isn't one of the cards that wait.
export function chooseCards(save, { only = null, backs = {} } = {}) {
  const cards = save.cards || [];
  const waits = (n) => Number.isInteger(n) && n >= 1 && n <= cards.length && offered(cards[n - 1]);
  const named = [...(only || []), ...Object.keys(backs).map(Number)];
  const wrong = named.filter((n) => !waits(n));
  if (wrong.length) return { chosen: [], error: `Card ${wrong[0]} isn't one of this video's cards that wait.` };
  if (only && !only.length) return { chosen: [], error: "--only names no card." };
  if (Object.values(backs).some((b) => !clean(b))) return { chosen: [], error: "--back gives no English." };
  const chosen = cards.map((card, i) => ({ card, n: i + 1 })).filter(({ card, n }) => offered(card) && (!only || only.includes(n)));
  return { chosen, error: null };
}

// Writes down what became of the chosen cards (`results`, one per chosen card:
// added, have, removed or wait), and that the cards the owner left out are
// settled too. The video is done once no card it offered still waits.
export function settleCards(save, chosen, results, { only = null, nowIso }) {
  chosen.forEach(({ card }, i) => {
    const r = results[i] || {};
    card.result = r.result === "wait" ? null : r.result || null;
    if (r.as) card.addedAs = r.as;
  });
  if (only) (save.cards || []).forEach((card, i) => { if (offered(card) && !only.includes(i + 1)) card.result = "not-chosen"; });
  const waiting = (save.cards || []).filter(offered).map((c) => c.front);
  if (!waiting.length) { save.status = "added"; save.decidedAt = nowIso; }
  return waiting;
}

// What waits for the owner, for the page that asks them: one entry per video
// with cards to decide, and the notes a person should see (a day Instagram
// stopped the reader, no export in Drive). Every entry and note has an `id`
// that stays the same from one reading to the next, so nothing is shown twice.
export function proposalsOf(state) {
  const cards = Object.values(state.saves)
    .filter((s) => s.status === "proposed" && (s.cards || []).some(offered))
    .sort((a, b) => String(a.proposedAt || "").localeCompare(String(b.proposedAt || "")) || a.code.localeCompare(b.code))
    .map((s) => ({
      id: s.code, creator: s.owner || null, url: s.url, savedOn: s.savedAt ? s.savedAt.slice(0, 10) : null,
      phrases: s.cards.map((c, i) => ({ c, n: i + 1 })).filter(({ c }) => offered(c)).map(({ c, n }) => ({
        n, french: c.front, english: c.back, checkedIn: sourceName(c.check.source), source: c.check.source, sourceSays: c.check.says || null,
        ...(c.shown ? { videoWrote: c.shown } : null), ...(c.have === "unsure" ? { mayBeTheSameAs: c.like || null } : null),
      })),
      alreadyInDeck: s.cards.filter((c) => c.have === "have").map((c) => c.front),
      removedEarlierByOwner: s.cards.filter((c) => c.have === "removed").map((c) => c.front),
      leftOut: s.leftOut || [],
    }));
  const notes = [
    ...Object.entries(state.days).filter(([, d]) => d.blocked).map(([day, d]) => ({
      id: `blocked:${day}`,
      text: `On ${day} Instagram stopped the signed-out reader at one video (${d.blocked.why}). The run stopped there and opened nothing more that day. It tries again at its next weekly run.`,
    })),
    ...Object.entries(state.notes || {}).map(([id, n]) => ({ id, text: n.text })),
  ];
  return { cards, notes };
}

// The numbers a run's last line reports.
export function countsOf(state) {
  const by = {};
  for (const s of Object.values(state.saves)) by[s.status] = (by[s.status] || 0) + 1;
  return { saves: Object.keys(state.saves).length, ...by };
}

// ── A command's words ───────────────────────────────────────────────────

// Reads what follows a command, strictly: an option that isn't known, one
// written "--only=1,3", or one that takes a value and has none stops the
// command, so a mistyped approval can never mean "all of them".
//   spec: { flags: ["--dry-run"], values: ["--only"], many: ["--back"], plain: 2 }
// Returns { plain, has(name), value(name), all(name) }, or throws.
export function readArgs(rest, { flags = [], values = [], many = [], plain: maxPlain = 0 } = {}) {
  const plain = [], seen = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (!a.startsWith("--")) { plain.push(a); continue; }
    if (flags.includes(a)) { seen[a] = [true]; continue; }
    if (values.includes(a) || many.includes(a)) {
      const v = rest[i + 1];
      if (v === undefined || v.startsWith("--") || !String(v).trim()) throw new Error(`${a} needs a value after it.`);
      if (values.includes(a) && seen[a]) throw new Error(`${a} is given twice.`);
      (seen[a] ||= []).push(v);
      i++;
      continue;
    }
    throw new Error(`${a} isn't an option of this command.`);
  }
  if (plain.length > maxPlain) throw new Error(`"${plain[maxPlain]}" is one word too many for this command.`);
  return { plain, has: (n) => !!seen[n], value: (n) => seen[n]?.[0] ?? "", all: (n) => seen[n] || [] };
}

// "1,3" as card numbers; throws on anything else.
export function numbersOf(text) {
  const parts = String(text).split(",").map((x) => x.trim());
  if (!parts.length || parts.some((p) => !/^\d+$/.test(p))) throw new Error(`--only takes card numbers with commas between them, such as 1,3.`);
  return [...new Set(parts.map(Number))];
}

// ["2=to be angry", ...] as { 2: "to be angry" }; throws on anything else.
export function backsOf(list) {
  const out = {};
  for (const b of list) {
    const m = String(b).match(/^(\d+)=([\s\S]+)$/);
    if (!m || !clean(m[2])) throw new Error(`--back takes <card number>=<the English>.`);
    out[Number(m[1])] = clean(m[2]);
  }
  return out;
}
