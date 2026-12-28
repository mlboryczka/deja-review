// The weekly reader of the Instagram videos the owner saved
// (scripts/instagram-saves.mjs; the owner, 2026-12-27: "Build export
// version"). No browser, no Instagram and no live database here. In plain
// words:
//   - Instagram's export of the Saved list is read in every way it has been
//     written, a post already known is never counted twice, and a link in a
//     caption is never taken for a saved post;
//   - the run reads the likeliest French videos first, newest first;
//   - the limits hold, through the command itself: 10 videos a day, 8 seconds
//     between two even when two commands start at once, and nothing more that
//     day after a block or two failures in a row;
//   - Instagram's answer is read as a block, a post that is gone, or a post;
//   - a card with no dictionary page behind it is never proposed;
//   - only the cards the owner approved are added, to their deck only, as new
//     cards, and a card they have (or removed) is left exactly as it is.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checker } from "../check.mjs";
import { fakeSupabase } from "../fake-supabase.mjs";
import {
  MAX_A_DAY, PAUSE_MS, MAX_TRIES, postOf, postsIn, isCode, fixText, parseExport, mergeSaves, emptyState, withShape, tierOf, pickNext,
  canOpen, noteOpen, noteResult, tidyCards, bareFrench, sourceName, proposalsOf, offered, chooseCards, settleCards, readArgs, numbersOf, backsOf,
} from "../../scripts/lib/instagramSaves.mjs";
import { readAnswer } from "../../scripts/lib/instagramReader.mjs";
import { addApproved, checkAgainstDeck, sourceOf } from "../../scripts/lib/instagramDeck.mjs";
import { pageText, linesAbout, definitionLines, termOf, lookUp } from "../../scripts/lib/dictionaryLookup.mjs";
import { addedByStudent } from "../../src/lib/sessionQueue.js";

const ck = checker();
const NOW = Date.parse("2026-12-27T18:00:00Z");
const ISO = new Date(NOW).toISOString();
const throws = (fn) => { try { fn(); return ""; } catch (e) { return String(e.message); } };

// ── The export ──────────────────────────────────────────────────────────

console.log("\n  a post's link");
ck("a reel, a post, the plural /reels/ and a link with the account's name in it all give the post's code",
   postOf("https://www.instagram.com/reel/Dabc123_-x/")?.code === "Dabc123_-x" && postOf("https://www.instagram.com/p/Cxyz98765/")?.kind === "p" &&
   postOf("https://www.instagram.com/reels/Dabc123_-x/")?.url === "https://www.instagram.com/reel/Dabc123_-x/" &&
   postOf("https://www.instagram.com/some.teacher/p/Cxyz98765/?img_index=1")?.code === "Cxyz98765");
ck("a profile, a story, a sound's page and other sites give nothing",
   !postOf("https://www.instagram.com/some.teacher/") && !postOf("https://www.instagram.com/stories/some.teacher/123456/") &&
   !postOf("https://www.instagram.com/reels/audio/1234567890/") && !isCode("audio") && !isCode("../../etc") &&
   !postOf("https://example.com/reel/Dabc123_-x/") && !postOf(null));
ck("every link in a text is found", postsIn("a https://www.instagram.com/reel/Daaaaa11111/ b https://www.instagram.com/p/Cbbbbb22222/").length === 2);
ck("Instagram's broken accents are put back",
   fixText("le franÃ§ais, câ\u0080\u0099est Ã§a") === "le français, c’est ça" && fixText("Ã©tÃ© ð\u009f\u0098\u0080") === "été 😀");
ck("text that was written correctly is left alone, even where its letters could be read as broken ones",
   fixText("déjà vu") === "déjà vu" && fixText("plain") === "plain" && fixText("Ã et 😀") === "Ã et 😀" &&
   fixText("LA BEAUTÉ\u00a0!") === "LA BEAUTÉ\u00a0!" && fixText("À\u00a0bientôt") === "À\u00a0bientôt");

const CLASSIC = { saved_saved_media: [
  { title: "prof.de.francais", string_map_data: { "Saved on": { href: "https://www.instagram.com/reel/Daaaaa11111/", timestamp: 1766500000 } } },
  { title: "recipes.daily", string_map_data: { "Saved on": { href: "https://www.instagram.com/p/Cbbbbb22222/", timestamp: 1766400000 } } },
] };
const LABELS = [
  { timestamp: 1766600000, media: [], label_values: [
    { label: "URL", value: "https://www.instagram.com/reel/Dccccc33333/", href: "https://www.instagram.com/reel/Dccccc33333/" },
    { label: "Owner", dict: [{ dict: [{ label: "Username", value: "argot.du.jour" }, { label: "Name", value: "Argot" }] }] },
    { label: "Caption", value: "5 expressions en franÃ§ais #learnfrench, part 2 of https://www.instagram.com/reel/Dzzzzz99999/" },
  ] },
  { timestamp: 1766500000, media: [], label_values: [{ label: "URL", value: "https://www.instagram.com/reel/Daaaaa11111/" }, { label: "Caption", value: "Verlan 101" }] },
];
const COLLECTIONS = { saved_saved_collections: [
  { title: "Collection", string_map_data: { Name: { value: "FranÃ§ais" }, "Creation Time": { timestamp: 1760000000 } } },
  { title: "dog.clips", string_map_data: { Name: { value: "dog.clips", href: "https://www.instagram.com/reel/Dddddd44444/" }, "Added Time": { timestamp: 1766300000 } } },
  { title: "Collection", string_map_data: { Name: { value: "Recipes" } } },
  { title: "recipes.daily", string_map_data: { Name: { value: "recipes.daily", href: "https://www.instagram.com/p/Cbbbbb22222/" }, "Added Time": { timestamp: 1766400000 } } },
] };

console.log("\n  reading the export");
{
  const classic = parseExport(CLASSIC);
  ck("the older saved_posts.json gives each post with who posted it and when it was saved",
     classic.length === 2 && classic[0].code === "Daaaaa11111" && classic[0].owner === "prof.de.francais" &&
     classic[0].savedAt === new Date(1766500000 * 1000).toISOString() && classic[1].kind === "p");
  const labels = parseExport(LABELS);
  ck("the newer saved_posts.json gives the caption too, with its accents put back",
     labels.length === 2 && labels[0].owner === "argot.du.jour" && /^5 expressions en français #learnfrench/.test(labels[0].caption) &&
     labels[1].caption === "Verlan 101" && labels[1].owner === null);
  ck("a link written in a caption is not a saved post", !labels.some((l) => l.code === "Dzzzzz99999"));
  ck("the newer list is read the same when it sits under a name of its own", parseExport({ saved_posts: LABELS }).length === 2);
  // The shape of the export Instagram sent on 2026-12-28: the owner sits under
  // "title", and a post can carry an empty Caption before the real one.
  const sent = parseExport([{ timestamp: 1798432492, media: [], label_values: [
    { label: "URL", value: "https://www.instagram.com/reel/Djjjjj12345/", href: "https://www.instagram.com/reel/Djjjjj12345/" },
    { label: "Caption", value: "" }, { label: "Caption", value: "NOOB FRENCH vs PRO FRENCH" }, { label: "Title", value: "" },
    { dict: [{ dict: [{ label: "Name", value: "learnfrench" }], title: "" }], title: "Hashtags" },
    { dict: [{ dict: [{ label: "URL", value: "" }, { label: "Name", value: "Prof" }, { label: "Username", value: "prof.de.francais" }], title: "" }], title: "Owner" },
    { dict: [], title: "Brand partner" },
  ] }]);
  ck("the list Instagram sends to Google Drive gives who posted each post, and its caption when an empty one comes first",
     sent.length === 1 && sent[0].owner === "prof.de.francais" && sent[0].caption === "NOOB FRENCH vs PRO FRENCH");
  const cols = parseExport(COLLECTIONS);
  ck("saved_collections.json says which collection each post is in",
     cols.length === 2 && cols.find((c) => c.code === "Dddddd44444").collections[0] === "Français" &&
     cols.find((c) => c.code === "Cbbbbb22222").collections[0] === "Recipes");
  ck("a file written some other way still gives every post link in it, once each",
     parseExport({ anything: [{ deep: { link: "https://www.instagram.com/reel/Deeeee55555/" } }, "https://www.instagram.com/reel/Deeeee55555/?x=1 and https://www.instagram.com/p/Chhhhh88888/"] }).length === 2 &&
     parseExport({ "https://www.instagram.com/reel/Dkeyyy12345/": true }).length === 1 &&
     parseExport('<a href="https://www.instagram.com/reel/Dfffff66666/">x</a> <a href="https://www.instagram.com/p/Cggggg77777/">y</a>').length === 2 &&
     parseExport({}).length === 0 && parseExport(null).length === 0);

  const state = emptyState();
  const first = mergeSaves(state, classic, ISO);
  const again = mergeSaves(state, [...labels, ...cols], ISO);
  const s = state.saves.Daaaaa11111;
  ck("a post already known is not counted again, and gains only what was missing",
     first === 2 && again === 2 && Object.keys(state.saves).length === 4 && s.owner === "prof.de.francais" && s.caption === "Verlan 101" &&
     s.status === "new" && state.saves.Cbbbbb22222.collections[0] === "Recipes");
  s.status = "added";
  mergeSaves(state, classic, ISO);
  ck("reading the export again leaves a post that was already dealt with as it is", state.saves.Daaaaa11111.status === "added");
}

// ── Which videos, and the limits ────────────────────────────────────────

console.log("\n  which videos the run reads");
{
  const state = emptyState();
  mergeSaves(state, [...parseExport(CLASSIC), ...parseExport(LABELS), ...parseExport(COLLECTIONS)], ISO);
  const today = "2026-12-27";
  const next = pickNext(state, { today });
  ck("likely French comes first (a caption, an account's name, a collection named for it), newest first, then the rest",
     next.take.map((t) => t.code).join(" ") === "Dccccc33333 Daaaaa11111 Dddddd44444 Cbbbbb22222" && next.take[0].likelyFrench && !next.take[3].likelyFrench,
     next.take.map((t) => t.code).join(" "));
  state.creators["recipes.daily"] = "french";
  ck("a creator known to teach French is read first too", tierOf(state.saves.Cbbbbb22222, state) === 0);
  delete state.creators["recipes.daily"];

  mergeSaves(state, [1, 2, 3].map((i) => ({ code: `Dnofr${i}xxxxx`, kind: "reel", url: "u", owner: "frenchbulldog.daily", savedAt: ISO })), ISO);
  ck("an account with French in its name is read early at first", tierOf(state.saves.Dnofr3xxxxx, state) === 0);
  state.saves.Dnofr1xxxxx.status = "not-french";
  state.saves.Dnofr2xxxxx.status = "not-french";
  ck("someone whose videos twice taught no French goes to the end, whatever their name says",
     tierOf(state.saves.Dnofr3xxxxx, state) === 2 && pickNext(state, { today }).take.at(-1).code === "Dnofr3xxxxx");
  state.saves.Daaaaa11111.tries = 1;
  ck("a video that failed to load before comes after those of its kind that never failed",
     pickNext(state, { today }).take.map((t) => t.code).slice(0, 2).join(" ") === "Dccccc33333 Dddddd44444");

  const many = emptyState();
  mergeSaves(many, Array.from({ length: 25 }, (_, i) => ({ code: `Dmany${String(i).padStart(5, "0")}`, kind: "reel", url: "u" })), ISO);
  const first = pickNext(many, { today });
  ck(`a run takes ${MAX_A_DAY} at most and says how many wait`, MAX_A_DAY === 10 && first.take.length === 10 && first.waiting === 15 && first.room === 10);

  let now = NOW;
  for (const t of first.take.slice(0, 9)) { noteOpen(many, t.code, { today, now }); now += PAUSE_MS; }
  ck("after nine, there is room for one more", pickNext(many, { today }).room === 1 && canOpen(many, first.take[9].code, { today, now }).ok);
  ck("a video opened today is not offered again today, even if it is still new", !pickNext(many, { today }).take.some((t) => t.code === first.take[0].code));
  ck("the next one waits until 8 seconds after the one before", PAUSE_MS === 8000 && canOpen(many, first.take[9].code, { today, now: now - PAUSE_MS + 3000 }).waitMs === 5000 &&
     canOpen(many, first.take[9].code, { today, now: now + 60000 }).waitMs === 0);
  ck("the pause holds across midnight", canOpen(many, first.take[9].code, { today: "2026-12-28", now: now - PAUSE_MS + 3000 }).waitMs === 5000);
  ck("a video opened today isn't opened again today", canOpen(many, first.take[0].code, { today, now }).why === "opened");
  noteOpen(many, first.take[9].code, { today, now });
  const full = canOpen(many, "Dmany00011", { today, now: now + 60000 });
  ck("the eleventh of the day is refused", !full.ok && full.why === "limit" && pickNext(many, { today }).take.length === 0);
  ck("the next day has room again", canOpen(many, "Dmany00011", { today: "2026-12-28", now: now + 86400000 }).ok && pickNext(many, { today: "2026-12-28" }).room === 10);
}

console.log("\n  what the reader came back with");
{
  const today = "2026-12-27";
  const at = { today, nowIso: ISO, now: NOW };
  const fresh = (codes) => { const s = emptyState(); mergeSaves(s, codes.map((code) => ({ code, kind: "reel", url: "u" })), ISO); return s; };

  const blocked = fresh(["Dblok11111", "Dblok22222"]);
  noteOpen(blocked, "Dblok11111", { today, now: NOW });
  noteResult(blocked, "Dblok11111", { status: "blocked", why: "it answered 429, too many requests" }, at);
  const after = canOpen(blocked, "Dblok22222", { today, now: NOW + 3600000 });
  ck("once Instagram blocks one, nothing more is opened that day", !after.ok && after.why === "blocked" && pickNext(blocked, { today }).room === 0 &&
     pickNext(blocked, { today }).take.length === 0);
  ck("the blocked video is tried again another day, after the others", blocked.saves.Dblok11111.status === "new" && blocked.saves.Dblok11111.tries === 1 &&
     pickNext(blocked, { today: "2027-01-03" }).take.map((t) => t.code).join(" ") === "Dblok22222 Dblok11111");
  ck("the block is a note for the owner, with the day in its id so it is shown once",
     proposalsOf(blocked).notes.length === 1 && proposalsOf(blocked).notes[0].id === "blocked:2026-12-27" && /429/.test(proposalsOf(blocked).notes[0].text));

  const failing = fresh(["Dfail11111", "Dfail22222", "Dfail33333"]);
  noteResult(failing, "Dfail11111", { status: "failed", why: "the page showed no post" }, at);
  ck("one failure doesn't end the day", canOpen(failing, "Dfail22222", { today, now: NOW + 60000 }).ok);
  noteResult(failing, "Dfail22222", { status: "failed", why: "the page showed no post" }, at);
  ck("two failures in a row do, because a block doesn't always say that it is one", canOpen(failing, "Dfail33333", { today, now: NOW + 60000 }).why === "blocked");

  const mixed = fresh(["Dmix111111", "Dmix222222", "Dmix333333"]);
  noteResult(mixed, "Dmix111111", { status: "failed", why: "x" }, at);
  noteResult(mixed, "Dmix222222", { status: "ok", owner: "prof.de.francais", caption: "c", sheets: ["a.jpg"] }, at);
  noteResult(mixed, "Dmix333333", { status: "failed", why: "x" }, at);
  ck("a failure, a video that loads, then a failure is not two in a row", canOpen(mixed, "Dother1111", { today, now: NOW + 60000 }).ok &&
     mixed.saves.Dmix222222.status === "read" && mixed.saves.Dmix222222.owner === "prof.de.francais" && mixed.saves.Dmix222222.sheets[0] === "a.jpg");

  const stubborn = fresh(["Dstub11111"]);
  for (let i = 0; i < MAX_TRIES; i++) noteResult(stubborn, "Dstub11111", { status: "blocked", why: "x" }, { today: `2027-01-0${i + 1}`, nowIso: ISO, now: NOW });
  ck("a video that didn't load at three runs is given up on, so it can't hold up every week",
     MAX_TRIES === 3 && stubborn.saves.Dstub11111.status === "unavailable" && pickNext(stubborn, { today: "2027-02-01" }).take.length === 0);
  const gone = fresh(["Dgone11111"]);
  noteResult(gone, "Dgone11111", { status: "unavailable" }, at);
  ck("a post Instagram no longer shows is not a failure", gone.saves.Dgone11111.status === "unavailable" && !gone.days[today].blocked && !gone.saves.Dgone11111.tries);
  ck("what is remembered keeps its shape when it comes back from a file", withShape(JSON.parse(JSON.stringify(blocked))).days[today].blocked.code === "Dblok11111" &&
     Object.keys(withShape(null).saves).length === 0 && withShape({}).lastOpenAt === 0);
}

console.log("\n  Instagram's answer");
const post = { isPost: true, hasVideo: false, wantsVideo: false, text: "" };
ck("too many requests, a refusal, a sign-in page and a robot check are blocks",
   readAnswer({ http: 429, url: "u" }).status === "blocked" && readAnswer({ http: 403, url: "u" }).status === "blocked" &&
   readAnswer({ http: 200, url: "https://www.instagram.com/accounts/login/?next=x", text: "Log in" }).status === "blocked" &&
   readAnswer({ http: 200, url: "https://www.instagram.com/challenge/?next=x" }).status === "blocked" &&
   readAnswer({ http: 200, url: "u", text: "Please wait a few minutes before you try again." }).status === "blocked");
ck("an error with no page, and a page that keeps redirecting, are blocks too",
   readAnswer({ http: 429, url: "u", loadError: "page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE at https://x" }).status === "blocked" &&
   readAnswer({ http: null, url: "u", loadError: "page.goto: net::ERR_HTTP_RESPONSE_CODE_FAILURE" }).status === "blocked" &&
   readAnswer({ http: null, url: "u", loadError: "page.goto: net::ERR_TOO_MANY_REDIRECTS" }).status === "blocked");
ck("a sign-in wall at the post's own address is a block, not a photo",
   readAnswer({ http: 200, url: "https://www.instagram.com/p/x/embed/captioned/", text: "Log in to see photos and videos. Sign up", isPost: false, hasVideo: false }).status === "blocked");
ck("a page that shows no post is never taken for one: empty, or an answer the reader doesn't know",
   readAnswer({ http: 200, url: "u", text: "", isPost: false }).status === "failed" && readAnswer({ http: 400, url: "u", ...post }).status === "failed" &&
   readAnswer({ http: 503, url: "u" }).status === "failed" && readAnswer({ http: null, url: "u", loadError: "Timeout 45000ms exceeded" }).status === "failed");
ck("a post that is gone is not a block",
   readAnswer({ http: 404, url: "u" }).status === "unavailable" &&
   readAnswer({ http: 200, url: "u", text: "The link to this photo or video may be broken, or the post may have been removed.", isPost: false }).status === "unavailable");
ck("a post is a post whatever its caption says",
   readAnswer({ http: 200, url: "u", text: "try again later, said the teacher", hasVideo: true, isPost: true }).status === "ok" &&
   readAnswer({ http: 200, url: "u", ...post, text: "How I automated my notes. No longer available in stores. Log in" }).status === "no-video");
ck("a reel whose video didn't appear is tried again, not filed as a photo",
   readAnswer({ http: 200, url: "u", ...post, wantsVideo: true }).status === "failed" && readAnswer({ http: 200, url: "u", ...post }).status === "no-video");

// ── The dictionary ──────────────────────────────────────────────────────

console.log("\n  the dictionary lookup");
{
  const html = "<html><head><title>x</title><script>var a = '<p>en p&eacute;tard</p>';</script></head><body><div>Menu</div><h2>D&eacute;finitions</h2><ul><li>Familier.</li><li>En p&eacute;tard, en col&egrave;re.</li><li>Petite pi&egrave;ce d&#39;artifice.</li></ul></body></html>";
  const lines = pageText(html);
  ck("a page's words are read without its code", lines.join("|") === "Menu|Définitions|Familier.|En pétard, en colère.|Petite pièce d'artifice.", lines.join("|"));
  ck("the lines about a phrase come with the label before them, accents aside",
     linesAbout(lines, "en petard").join("|") === "Familier. En pétard, en colère." && linesAbout(lines, "pas là").length === 0);
  ck("a word looked up on its own gives its definitions, not the menu", definitionLines(lines).join("|") === "En pétard, en colère.|Petite pièce d'artifice.");
  ck("\"pétard::en pétard\" is the entry of one and the phrase inside it", termOf("pétard::en pétard").head === "pétard" && termOf("pétard::en pétard").find === "en pétard" && termOf("meuf").find === "meuf");
  const asked = [];
  const got = await lookUp(["pétard::en pétard", "zzz"], { get: async (url) => { asked.push(url); return /zzz/.test(url) ? { status: 404, url, text: "" } : { status: 200, url: `${url}/59921`, text: html }; } });
  ck("each word is asked of Larousse and Le Robert, and the page's own address comes back with what it says",
     asked.length === 4 && /larousse\.fr\/dictionnaires\/francais\/p%C3%A9tard$/.test(asked[0]) && /lerobert\.com\/definition\/petard$/.test(asked[1]) &&
     got[0].pages[0].page.endsWith("/59921") && got[0].pages[0].says[0] === "Familier. En pétard, en colère." && got[0].pages[0].dictionary === "Larousse");
  ck("a word with no entry says so, and a site that refuses is not asked twice", got[1].pages.every((p) => p.status === 404 && /no entry/.test(p.note)) && asked.filter((u) => /zzz/.test(u)).length === 2);
}

// ── The cards ───────────────────────────────────────────────────────────

const LAROUSSE = "https://www.larousse.fr/dictionnaires/francais/p%C3%A9tard/59921";
const card = (front, back, more = {}) => ({ front, back, check: { source: LAROUSSE, says: "familier" }, ...more });

console.log("\n  a proposed card");
{
  const { cards, problems } = tidyCards([
    card("  être en  pétard ", "to be angry (informal)", { shown: "J'suis en pétard" }),
    card("une meuf", "a woman, a girl (slang)"),
    { front: "c'est chelou", back: "it's weird (slang)" },
    card("", "nothing"),
    card("Une meuf.", "a girl"),
    card("un keum", "a guy (slang)", { check: { source: "http://not-secure.example/keum" } }),
    card("une meuf / une femme", "a woman"),
  ]);
  ck("a card is tidied, and a phrase is an expression while a word with its article is vocabulary",
     cards.length === 2 && cards[0].front === "être en pétard" && cards[0].category === "E" && cards[1].category === "V" && cards[0].shown === "J'suis en pétard");
  ck("a card with no dictionary page behind it, no French, the French of another card, or two phrases at once is left out, with the reason",
     problems.length === 5 && /names no dictionary page/.test(problems[0]) && /no French/.test(problems[1]) && /twice/.test(problems[2]) &&
     /names no dictionary page/.test(problems[3]) && /two phrases/.test(problems[4]), problems.join(" | "));
  ck("the dictionary is named for the owner", sourceName(LAROUSSE) === "Larousse" && sourceName("https://dictionnaire.lerobert.com/definition/meuf") === "Le Robert" &&
     sourceName("https://www.cnrtl.fr/definition/chelou") === "CNRTL" && sourceName("nonsense") === "");
  ck("commas, capitals and the kind of apostrophe are set aside when two phrases are compared, but not ! or ?",
     bareFrench("Ouais, c’est ça.") === bareFrench("ouais c'est ça") && bareFrench("Ça va ?") === bareFrench("ça va?") && bareFrench("Je pense !") !== bareFrench("je pense"));
}

console.log("\n  the owner's choice");
{
  const video = () => ({ code: "Dchoice1111", status: "proposed", cards: [
    { front: "a", back: "A", have: "new" }, { front: "b", back: "B", have: "have" }, { front: "c", back: "C", have: "unsure" },
    { front: "d", back: "D", have: "removed" }, { front: "e", back: "E", have: "new" },
  ] });
  ck("the owner is asked about new and unsure cards, never about one they have or removed", video().cards.map(offered).join(" ") === "true false true false true");
  ck("an approval covers the cards that wait, or only the numbers kept",
     chooseCards(video()).chosen.map((c) => c.n).join(" ") === "1 3 5" && chooseCards(video(), { only: [1, 5] }).chosen.map((c) => c.n).join(" ") === "1 5");
  ck("a number that isn't a waiting card stops the approval: nothing is chosen",
     /Card 2/.test(chooseCards(video(), { only: [1, 2] }).error) && chooseCards(video(), { only: [1, 2] }).chosen.length === 0 &&
     /Card 9/.test(chooseCards(video(), { only: [9] }).error) && /Card 4/.test(chooseCards(video(), { backs: { 4: "x" } }).error) &&
     /names no card/.test(chooseCards(video(), { only: [] }).error));

  const v = video();
  const first = chooseCards(v, { only: [1, 3] });
  const waiting = settleCards(v, first.chosen, [{ result: "added" }, { result: "wait" }], { only: [1, 3], nowIso: ISO });
  ck("a card left out is settled, and a card that waits keeps the video open",
     waiting.join() === "c" && v.status === "proposed" && v.cards[0].result === "added" && v.cards[4].result === "not-chosen" && v.cards[2].result === null);
  const again = chooseCards(v);
  ck("a second, plain approval settles only the card that waits: the card left out is never added",
     again.chosen.map((c) => c.n).join() === "3" && /Card 5/.test(chooseCards(v, { only: [5] }).error));
  settleCards(v, again.chosen, [{ result: "added", as: "c (label)" }], { nowIso: ISO });
  ck("the video is done once nothing waits", v.status === "added" && v.cards[2].addedAs === "c (label)" && proposalsOf({ saves: { x: v }, days: {}, notes: {} }).cards.length === 0);

  const shown = proposalsOf({ saves: { x: { ...video(), url: "u", cards: video().cards.map((c) => ({ ...c, check: { source: LAROUSSE, says: "s" }, like: "c = see" })) } }, days: {}, notes: { "no-export:2026-12-27": { text: "No export." } } });
  ck("the page is told the cards to decide by their numbers, the ones the owner has or removed, and the card an unsure one looks like",
     shown.cards[0].phrases.map((p) => p.n).join(" ") === "1 3 5" && shown.cards[0].alreadyInDeck.join() === "b" && shown.cards[0].removedEarlierByOwner.join() === "d" &&
     shown.cards[0].phrases[1].mayBeTheSameAs === "c = see" && shown.notes[0].id === "no-export:2026-12-27");

  const spec = { flags: ["--dry-run"], values: ["--only", "--email"], many: ["--back"], plain: 1 };
  ck("an approval's words are read strictly",
     readArgs(["Dx1234567", "--only", "1,3", "--back", "2=to be angry", "--back", "3=x=y"], spec).all("--back").length === 2 &&
     numbersOf("1, 3").join() === "1,3" && backsOf(["2=to be angry", "3=x=y"])[3] === "x=y");
  ck("a mistyped approval is refused, never read as \"all of them\"",
     /isn't an option/.test(throws(() => readArgs(["Dx1234567", "--only=1,3"], spec))) && /needs a value/.test(throws(() => readArgs(["Dx1234567", "--only"], spec))) &&
     /needs a value/.test(throws(() => readArgs(["Dx1234567", "--only", ""], spec))) && /needs a value/.test(throws(() => readArgs(["Dx1234567", "--only", "--dry-run"], spec))) &&
     /one word too many/.test(throws(() => readArgs(["Dx1234567", "--only", "1", "3"], spec))) && /isn't an option/.test(throws(() => readArgs(["Dx1234567", "--dry-run=true"], spec))) &&
     /given twice/.test(throws(() => readArgs(["Dx1234567", "--only", "1", "--only", "2"], spec))) &&
     /card numbers/.test(throws(() => numbersOf("1;3"))) && /card numbers/.test(throws(() => numbersOf("all"))) && /--back takes/.test(throws(() => backsOf(["2"]))));
}

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const deckRow = (id, front, back, more = {}) => ({ id, user_id: OWNER, front, back, category: "V", dates: ["2026-03-01"], source: "cahier-upload", ...more });
const noAnswer = () => Promise.reject(new Error("no key"));

console.log("\n  the owner's deck");
{
  const db = fakeSupabase({ tables: { user_cards: [
    deckRow(1, "c'est n'importe quoi", "that's nonsense"),
    deckRow(2, "un mec", "a guy"),
    deckRow(3, "ouais", "yeah"),
    deckRow(4, "relou", "annoying", { source: "archived:cahier-upload", archived_reason: "removed" }),
    { id: 5, user_id: OTHER, front: "une meuf", back: "a woman", category: "V", dates: [], source: "cahier-upload" },
    deckRow(6, "je pense", "I think"),
  ] } });
  const before = JSON.stringify(db.tables.user_cards);
  const proposed = tidyCards([
    card("c'est n'importe quoi", "that's nonsense"),
    card("une meuf", "a woman, a girl (slang)"),
    card("Ouais, c'est ça", "yeah, right (said with doubt)"),
    card("relou", "annoying (slang)"),
    card("le mec", "the boyfriend"),
  ]).cards;

  const looked = await checkAgainstDeck({ db, userId: OWNER, cards: proposed, code: "Dtest11111" });
  ck("looking says which cards the owner has, which are new, and which look like one they have, and writes nothing",
     looked.map((l) => l.have).join(" ") === "have new new removed unsure" && looked[0].like === "c'est n'importe quoi = that's nonsense" &&
     JSON.stringify(db.tables.user_cards) === before, looked.map((l) => l.have).join(" "));
  ck("an unsure card comes with the card it looks like", looked[4].like === "un mec = a guy", String(looked[4].like));

  const { results, askError } = await addApproved({ db, userId: OWNER, cards: proposed, code: "Dtest11111", ask: noAnswer });
  const mine = db.tables.user_cards.filter((r) => r.user_id === OWNER);
  const added = mine.filter((r) => r.source === sourceOf("Dtest11111"));
  ck("only new cards are written: one the owner has, one they removed and a look-alike that can't be settled are not",
     results.map((r) => r.result).join(" ") === "have added added removed wait" && added.length === 2 && !!askError, results.map((r) => r.result).join(" "));
  ck("a phrase with a comma is one card, whole, even when the owner has a word of it",
     added.some((r) => r.front === "Ouais, c'est ça" && r.back === "yeah, right (said with doubt)" && r.category === "E"));
  ck("a new card has no class dates and says which video it came from, so the app treats it as one the owner added",
     added.every((r) => Array.isArray(r.dates) && r.dates.length === 0 && r.source === "instagram:Dtest11111" && addedByStudent(r)));
  ck("every card the owner had is exactly as it was, and nobody else's deck is touched",
     JSON.stringify(db.tables.user_cards.filter((r) => r.id <= 6)) === before && db.tables.user_cards.filter((r) => r.user_id === OTHER).length === 1);

  const second = await addApproved({ db, userId: OWNER, cards: proposed, code: "Dtest11111", ask: noAnswer });
  ck("the same approval run again adds nothing, and still says which cards this video added",
     second.results.map((r) => r.result).join(" ") === "have added added removed wait" && db.tables.user_cards.filter((r) => r.user_id === OWNER).length === mine.length,
     second.results.map((r) => r.result).join(" "));

  const settled = await addApproved({ db, userId: OWNER, cards: [proposed[4]], code: "Dtest11111", ask: async (pairs) => pairs.map(() => "same") });
  const different = await addApproved({ db, userId: OWNER, cards: [card("le mec", "the boyfriend")], code: "Dtest22222", ask: async (pairs) => pairs.map(() => "different") });
  ck("a look-alike is the owner's card when Claude says it is the same, and a new card when Claude says it is different",
     settled.results[0].result === "have" && different.results[0].result === "added" &&
     db.tables.user_cards.some((r) => r.user_id === OWNER && r.source === "instagram:Dtest22222" && /^le mec/.test(r.front)),
     JSON.stringify([settled.results, different.results]));

  const respelt = await addApproved({ db, userId: OWNER, cards: tidyCards([card("Ouais c'est ça", "yeah, right")]).cards, code: "Dtest33333", ask: noAnswer });
  ck("the same phrase written without its comma is the card the owner has", respelt.results[0].result === "have", JSON.stringify(respelt.results));
  const bang = await checkAgainstDeck({ db, userId: OWNER, cards: tidyCards([card("Je pense !", "I think so!")]).cards, code: "Dtest33333" });
  ck("a phrase that differs by its ! is not called a card the owner has", bang[0].have !== "have", bang[0].have);

  const count = db.tables.user_cards.length;
  const twice = await addApproved({ db, userId: OWNER, cards: [
    { front: "Garde la pêche, mon gars", back: "keep your spirits up, mate", category: "E" }, { front: "garde la pêche mon gars", back: "stay cheerful, mate", category: "E" },
  ], code: "Dtest44444", ask: noAnswer });
  ck("the same phrase twice on one video's list is added once, and both are reported true",
     db.tables.user_cards.length === count + 1 && twice.results.map((r) => r.result).join(" ") === "added added", twice.results.map((r) => r.result).join(" "));

  // A card written by something else between reading the deck and writing.
  const racing = { ...db, from: (name) => {
    const b = db.from(name);
    const upsert = b.upsert;
    b.upsert = (rows, opts) => {
      db.tables.user_cards.push({ id: 900, user_id: OWNER, front: "une meuf géniale", back: "written first", category: "V", dates: ["2026-12-01"], source: "cahier-upload" });
      return upsert(rows, opts);
    };
    return b;
  } };
  const raced = await addApproved({ db: racing, userId: OWNER, cards: [{ front: "une meuf géniale", back: "a great girl", category: "E" }], code: "Dtest55555", ask: noAnswer });
  const kept = db.tables.user_cards.filter((r) => r.user_id === OWNER && r.front === "une meuf géniale");
  ck("a card that appeared in the deck meanwhile is left exactly as it is, and the result says the owner has it",
     kept.length === 1 && kept[0].back === "written first" && kept[0].source === "cahier-upload" && raced.results[0].result === "have", JSON.stringify([kept, raced.results]));

  let refused = "";
  try { await addApproved({ db, userId: "", cards: proposed, code: "Dtest11111", ask: noAnswer }); } catch (e) { refused = String(e.message); }
  ck("with no account to add to, nothing is tried", /No account/.test(refused));
}

// ── The commands, on a folder of their own ──────────────────────────────

console.log("\n  the commands");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const script = path.resolve(HERE, "..", "..", "scripts", "instagram-saves.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ig-saves-"));
const pad = (n) => String(n).padStart(2, "0");
const localDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
{
  const kept = path.join(tmp, "kept");
  const run = (...args) => {
    try {
      return { code: 0, out: execFileSync(process.execPath, [script, ...args], { env: { ...process.env, INSTAGRAM_SAVES_DIR: kept }, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }) };
    } catch (e) { return { code: e.status, out: String(e.stdout || ""), err: String(e.stderr || "") }; }
  };
  const activity = path.join(tmp, "instagram-export", "your_instagram_activity");
  fs.mkdirSync(path.join(activity, "saved"), { recursive: true });
  fs.writeFileSync(path.join(activity, "saved", "saved_posts.json"), JSON.stringify(CLASSIC));
  fs.writeFileSync(path.join(activity, "saved", "saved_collections.json"), JSON.stringify(COLLECTIONS));
  fs.mkdirSync(path.join(activity, "messages", "inbox", "saved_by_a_friend"), { recursive: true });
  fs.writeFileSync(path.join(activity, "messages", "inbox", "saved_by_a_friend", "message_1.json"), JSON.stringify({ text: "https://www.instagram.com/reel/Dprivate999/" }));

  const read = run("ingest", path.join(tmp, "instagram-export"));
  const told = read.code === 0 ? JSON.parse(read.out) : {};
  ck("the export's folder is read: the Saved list and its collections, and nothing from the messages",
     told.saves === 3 && told.new === 3 && told.read.length === 2 && !/Dprivate999/.test(fs.readFileSync(path.join(kept, "state.json"), "utf8")), read.err || read.out);
  const twice = JSON.parse(run("ingest", path.join(activity, "saved", "saved_posts.json")).out);
  ck("reading the same file again finds nothing new", twice.saves === 3 && twice.read[0].new === 0);

  let zipped = true;
  try { execFileSync("zip", ["-q", "-r", path.join(tmp, "export.zip"), "instagram-export"], { cwd: tmp, stdio: "ignore" }); } catch { zipped = false; }
  if (zipped) {
    fs.rmSync(kept, { recursive: true, force: true });
    const fromZip = run("ingest", path.join(tmp, "export.zip"));
    const unpacked = execFileSync("find", [path.join(kept, "inbox"), "-type", "f"], { encoding: "utf8" });
    ck("from the export's zip only the Saved list's two files are unpacked, never a message",
       fromZip.code === 0 && JSON.parse(fromZip.out).saves === 3 && unpacked.trim().split("\n").length === 2 && !/message/.test(unpacked), fromZip.err || unpacked);
  }

  const next = JSON.parse(run("next").out);
  ck("the run is told what to read, likeliest French first", next.take.length === 3 && next.take[0].code === "Daaaaa11111" && next.room === 10);
  ck("a judgment is kept, and the video isn't offered again",
     run("mark", "Cbbbbb22222", "not-french", "--note", "a recipe").code === 0 && JSON.parse(run("next").out).take.length === 2 &&
     JSON.parse(run("status").out)["not-french"] === 1 && run("mark", "Cbbbbb22222", "no-text").code === 1);
  ck("a code that isn't a post's, an unknown post, an unknown command and an unknown option are refused",
     run("mark", "../../etc", "not-french").code === 1 && run("decline", "Dnobody1234").code === 1 && run("everything").code === 1 &&
     run("next", "--all").code === 1 && run("add", "Daaaaa11111", "--only=1").code === 1);
  ck("a video with no cards waiting can't be added or declined", run("add", "Daaaaa11111", "--dry-run").code === 1 && run("decline", "Daaaaa11111").code === 1);
  ck("a note for the owner is kept until an export is read, then cleared",
     run("note", "no-export:2026-12-27", "No Instagram export has arrived in Drive.").code === 0 && JSON.parse(run("proposals").out).notes[0].id === "no-export:2026-12-27" &&
     run("ingest", path.join(activity, "saved", "saved_posts.json")).code === 0 && JSON.parse(run("proposals").out).notes.length === 0);
  ck("nothing waits for the owner yet", JSON.parse(run("proposals").out).cards.length === 0);
}

console.log("\n  the limits, through the command");
{
  const kept = path.join(tmp, "limits");
  const log = path.join(tmp, "reader.log");
  const fake = path.join(tmp, "fake-reader.mjs");
  fs.writeFileSync(fake, `
    import fs from "node:fs"; import path from "node:path";
    export const missingTool = () => null;
    export async function readPost(code, { dir }) {
      fs.appendFileSync(process.env.FAKE_LOG, code + " " + Date.now() + "\\n");
      const status = JSON.parse(process.env.FAKE_ANSWERS || "{}")[code] || "ok";
      if (status !== "ok") return { status, why: "the test said so", sheets: [] };
      fs.mkdirSync(dir, { recursive: true });
      const sheet = path.join(dir, "sheet-1.jpg");
      fs.writeFileSync(sheet, "picture");
      return { status, http: 200, owner: "prof.de.francais", caption: "une leçon", sheets: [sheet] };
    }`);
  const env = (answers) => ({ ...process.env, INSTAGRAM_SAVES_DIR: kept, INSTAGRAM_SAVES_READER: fake, FAKE_LOG: log, FAKE_ANSWERS: JSON.stringify(answers || {}) });
  const frames = (code, answers) => new Promise((done) => {
    const c = spawn(process.execPath, [script, "frames", code], { env: env(answers), stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    c.stdout.on("data", (d) => { out += d; });
    c.on("close", (status) => done({ code: status, out }));
  });
  const today = localDay();
  const start = (saves, day = {}) => {
    fs.rmSync(kept, { recursive: true, force: true });
    fs.mkdirSync(kept, { recursive: true });
    fs.writeFileSync(log, "");
    const state = emptyState();
    mergeSaves(state, Object.keys(saves).map((code) => ({ code, kind: "reel", url: "u" })), ISO);
    for (const [code, status] of Object.entries(saves)) state.saves[code].status = status;
    state.days[today] = { opened: [], ...day };
    fs.writeFileSync(path.join(kept, "state.json"), JSON.stringify(state));
  };
  const now = () => withShape(JSON.parse(fs.readFileSync(path.join(kept, "state.json"), "utf8")));
  const calls = () => fs.readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((l) => ({ code: l.split(" ")[0], at: Number(l.split(" ")[1]) }));
  const rested = () => { const s = now(); s.lastOpenAt = 0; fs.writeFileSync(path.join(kept, "state.json"), JSON.stringify(s)); };

  start({ Dlimit00011: "new" }, { opened: Array.from({ length: 10 }, (_, i) => `Dopen${String(i).padStart(5, "0")}`) });
  const eleventh = await frames("Dlimit00011");
  ck("the eleventh video of the day is refused before anything is asked of Instagram", eleventh.code === 4 && calls().length === 0 && now().saves.Dlimit00011.status === "new", eleventh.out);

  start({ Dblok11111: "new", Dblok22222: "new" });
  const hit = await frames("Dblok11111", { Dblok11111: "blocked" });
  const after = await frames("Dblok22222");
  ck("after a block the command opens nothing more that day",
     hit.code === 3 && after.code === 3 && calls().length === 1 && now().days[today].blocked.code === "Dblok11111" && now().days[today].opened.length === 1, hit.out + after.out);

  start({ Dfail11111: "new", Dfail22222: "new", Dfail33333: "new" });
  const one = await frames("Dfail11111", { Dfail11111: "failed", Dfail22222: "failed" });
  rested();
  const two = await frames("Dfail22222", { Dfail11111: "failed", Dfail22222: "failed" });
  rested();
  const three = await frames("Dfail33333");
  ck("two videos in a row that fail to load end the day too", one.code === 0 && two.code === 3 && three.code === 3 && calls().length === 2, one.out + two.out + three.out);

  start({ Ddone11111: "proposed", Ddone22222: "declined", Ddone33333: "added" });
  const reopened = [await frames("Ddone11111"), await frames("Ddone22222"), await frames("Ddone33333")];
  ck("a video that was already dealt with is never opened again",
     reopened.every((r) => r.code === 1) && calls().length === 0 && now().saves.Ddone11111.status === "proposed" && now().days[today].opened.length === 0);

  start({ Dpair11111: "new", Dpair22222: "new" });
  const both = await Promise.all([frames("Dpair11111"), frames("Dpair22222")]);
  const made = calls();
  const state = now();
  ck("two commands started at once both count, and the second waits its 8 seconds",
     both.every((r) => r.code === 0) && made.length === 2 && Math.abs(made[1].at - made[0].at) >= PAUSE_MS - 200 && state.days[today].opened.length === 2 &&
     state.saves.Dpair11111.status === "read" && state.saves.Dpair22222.status === "read" && state.saves.Dpair11111.owner === "prof.de.francais",
     `${both.map((r) => r.code)} ${made.length === 2 ? made[1].at - made[0].at : made.length}`);
  ck("no lock is left behind", !fs.existsSync(path.join(kept, "lock")));
}
fs.rmSync(tmp, { recursive: true, force: true });

ck.done();
