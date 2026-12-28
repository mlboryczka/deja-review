// Looks a French word up in the dictionaries the app trusts, for the weekly
// reader of saved Instagram videos (scripts/instagram-saves.mjs, "lookup").
// Creators make mistakes, so no card is proposed from a video until a
// dictionary page says the same (the owner, 2026-10-14: which French is
// correct is looked up in reliable sources, never asked of them).
//
// One call reads the entries for every word of a video, so the run doesn't
// spend a step on each page. It prints the entry's own lines, and the address
// of the page they came from, which is what a proposed card must name.
//
// It asks each site for one ordinary page, says what it is, and takes "no"
// for an answer: a page that refuses is reported as refused, and another
// dictionary is used.

export const SITES = {
  larousse: { name: "Larousse", url: (head) => `https://www.larousse.fr/dictionnaires/francais/${encodeURIComponent(head)}` },
  robert: { name: "Le Robert", url: (head) => `https://dictionnaire.lerobert.com/definition/${slug(head)}` },
  cnrtl: { name: "CNRTL", url: (head) => `https://www.cnrtl.fr/definition/${encodeURIComponent(head)}` },
  wiktionnaire: { name: "Wiktionnaire", url: (head) => `https://fr.wiktionary.org/wiki/${encodeURIComponent(head.replace(/ /g, "_"))}` },
};
export const DEFAULT_SITES = ["larousse", "robert"];

const plainLetters = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const slug = (head) => plainLetters(head).replace(/['’]/g, "-").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", laquo: "«", raquo: "»", hellip: "…", oelig: "œ", eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", acirc: "â", ccedil: "ç", ocirc: "ô", ucirc: "û", ugrave: "ù", icirc: "î", iuml: "ï", euml: "ë" };

// A page's words, one block to a line, with nothing of its code or menus'
// markup left.
export function pageText(html) {
  return String(html ?? "")
    .replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|dd|dt|ul|ol|blockquote)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .split("\n").map((l) => l.replace(/[ \t\u00a0]+/g, " ").trim()).filter(Boolean);
}

// The lines of an entry that speak of `find` (accents and capitals aside),
// each with the line before it, which often carries the label ("Familier.").
// With nothing to find: the lines that mention the head word.
export function linesAbout(lines, find, { max = 8, width = 320 } = {}) {
  const want = plainLetters(find).replace(/['’]/g, "'");
  const out = [];
  lines.forEach((line, i) => {
    if (out.length >= max) return;
    if (!plainLetters(line).replace(/['’]/g, "'").includes(want)) return;
    const before = i > 0 && lines[i - 1].length < 80 ? `${lines[i - 1]} ` : "";
    const text = `${before}${line}`.slice(0, width);
    if (!out.includes(text)) out.push(text);
  });
  return out;
}

// The first lines of an entry's definitions, for a word looked up on its own:
// what follows the page's "Définition de" heading (Le Robert; its menu also
// has a line "Définitions") or its "Définitions" heading (Larousse), up to
// the next part of the page. Menus, one-word lines and the note about sound
// are left out.
const NEXT_PART = /^(VOUS CHERCHEZ|À DÉCOUVRIR|définition déf\.|Synonymes de|Phrases avec|Expressions avec)/i;
export function definitionLines(lines, { max = 6, width = 320 } = {}) {
  let start = lines.findIndex((l) => /^D[ée]finition de\b/i.test(l));
  if (start < 0) start = lines.findIndex((l) => /^D[ée]finitions?\b/i.test(l));
  const rest = lines.slice(start >= 0 ? start + 1 : 0);
  const end = rest.findIndex((l) => NEXT_PART.test(l));
  return (end >= 0 ? rest.slice(0, end) : rest)
    .filter((l) => l.split(" ").length >= 3 && !/navigateur ne prend pas en charge/i.test(l)).slice(0, max).map((l) => l.slice(0, width));
}

// One term is "head" or "head::words to find": the word whose entry is read,
// and the phrase looked for inside it ("pétard::en pétard").
export function termOf(arg) {
  const [head, find] = String(arg ?? "").split("::").map((s) => s.trim());
  return { head, find: find || head };
}

// Reads the entries. `get(url)` resolves to { status, url, text }; the real one
// is `fetchPage` below, and tests pass their own.
export async function lookUp(terms, { sites = DEFAULT_SITES, get = fetchPage } = {}) {
  const out = [];
  for (const arg of terms) {
    const { head, find } = termOf(arg);
    if (!head) continue;
    const pages = [];
    for (const key of sites) {
      const site = SITES[key];
      if (!site) continue;
      let got;
      try { got = await get(site.url(head)); } catch (e) { got = { status: 0, url: site.url(head), text: "", error: String(e?.message || e).slice(0, 120) }; }
      const text = got.status === 200 ? pageText(got.text) : [];
      const lines = find === head ? definitionLines(text) : linesAbout(text, find);
      pages.push({
        dictionary: site.name, page: got.url, status: got.status,
        says: lines,
        ...(got.status !== 200 ? { note: got.error || (got.status === 404 ? "no entry for this word" : "the site refused or failed; use another dictionary") } : !lines.length ? { note: `the entry doesn't mention "${find}"` } : null),
      });
    }
    out.push({ word: head, lookedFor: find, pages });
  }
  return out;
}

export async function fetchPage(url) {
  const r = await fetch(url, {
    redirect: "follow", signal: AbortSignal.timeout(20000),
    headers: { "user-agent": "Mozilla/5.0 (compatible; dictionary lookup for a personal flashcard deck)", "accept-language": "fr" },
  });
  return { status: r.status, url: r.url, text: r.status === 200 ? await r.text() : "" };
}
