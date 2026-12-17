import { feedbackRequest } from "./lib/feedbackApi";
import { useState, useEffect, useCallback, useMemo, useRef, useId, Fragment, Suspense } from "react";
import { createPortal } from "react-dom";
import { RAW } from "./data/cards"; // only used for the admin "seed demo deck" action
import { lessonIdOf } from "./lib/lessonSource.js";
import { catalogueFor } from "./data/lessons/byCourse";
import { SPANISH_EXACT, ENGLISH_EXACT } from "./data/lessons/es/exactWords.js";
import { withSameWords } from "./lib/spanishSameWords.js";
import { sharedEnglish, asOneCard, askedOnce } from "./lib/sharedEnglish.js";
import { accentCounts, OLD_ACCENTS } from "./lib/spanishAccents.js";
import { courseOf } from "./lib/course";
import { reconcileLessons, ADOPTED_SOURCE } from "./lib/lessonSync";
import { archivedSource, ARCHIVE_PREFIX } from "./lib/archive";
import { readPlace, writePlace, dropSets, packSet, unpackEntries } from "./lib/studyPlace";
import { CHOICE_KEY, choicesOf, mergedOver, startedLessons, lessonsInCards, onCards, setKeyOf, dealScopeOf } from "./lib/lessonChoice";
import { testsKeyOf, testsOf, masteredOf, withCardAnswer, PASSED_TARGET, partsOf, dailySwitches, withTestLeft, keptInDaily } from "./lib/lessonTest";
import { lessonOfExercises, lessonOfSheet as sheetLessonOf } from "./lib/lessonMastery";
import { lazyPage, downloadPages } from "./lib/lazyPage";
import MasteredBadge from "./MasteredBadge";
import LessonPanel, { LESSON_PANEL_WIDTH } from "./LessonPanel";
import { hasLessonNotes, readyLessonNotes } from "./lib/lessonPdfs";
import Tour from "./Tour";
import { tourSteps, TOUR_LESSON } from "./lib/tourSteps";
import { useProgress } from "./useProgress";
import { cleanFrenchPrompt, dropFinalPeriod, firstAnswer, numberedMeanings, spokenAnswer, shownPrompt } from "./lib/cardText";
import { drillAlternates, isConjugationDrill } from "./lib/cardInstruction";
import { PANEL_ANIM_MS, PANEL_EASING } from "./lib/motion";
import { classifyCard, CARD_TYPES, TYPE_LABEL, TYPE_COLOR } from "./lib/cardTypes";
import { useUserDeck } from "./useUserDeck";
import { useCahierSync } from "./useCahierSync";
import { supabase } from "./supabase";
import { CahierUpload } from "./CahierUpload";
import { BetaFeedback } from "./BetaFeedback";
import { FEEDBACK_REVIEW_VERSION } from "./lib/feedbackReviewVersion";
import ApiKeyModal from "./ApiKeyModal";
import FsrsSettingsModal from "./FsrsSettingsModal";
import { useFsrsSettings } from "./useFsrsSettings";
import { keyHeaders, hasKey } from "./lib/anthropicKey";
import { IN_IPHONE_APP, appHost } from "./lib/nativeApp";

const SIDEBAR_WIDTH = 256;
// The sidebar can be minimized to a rail of icons. Remembered per browser.
const SIDEBAR_MIN_WIDTH = 64;
const SIDEBAR_MIN_KEY = "sidebar:minimized";
// The phone layout: the iPhone app, and any window narrower than this, which
// no computer's window is in practice. One column, with the sidebar a drawer
// behind a menu button in a bar across the top.
const PHONE_MAX_WIDTH = 600;
const PHONE_BAR_HEIGHT = 52;
const SIDEBAR_TOGGLE_ICON = (minimized) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M9 4v16" />
    <path d={minimized ? "M14 10l2 2-2 2" : "M16 10l-2 2 2 2"} />
  </svg>
);
// Narrowest content column worth reflowing to, on every page.
//
// A side panel (the tutor, the lesson notes) makes room for itself: the page
// narrows and stays live beside it. Covering the page under a dim is only for
// a window with no room at all. The owner has asked for this more than once:
// for Podcasts (2026-10-18, the tutor dimmed over the passage being asked
// about in a 1,395px window) and for every page (2026-11-01, the tutor dimmed
// over Exercises: "REFLOW THE PAGE WHEN THE SIDE PANE IS OPEN!").
//
// So the floor is not what each page would like but the least anything still
// reads in. Passages, exercises and word rows wrap. The card is height-driven
// and 1.6:1 and turns portrait below a 680px column (404x375 at 484, 340x375
// at 420), which is better than the card under a dim. At 360 a window under
// about 1,080px (sidebar 256 + panel 460 + 360) still gets the panel over
// the page, or under about 890 with the sidebar folded to icons.
const MIN_REFLOW_CONTENT = 360;
import ChatPanel, { CHAT_PANEL_WIDTH } from "./ChatPanel";
import { T } from "./theme";
import {
  speakFrench,
  setSpeechLanguage,
  stopSpeaking,
  WavRecorder,
  assessPronunciation,
  TTS_AVAILABLE,
  STT_AVAILABLE,
  scoreColor,
} from "./audio";
import {
  logCorrection,
  CORRECTION_CATEGORIES,
  CORRECTION_ACTIONS,
} from "./lib/parseCorrections";
import { CAT_UI_TO_DB } from "./lib/cardCategories";
import { localISODate, reviewedToday, endOfLocalDay, browserTimeZone } from "./lib/studyDay";
import { progressByArea, progressChanges, aboutRemembered, areaDates, isSeen } from "./lib/progress";
import { statsOverTime, HISTORY_COLUMNS, endOfDayAgo, allSeenBy } from "./lib/progressHistory";
import { readHistoryCopy, writeHistoryCopy, keepAnswer, isOld } from "./lib/historyCopy";
import { RememberedChart, StudyCalendar, ProgressByLesson, Bands, splitText } from "./StatsSections";
import { buildSession, practiceSession, testSession, applyAnswer, placeRetry, withdrawRetry, countBuckets, countsAnswer, classNewPlaces, BLOCK_SIZE } from "./lib/sessionQueue";
import { RE_QUEUE_OFFSET, State, settingsInUse, withTarget } from "./lib/spacedRepetition";
import { sideOf, sideColumns, directionsOf, isTwoWay, itemKey, resetColumns } from "./lib/directions";
import { newReviewId, reviewRow, withoutExtras, missingColumn } from "./lib/reviewLog";
import { dealRow, missingTable } from "./lib/dealLog";
import { uploadResultText, yourClasses } from "./lib/uploadText";
// The Podcasts module (owner, 2026-10-09). Its pages, their hooks and all of
// the episode audio live in PodcastsPage; the shell here only owns which
// module is showing, which podcasts page, and the sidebar that marks it.
// A file of its own, as Exercises and Dialogues are, and downloaded only for
// the owner: Podcasts is theirs alone, and every student was downloading it
// (code review, 2026-12-03).
//
// All of these files are downloaded once the cards are on screen
// (downloadPages below, 2026-12-16), or when their page is opened if that
// comes first. Until then they waited for the page to be opened, which then
// showed nothing for 0.4 to 1 s, the first time after every release.
const PodcastsPage = lazyPage(() => import("./PodcastsPage"));
import { usePodcastFollows } from "./usePodcasts";
import { podcastBySlug, podcastLang } from "./lib/podcastCatalogue";
import { testAppModulesOpenTo, podcastsOpenTo, usesOwnersKeyOnTestApp } from "./lib/testApp";
// The Spanish Exercises module (owner, 2026-10-24): the written exercises of
// each Spanish lesson's sheet, answered and marked one item at a time. Its
// pages are ExercisesPage's; the shell owns which one is showing.
// In files of their own, so the 27 sheets, about 800 KB, don't hold up the
// cards. French has the same pages since 2026-11-25 (owner: "extend the
// spanish dialogue and exercises modules to french"), with its own sheets,
// loaded the same way: each course downloads only its own.
const ExercisesPageEs = lazyPage(() => import("./ExercisesPageEs"));
const ExercisesPageFr = lazyPage(() => import("./ExercisesPageFr"));
import { TITLES as ES_EXERCISE_TITLE_OF, TEXT_OF as ES_EXERCISE_TEXT_OF, EXERCISE_GROUPS as ES_EXERCISE_GROUPS } from "./data/exercises/es/titles.js";
import { TITLES as FR_EXERCISE_TITLE_OF, TEXT_OF as FR_EXERCISE_TEXT_OF, EXERCISE_GROUPS as FR_EXERCISE_GROUPS } from "./data/exercises/fr/titles.js";
// The Spanish Dialogues module (owner, 2026-11-07): each lesson's text, typed
// back into Spanish from the sheet's English. Its pages are DialoguesPage's,
// in files of their own, as with Exercises.
const DialoguesPageEs = lazyPage(() => import("./DialoguesPageEs"));
const DialoguesPageFr = lazyPage(() => import("./DialoguesPageFr"));
import { DIALOGUE_TITLE_OF as ES_DIALOGUE_TITLE_OF, DIALOGUE_GROUPS as ES_DIALOGUE_GROUPS } from "./data/exercises/es/dialogueTitles.js";
import { DIALOGUE_TITLE_OF as FR_DIALOGUE_TITLE_OF, DIALOGUE_GROUPS as FR_DIALOGUE_GROUPS } from "./data/exercises/fr/dialogueTitles.js";
// Each course's lessons for Exercises and Dialogues, by course.
const EXERCISE_SIDES = {
  es: { titleOf: ES_EXERCISE_TITLE_OF, textOf: ES_EXERCISE_TEXT_OF, groups: ES_EXERCISE_GROUPS, dTitleOf: ES_DIALOGUE_TITLE_OF, dGroups: ES_DIALOGUE_GROUPS, Exercises: ExercisesPageEs, Dialogues: DialoguesPageEs, placePrefix: "es" },
  fr: { titleOf: FR_EXERCISE_TITLE_OF, textOf: FR_EXERCISE_TEXT_OF, groups: FR_EXERCISE_GROUPS, dTitleOf: FR_DIALOGUE_TITLE_OF, dGroups: FR_DIALOGUE_GROUPS, Exercises: ExercisesPageFr, Dialogues: DialoguesPageFr, placePrefix: "fr" },
};
// A lesson's test (lib/lessonTest.js, owner 2026-11-25; French since
// 2026-12-01), in a file of its own too: it brings Exercises' and Dialogues'
// pages with it, and only its own course's sheets.
const LESSON_TEST_PAGES = {
  es: lazyPage(() => import("./LessonTestPageEs")),
  fr: lazyPage(() => import("./LessonTestPageFr")),
};
import { stageOf } from "./data/lessons/es/stages.js";
import { loadDecisions, cardAlternates } from "./lib/answerDecisions.js";

const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || "").toLowerCase();
// The owner's account. Client-side only, so it only ever HIDES things: every
// podcasts action is refused on the server for anyone else (api/podcasts.js).
const isAdminUser = (user) => !!(user?.email && user.email.toLowerCase() === ADMIN_EMAIL);
// Podcasts: the owner alone, on both apps (lib/testApp.js, owner
// 2026-11-25: "Podcasts mine only"). The server checks the same rule.
const podcastsUser = (user) => podcastsOpenTo({ isOwner: isAdminUser(user) });
// The Spanish module (2026-10-22), with Exercises and Dialogues: everyone
// signed in since 2026-11-25 (lib/testApp.js), who switch between French and
// Spanish with the flag in the top-right corner (LanguageFlag, below).
const modulesUser = (user) => testAppModulesOpenTo({
  isOwner: isAdminUser(user),
  signedIn: !!user?.id,
  host: appHost(),
});
export const hasLanguageChoice = (user) => modulesUser(user);

// ─── PODCASTS: WHERE THE OWNER WAS ───────────────────────────────────────
// The sidebar's switch has two buttons, Flashcards and Podcasts (owner,
// 2026-10-09). Since 2026-10-19 the owner sees it anywhere, and anyone signed
// in on the test app; Podcasts stays owner-only on the students' app, so it has no switch, no Podcasts
// pages and writes nothing new to this browser.
//
// The page a reload opens has always been Cards: `mode` is never saved, only
// the place inside the cards (lib/studyPlace.js). Podcasts is a module, not a
// page, and an episode half-answered is a place, so the owner's place there is
// kept per user, in this browser: whether Podcasts was showing, and which of
// its pages. A reload on Flashcards still opens Cards exactly as before.
//
// Read only for the owner, written only for the owner, dropped on sign-out
// (App.jsx). Every access is wrapped: storage throws in private windows and
// when it is full, and a lost place only costs a click.
// Per course since 2026-12-08, when the Spanish app got Podcasts: French keeps
// the key it always had ("podcasts-place:"), so the owner's place there is as
// he left it; Spanish has "es-podcasts-place:".
const podcastsPlaceKey = (course) => (course === "es" ? "es-podcasts-place:" : "podcasts-place:");
const PODCASTS_PLACE_VERSION = 1;
const POD_VIEWS = ["episodes", "mine", "podcast", "episode"];
const POD_TABS = ["questions", "transcript", "words"];
// Where Podcasts opens the first time: the Episodes list.
const POD_HOME = { view: "episodes", podcast: null, episodeId: null, from: "episodes", tab: "questions" };
// One empty list, not a new one per render, for the page's effects to compare.
const NO_FOLLOWS = [];

// A podcasts page as PodcastsPage expects it (build spec §11), from whatever
// was stored. Anything that doesn't add up (an episode page with no episode)
// goes back to Episodes rather than to a page that can't draw.
function cleanPodView(v, course = "fr") {
  if (!v || typeof v !== "object" || !POD_VIEWS.includes(v.view)) return POD_HOME;
  const podcast = typeof v.podcast === "string" && v.podcast ? v.podcast : null;
  const episodeId = typeof v.episodeId === "string" && v.episodeId ? v.episodeId : null;
  // A podcast the catalogue no longer has would be marked in the sidebar
  // while the page (PodcastsPage's own check) shows Episodes.
  // Nor a podcast of the other language.
  if (v.view === "podcast" && (!podcastBySlug(podcast) || podcastLang(podcast) !== course)) return POD_HOME;
  if (v.view === "episode" && !episodeId) return POD_HOME;
  return {
    view: v.view,
    podcast,
    episodeId,
    from: v.from === "podcast" ? "podcast" : "episodes",
    tab: POD_TABS.includes(v.tab) ? v.tab : "questions",
  };
}

function readPodcastsPlace(userId, course = "fr") {
  if (!userId) return null;
  try {
    const p = JSON.parse(localStorage.getItem(podcastsPlaceKey(course) + userId) || "null");
    if (!p || p.v !== PODCASTS_PLACE_VERSION) return null;
    return { open: p.open === true, view: cleanPodView(p.view, course) };
  } catch {
    return null;
  }
}

function writePodcastsPlace(userId, course, { open, view }) {
  if (!userId) return;
  try {
    localStorage.setItem(podcastsPlaceKey(course) + userId, JSON.stringify({ v: PODCASTS_PLACE_VERSION, open, view }));
  } catch { /* storage blocked: the place is a convenience, not a record */ }
}

// Called by App.jsx's sign-out, with the deck cache, the tutor thread and the
// study place: the next person on this browser must not open on the owner's
// episode.
export function clearPodcastsPlace(userId) {
  if (!userId) return;
  for (const c of ["es", "fr"]) {
    try { localStorage.removeItem(podcastsPlaceKey(c) + userId); } catch { /* storage blocked */ }
    try { localStorage.removeItem(`${c}-exercises-place:` + userId); } catch { /* storage blocked */ }
    try { localStorage.removeItem(`${c}-dialogues-place:` + userId); } catch { /* storage blocked */ }
    // The exercises started again (ExercisesPage's own key).
    try { localStorage.removeItem(`${c}-exercises-again:` + userId); } catch { /* storage blocked */ }
  }
  try { localStorage.removeItem(EXERCISES_FOLDED_KEY + userId); } catch { /* storage blocked */ }
}

// ─── EXERCISES: WHERE YOU WERE (Spanish, 2026-10-24) ─────────────────────
// The Spanish sidebar's switch has three buttons, Flashcards, Exercises and
// Dialogues, as French has Flashcards and Podcasts. Whether Exercises was showing, and which
// lesson, is kept per user in this browser like the place in Podcasts, so a
// reload opens where you were. Only for someone with Spanish.
// Per course: "es-exercises-place:" and "fr-exercises-place:" (French since
// 2026-11-25).
const exercisesPlaceKey = (course) => `${course}-exercises-place:`;
function readExercisesPlace(userId, course = "es") {
  if (!userId) return null;
  try {
    const p = JSON.parse(localStorage.getItem(exercisesPlaceKey(course) + userId) || "null");
    if (!p || typeof p !== "object") return null;
    return { open: p.open === true, lesson: EXERCISE_SIDES[course].titleOf[p.lesson] ? p.lesson : null };
  } catch {
    return null;
  }
}
function writeExercisesPlace(userId, { open, lesson }, course = "es") {
  if (!userId) return;
  try {
    localStorage.setItem(exercisesPlaceKey(course) + userId, JSON.stringify({ open, lesson }));
  } catch { /* storage blocked: the place is a convenience, not a record */ }
}
// The same for Dialogues, the switch's third part (2026-11-07).
const dialoguesPlaceKey = (course) => `${course}-dialogues-place:`;
function readDialoguesPlace(userId, course = "es") {
  if (!userId) return null;
  try {
    const p = JSON.parse(localStorage.getItem(dialoguesPlaceKey(course) + userId) || "null");
    if (!p || typeof p !== "object") return null;
    return { open: p.open === true, lesson: EXERCISE_SIDES[course].dTitleOf[p.lesson] ? p.lesson : null };
  } catch {
    return null;
  }
}
function writeDialoguesPlace(userId, { open, lesson }, course = "es") {
  if (!userId) return;
  try {
    localStorage.setItem(dialoguesPlaceKey(course) + userId, JSON.stringify({ open, lesson }));
  } catch { /* storage blocked: the place is a convenience, not a record */ }
}
// The lessons under All exercises, folded away by All exercises or the arrow
// beside it (owner, 2026-10-25: "need to be able to remove the subheadings
// (lessons)").
// Kept folded in this browser until opened again.
const EXERCISES_FOLDED_KEY = "es-exercises-folded:";
function readExercisesFolded(userId) {
  try { return !!userId && localStorage.getItem(EXERCISES_FOLDED_KEY + userId) === "1"; } catch { return false; }
}

// Two tutor contexts with the same content. The podcasts page and the
// exercises page hand one up whenever what is on screen changes; a fresh
// object with nothing new in it must not re-render the whole app (and,
// through new props, the page again).
const sameTutorContext = (a, b) => {
  if (a === b) return true;
  if (!a || !b) return false;
  try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; }
};

// Reads a card's text as it is (French cards have one answer to read).
const sameText = (text) => text;

// Feature flag: hides the pronunciation assessment UI (mic button + results
// panel). Flipping it to `true` would not bring pronunciation scoring back:
// the scoring backend (api/pronounce.js) was removed on 2026-09-08, and
// assessPronunciation in audio.js now always returns an error.
const PRONUNCIATION_ENABLED = false;

// Cards are labelled by the three types in lib/cardTypes (grammar / word /
// phrase), derived from the four storage categories plus the shape of the
// French side. Storage stays 4-way. This is labelling only — it is
// deliberately not a study filter (see the session effect for why).

// ─── STORAGE ─────────────────────────────────────────────────────────────
// (progress is now handled by the useProgress hook via Supabase)

// ─── ANSWER MATCHING (fuzzy, gender-aware) ───────────────────────────────
// Strip accents, lowercase, remove parentheticals and punctuation
function normalize(s) {
  return s.toLowerCase()
    // Most keyboards have no œ or æ key: "une soeur" is how "une sœur" gets
    // typed, and it was marked wrong (2 edits on a short word, limit 0).
    .replace(/œ/g, "oe").replace(/æ/g, "ae")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\([^)]*\)/g, "")
    // Curly quotes too: smart punctuation types ’, so "d’un air" and "d'un air" differ
    // by a character the reader can't see.
    // ¿ and ¡ open a Spanish question or exclamation (the Spanish module):
    // "Cómo estás?" typed without them is the same answer.
    // A leading elided l' ("l'eau", "l'IA") is the article l, so it may be
    // left off like le and la (code check 2026-11-07, no. 15). The apostrophe
    // is removed below, which made "l'eau" one word that never split.
    .replace(/^\s*l['’](?=\S)/, "l ")
    .replace(PUNCTUATION, "")
    .replace(/\s+/g, " ")
    .trim();
}
// The punctuation a typed answer ignores, kept in one place for normalize and
// keepAccents, which must split words the same way.
const PUNCTUATION = /[.,!?;:""''«»’‘“”…¿¡]/g;
// English particles are interchangeable / optional, but French articles carry gender
const EN_PARTICLES = new Set(["to", "the", "a", "an"]);
// Which leading words count as an article, by `articles` (see matchAnswer):
// both languages' for French (d' is no article: "abord" is not "d'abord"); in the Spanish module only the
// answer's own language, so a Spanish "le" (him, her) or "a" (to) is never
// set aside as a French or English article.
const ARTICLES = {
  fr: /^(to |the |a |an |le |la |les |un |une |des |du |de |l )/i,
  es: /^(el |la |los |las |un |una |unos |unas )/i,
  en: /^(to |the |a |an )/i,
};
// Separate leading article from content
// `graveA`: the text began with "à", which normalize() has made an "a": a
// French preposition, never the English article (code check 2026-11-07, no.
// 13), so "maison" is not "à la maison".
const startsWithGraveA = (raw) => /^\s*à(\s|$)/i.test(String(raw || ""));
function splitArticle(s, articles = "fr", graveA = false) {
  const re = ARTICLES[articles];
  const m = re && !(graveA && /^a /.test(s)) ? s.match(re) : null;
  if (m) {
    const article = m[0].trim().toLowerCase();
    return { article, rest: s.slice(m[0].length).trim() };
  }
  return { article: "", rest: s };
}
// Check if typed article is compatible with answer article
function articlesCompatible(tArt, aArt) {
  if (!tArt) return true; // user omitted article — lenient
  if (!aArt) return true; // answer has no article
  if (tArt === aArt) return true; // exact match
  // Both English → interchangeable (a/an/the/to)
  if (EN_PARTICLES.has(tArt) && EN_PARTICLES.has(aArt)) return true;
  // Any other pair is strict: French, and the Spanish module's el, los, las,
  // una, unos and unas, carry gender (un ≠ une, le ≠ la, "la mano" is not "el mano").
  return false;
}
// Damerau-Levenshtein edit distance (transpositions count as 1)
function editDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({length: a.length+1}, () => new Array(b.length+1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i-1] === b[j-1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i-1][j] + 1,
        dp[i][j-1] + 1,
        dp[i-1][j-1] + cost
      );
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i-2][j-2] + 1);
      }
    }
  }
  return dp[a.length][b.length];
}
// Remove every parenthetical, nested or unclosed: "je suis allé (I went
// (passé)" never closes its outer group, and an unclosed group runs to the end.
function stripParens(s) {
  let out = String(s || "");
  let prev;
  do { prev = out; out = out.replace(/\([^()]*\)/g, " "); } while (out !== prev);
  return out.replace(/\(.*$/, " ").replace(/\)/g, " ").replace(/\s+/g, " ").trim();
}
// Spanish answers are marked with the accents that change a verb's tense
// (owner, 2026-10-22: "accents must be checked"; 2026-10-26: "the accents
// shouldn't be a criteria for marking something incorrect, unless the word
// NEEDS the accent (for instance to determine the proper tense)"): "habló"
// is not "hablo", but "esta" is right for está, "tu" for tú and "ano" for
// año (src/lib/spanishAccents.js). The match itself is made with
// accents set aside, as before, so a typo elsewhere is still forgiven; then
// every typed word that is a word of the answer but for an accent that
// counts is a wrong answer. A word with a typo in it isn't judged for its
// accents: the tolerance has already judged it. French answers are marked as
// they always were, accents aside.
function keepAccents(s) {
  return String(s || "").toLowerCase().normalize("NFC")
    .replace(/\([^)]*\)/g, "")
    .replace(PUNCTUATION, "")
    .replace(/\s+/g, " ")
    .trim();
}
const withoutAccents = (w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const noTilde = (w) => w.replace(/ñ/g, "n");
function accentsRight(typed, answer) {
  const forms = new Map();
  for (const w of keepAccents(answer).split(" ")) {
    const k = withoutAccents(w);
    if (!forms.has(k)) forms.set(k, new Set());
    forms.get(k).add(w);
  }
  for (const w of keepAccents(typed).split(" ")) {
    const fs = forms.get(withoutAccents(w));
    if (!fs || fs.has(w)) continue;
    // A missing ñ is no mistake even on a word whose accent counts: "bano"
    // for baño (code check 2026-11-07, no. 19). Only the vowel's accent
    // decides: "enseño" for enseñó is still the wrong tense.
    if ([...fs].some((f) => noTilde(f) === noTilde(w))) continue;
    if (OLD_ACCENTS.has(w) && fs.has(OLD_ACCENTS.get(w))) continue;
    if (![...fs].some(accentCounts)) continue;
    return false;
  }
  return true;
}
// The words of the answer that must be typed exactly (owner, 2026-10-25),
// accents included where they change a verb's tense: those on `exactWords`,
// a Map from each to the spellings that count as typing it
// (src/data/lessons/es/exactWords.js: the Spanish lessons' irregular verb
// forms, numbers and months), and any word with a figure in it. "right" when
// each was typed, "accent" when one was typed but for an accent that counts,
// and "missing" when one wasn't typed at all: "poní" for puse, "setenta" for
// sesenta, "July" for June.
// Each typed word that is another spelling of an exact word the answer has
// becomes that word: "3" for three, "7th" for seventh (code check 2026-11-07,
// no. 18). Without it the figure counted only where the typo tolerance
// happened to cover the difference.
function foldFigures(typed, answer, exactWords) {
  const swap = new Map();
  for (const w of keepAccents(answer).split(" ")) {
    const ways = exactWords.get(w);
    if (ways) for (const x of ways) if (x !== w) swap.set(x, w);
  }
  if (!swap.size) return typed;
  return String(typed).split(/(\s+)/).map((part) => {
    const k = keepAccents(part);
    return swap.has(k) ? swap.get(k) : part;
  }).join("");
}
function exactWordsTyped(typed, answer, exactWords) {
  if (!exactWords) return "right";
  const want = keepAccents(answer).split(" ").filter((w) => exactWords.has(w) || /\d/.test(w));
  if (!want.length) return "right";
  const words = keepAccents(typed).split(" ");
  const asTyped = new Set(words);
  // A number typed without its hyphen ("forty five") is the same words
  // (code check 2026-11-07, no. 14); "forty four" still isn't forty-five.
  const spaced = ` ${words.join(" ").replace(/-/g, " ")} `;
  const bare = new Set(words.map(withoutAccents));
  let accent = false, slip = false;
  for (const w of want) {
    const ways = exactWords.get(w) || [w];
    if (ways.some((x) => asTyped.has(x) || (x.includes("-") && spaced.includes(` ${x.replace(/-/g, " ")} `)))) continue;
    if (!ways.some((x) => bare.has(withoutAccents(x)))) {
      if (words.some((t) => isSlipOf(t, w, exactWords))) { slip = true; continue; }
      return "missing";
    }
    if (accentCounts(w)) accent = true;
  }
  return accent ? "accent" : slip ? "slip" : "right";
}

// A misspelling of an exact word, not another form of it (owner,
// 2026-11-29: "ayer buqué" for "ayer busqué" is "literally a misspelling").
// It is close enough, like a slip anywhere else in the sentence, when it is
// one letter missing, extra, wrong or swapped with its neighbour, and:
//  - it is not a word of its own on the list: "setenta" for sesenta, "julio"
//    for junio, "pude" for puede stay wrong;
//  - the last two letters, which carry the person and the tense, are the
//    answer's: "pusa" for puse is not a slip;
//  - it is not the irregular part undone, the mistake the card is there to
//    catch: "quero" for quiero (ie), "pedió" for pidió and "dormió" for
//    durmió (stem vowel), "llegé" for llegué (the u after g), "leió" for
//    leyó, "empezé" for empecé, "conoco" for conozco, "salo" for salgo.
// Words of three letters or fewer are always exact ("soy", "fui", "he").
const UNDONE_SWAPS = new Set(["i>e", "e>i", "o>u", "u>o", "y>i", "i>y", "c>z", "z>c", "g>j", "j>g"]);
function isSlipOf(t, w, exactWords) {
  if (!t || w.length < 4 || exactWords.has(t)) return false;
  if (editDistance(t, w) !== 1) return false;
  if (t.slice(-2) !== w.slice(-2)) return false;
  if (t.length === w.length - 1) {
    // Every place a letter of w could have been dropped to give t.
    for (let i = 0; i < w.length; i++) {
      if (w.slice(0, i) + w.slice(i + 1) !== t) continue;
      const c = w[i], next = w[i + 1] || "", prev = w[i - 1] || "";
      if (c === "i" && /[eé]/.test(next)) return false;
      if (c === "u" && prev === "g" && /[eéií]/.test(next)) return false;
      if (c === "g" && /[oa]/.test(next)) return false;
      if (c === "z" && next === "c") return false;
      if (c === "y") return false;
    }
    return true;
  }
  if (t.length === w.length) {
    const at = [...w].findIndex((c, i) => c !== t[i]);
    const swapped = t[at] === w[at + 1] && t[at + 1] === w[at];
    if (!swapped && UNDONE_SWAPS.has(`${withoutAccents(w[at])}>${withoutAccents(t[at])}`)) return false;
    return true;
  }
  return true;
}

// The pronouns of a lesson whose cards are about pronouns (a lesson with
// `exactPronouns`, such as Les pronoms; owner, 2026-12-15) must be the
// answer's, all of them and in its order. The typo tolerance passed "Je les
// connais bien" for "Je la connais bien": 268 of 293 wrong-pronoun answers
// tried. A slip in any other word is still close enough.
const PRONOUNS = {
  fr: new Set("je tu il elle on nous vous ils elles me te se le la l les lui leur y en ca cela moi toi eux".split(" ")),
  en: new Set("i you he she it we they me him her us them".split(" ")),
};
// "J'en ai" and "je en ai" have the same pronouns; which of le and la an l'
// stands for is the card's own question, so l' is kept apart from both.
const ELIDED = { j: "je", m: "me", t: "te", s: "se" };
function pronounsOf(text, lang, answer = "") {
  const words = (x) => withoutAccents(keepPunctuated(x)).split(/[^a-z0-9']+/).filter(Boolean);
  // "jen parle" typed for "j'en parle": its apostrophe is forgiven, as ever.
  const whole = new Map(words(answer).filter((w) => w.includes("'")).map((w) => [w.replace(/'/g, ""), w]));
  return words(text)
    .flatMap((w) => (whole.get(w) ?? w).split("'"))
    .map((w) => (lang === "fr" ? ELIDED[w] ?? w : w))
    .filter((w) => PRONOUNS[lang].has(w));
}
const keepPunctuated = (x) => (stripParens(x) || "").toLowerCase().replace(/[\u2018\u2019\u02bc`]/g, "'");
const pronounsRight = (typed, answer, lang) =>
  pronounsOf(typed, lang, answer).join(" ") === pronounsOf(answer, lang).join(" ");

// Match typed answer against correct answer, handling alternatives and fuzz.
//
// `exact` turns the fuzz off: the typed answer must equal one of the
// alternatives once case, accents, punctuation and parentheses are set aside.
// It is for French-answered grammar drills, where the typo tolerance accepted
// exactly the mistakes being drilled — "je vend" for je vends, "il dois" for
// il doit, "que j'aie" for que j'aille, chères and chèrement for cher,
// évidamment for évidemment — and a "Close enough" counts as remembered.
//
// `meanings`: the answer is a list of English meanings, so every part
// between commas or semicolons is an answer on its own, however long. "ça
// sert à rien" = "that serves no purpose, that's useless" refused "that's
// useless" (the owner, 2026-10-09) because "that serves no purpose" is four
// words. Only when the side shown is a few words with no comma (see
// hasMeaningList): "Quand il pleut, je reste à la maison" = "When it rains, I
// stay at home" is one sentence, and "I stay at home" isn't the answer. The
// whole answer, all its meanings typed, is right as well.
//
// `articles` says which leading words are articles, which may be left off
// and must have the right gender: "fr", the French app's (French and English
// together); in the Spanish module "en" for an English answer, "es" for a
// Spanish word card, and "none" for a Spanish phrase, where a leading le, la
// or lo is a pronoun, so a wrong one isn't called a wrong article. (The
// tolerance below still lets a slightly shorter answer through, as on French
// phrase cards; the lessons test pronouns on exact cards.)
//
// `accents`: the answer is Spanish, and its accents that change a verb's
// tense are checked (see accentsRight). A match that is right but for such an
// accent ("hablo" for habló) is { match: false, wrongAccent: true }.
//
// `exactWords`: words the tolerance must not touch, on a Spanish card the
// irregular verb forms, numbers and months (see exactWordsTyped). A near miss
// is still a match, but only with each of them typed as the answer has it:
// "Ayer puse la computadora en la sla" is close enough, "Ayer poní la
// computadora en la sala" is wrong, and "Ayer pusé…" is right, its accent
// changing no tense.
//
// `pronouns`: "fr" or "en", the language typed, on a card of a lesson about
// pronouns. A near miss must have the answer's pronouns (see pronounsRight).
// Whether the English for a shown word or phrase may be a list of meanings,
// each right on its own. Only for a word or short phrase without a comma: a
// sentence's English is one answer, so "If I were you" alone isn't right for
// "Yo en tu lugar no le diría nada" = "If I were you, I wouldn't tell him
// anything" (code check 2026-11-07, no. 3), and "Quand il pleut, je reste à
// la maison" isn't answered by "I stay at home".
function hasMeaningList(shown) {
  const text = String(shown || "").trim();
  return !!text && text.split(/\s+/).length <= 4 && !/[,;→]/.test(text);
}

// "LA" (or "L.A.") typed for an answer that says Los Ángeles is Los Ángeles
// (feedback #59, the owner, 2026-10-30: "LA always means los angeles"). It
// is spelled as the answer spells it, so the Spanish accent is never what
// makes it wrong. Only in capitals: a lower-case "la" is the Spanish article.
function spellOutLA(typed, answers) {
  const name = answers.map((a) => String(a || "").match(/Los [ÁA]ngeles/i)?.[0]).find(Boolean);
  return name ? String(typed).replace(/(^|[^\p{L}])L\.? ?A\.?(?!\p{L})/gu, `$1${name}`) : typed;
}

function matchAnswer(typed, correct, extraAlts = [], { exact = false, meanings = false, articles = "fr", accents = false, exactWords = null, pronouns = null } = {}) {
  typed = spellOutLA(typed, [correct, ...extraAlts]);
  const t = normalize(typed);
  if (!t) return { match: false };

  // Build list of valid answers: the correct one plus any alternates, plus
  // slash-separated synonyms like "mémoriser / retenir" or "un vendeur / une vendeuse"
  const sources = [correct, ...extraAlts];
  const alternatives = [];
  for (const src of sources) {
    // Split on / , ; | to get individual acceptable answers — BUT only if
    // every resulting piece is short enough to be a word-level alternative
    // (gendered forms, short synonyms, glosses). Long phrases with commas
    // like "i wrote correctly except for trahison, which should be betrayal"
    // must not decompose into standalone clauses, or a user typing the rest
    // of the sentence right with one wrong word still matches a clause as a
    // substring. Slashes are always split (they're always synonym markers).
    //
    // Parentheticals go BEFORE the split. "seul (only; sole)" used to split on
    // the semicolon inside its own gloss into "seul (only" and "sole)", neither
    // of which normalize() could clean, so typing "seul" was marked wrong.
    const slashParts = (stripParens(src) || src).split(/\//).map(s => s.trim()).filter(Boolean);
    for (const sp of slashParts) {
      const subParts = sp.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
      const tooLong = !meanings && subParts.some(
        p => p.split(/\s+/).filter(Boolean).length >= 4 || p.length >= 20
      );
      if (tooLong) {
        alternatives.push(sp);
      } else {
        // The whole answer is right too, and tried first, so typing all of
        // it is an exact match, not a "Close enough" against one of its parts.
        if (subParts.length > 1) alternatives.push(sp);
        for (const ap of subParts) alternatives.push(ap);
      }
    }
  }

  if (exact) {
    // Only "/" separates answers here. The comma/semicolon split above is for
    // glosses, and in an exact answer a comma is part of it: "Oui, j'y vais"
    // split into "Oui" and "j'y vais" would accept "oui" and refuse the whole.
    const pool = sources.flatMap((src) => { const x = stripParens(src) || src; return [x, ...x.split("/")]; });
    const hits = pool.filter((alt) => normalize(alt) && normalize(alt) === t);
    if (!hits.length) return { match: false };
    if (!accents || hits.some((alt) => accentsRight(typed, alt))) return { match: true };
    return { match: false, wrongAccent: true };
  }

  // An answer right but for its accents, kept while the other answers are
  // tried: one of them may be right with them.
  let accentMiss = false;
  // Likewise an answer right but for its article's gender: "une enfant" is
  // the wrong article for "un enfant", but right once accepted as an
  // alternate, so every alternative is tried before saying so (code check
  // 2026-11-07, no. 1).
  let articleMiss = false;
  // A near match on one answer is kept while the rest are tried, so one
  // typed exactly wins: "muchas" is right, not close enough, for "mucho /
  // mucha / muchos / muchas" (feedback #65, the owner, 2026-11-18).
  let closeHit = null;

  for (const alt of alternatives) {
    const a = normalize(alt);
    if (!a) continue;
    // A figure typed for a number word ("3" for three) is that word.
    const typedHere = exactWords ? foldFigures(typed, alt, exactWords) : typed;
    const tt = normalize(typedHere);
    // Split article off both sides
    const typedSplit = splitArticle(tt, articles, startsWithGraveA(typed));
    const answerSplit = splitArticle(a, articles, startsWithGraveA(alt));
    // Enforce French gender on articles
    if (!articlesCompatible(typedSplit.article, answerSplit.article)) {
      // Record that the article was wrong specifically, so we can feedback
      // "wrong article" instead of just "wrong"
      if (normalize(typedSplit.rest) === normalize(answerSplit.rest)) articleMiss = true;
      continue;
    }
    const tRest = typedSplit.rest;
    const aRest = answerSplit.rest;
    // Exact match
    if (tRest === aRest) {
      if (accents && !accentsRight(typedHere, alt)) { accentMiss = true; continue; }
      return { match: true };
    }
    // Every match below forgives something, but never in one of exactWords:
    // one typed wrong fails this answer, one wrong only in its accents is
    // wrong for them.
    const exactAre = pronouns && !pronounsRight(typedHere, alt, pronouns) ? "missing"
      : exactWordsTyped(typedHere, alt, exactWords);
    // Substring match (user typed part of a longer answer)
    if ((aRest.includes(tRest) && tRest.length >= Math.max(4, aRest.length - 3)) ||
        (tRest.includes(aRest) && aRest.length >= 4)) {
      if (exactAre === "missing") continue;
      if (exactAre === "accent" || (accents && !accentsRight(typedHere, alt))) { accentMiss = true; continue; }
      { closeHit ??= { match: true, close: true }; continue; }
    }
    // Token-set overlap: only accepts word-order changes, not wrong/missing words.
    // Previous 0.8 threshold let "betrayal" pass for "trahison" in long phrases.
    const tTokens = new Set(tRest.split(/\s+/).filter(x => x.length >= 2));
    const aTokens = new Set(aRest.split(/\s+/).filter(x => x.length >= 2));
    if (tTokens.size >= 2 && aTokens.size >= 2) {
      let shared = 0;
      for (const tok of tTokens) if (aTokens.has(tok)) shared++;
      if (shared === tTokens.size && shared === aTokens.size) {
        if (exactAre === "missing") continue;
        if (exactAre === "accent" || (accents && !accentsRight(typedHere, alt))) { accentMiss = true; continue; }
        { closeHit ??= { match: true, close: true }; continue; }
      }
    }
    // Fuzzy: edit distance within threshold
    const dist = editDistance(tRest, aRest);
    const longest = Math.max(tRest.length, aRest.length);
    const threshold = longest <= 4 ? 0 : longest <= 8 ? 1 : longest <= 14 ? 2 : 3;
    if (dist <= threshold) {
      if (exactAre === "missing") continue;
      if (exactAre === "accent" || (accents && !accentsRight(typedHere, alt))) { accentMiss = true; continue; }
      if (dist === 0) return { match: true };
      closeHit ??= { match: true, close: true };
      continue;
    }
  }
  if (closeHit) return closeHit;
  if (articleMiss) return { match: false, wrongArticle: true };
  return accentMiss ? { match: false, wrongAccent: true } : { match: false };
}

// Flip or type, kept on this browser.
const STUDY_MODE_KEY = "study-mode";
// Auto-speak and the number of cards in a set, kept on this browser like the
// flip/type choice. A new set size applies to the set on screen at once (the
// deck-build effect).
const AUTO_SPEAK_KEY = "auto-speak";
const SET_SIZE_KEY = "set-size";
const SET_SIZES = [20, 30, 50, 100];

// An answer's place in the block, for telling a correction from a first
// answer. A retry is its own slot; otherwise it is the card asked that way
// round, because both ways of one card can be in the same block.
const slotKeyOf = (entry) => (entry._retry ? `retry:${entry._rid}` : `card:${itemKey(entry)}`);

// The two groups of cards from the student's own classes (areaOf in
// lib/progress.js). Both come from the same notebook; what separates them is
// only how long ago the class was. They were "Your recent classes" and "Your
// earlier notes", which read as two different kinds of thing.
const AREA_LABEL = Object.freeze({ recent: "Last two weeks of class", earlier: "Older classes" });

// "Your class of 24 September: 31 new cards" — said in classes, because that
// is what the student recognises, with the count second.
// What linking a cahier did, said in classes rather than in lessons parsed.
// A class that couldn't be read while linking: said with the result, once.
const classNote = ({ classError } = {}) => (classError ? `\n\nOne class couldn't be read this time: ${classError}` : "");

function uploadDoneText({ cardsInserted = 0, datesCovered = 0, busy = false }, caderno = false) {
  // The Spanish caderno (2026-11-02): said the same way, of the caderno.
  if (caderno) {
    const after = "\n\nFrom now on, each class Laura adds becomes cards on its own when you open Spanish.";
    if (busy && cardsInserted === 0) return `Your caderno is linked. It is being read right now, so its new classes will be added on the next check.${after}`;
    if (cardsInserted === 0) return `Your caderno is linked. Nothing new to add yet: every class in it is already in your deck.${after}`;
    return `Your caderno is linked.\n\n${cardsInserted} new ${cardsInserted === 1 ? "card" : "cards"} from ${datesCovered} ${datesCovered === 1 ? "class" : "classes"}. They join your deck as new cards, so they arrive once your reviews are done.${after}`;
  }
  // Only one reading of a student's notes runs at a time (2026-10-06).
  if (busy && cardsInserted === 0) {
    return "Your cahier is linked. Your notes are being read right now, by an upload or the daily check, so its new classes will be added on the next check.\n\nFrom now on, each class Laura adds becomes cards on its own.";
  }
  if (cardsInserted === 0) {
    return "Your cahier is linked. Nothing new to add yet — every class in it is already in your deck.\n\nFrom now on, each class Laura adds becomes cards on its own.";
  }
  return `Your cahier is linked.\n\n${cardsInserted} ${cardsInserted === 1 ? "card" : "cards"} from ${datesCovered} ${datesCovered === 1 ? "class" : "classes"} you hadn't studied yet. They join your deck as new cards, so they arrive once your reviews are done.\n\nFrom now on, each class Laura adds becomes cards on its own.`;
}

function cahierArrivalText({ dates = [], cards = 0 } = {}, caderno = false) {
  const when = dates.length === 0 ? (caderno ? "Your caderno" : "Your cahier") : yourClasses(dates);
  return `${when}: ${cards.toLocaleString()} new ${cards === 1 ? "card" : "cards"} added to your deck.`;
}


// A typed answer counts as recalled unless the user gave up ("revealed") or
// got it wrong. Shared by the Continue button and by tapping the card, which
// does the same thing.
function typedGotIt(typeResult) {
  // "wrongArticle" is NOT recall.
  //
  // It used to be, which meant the banner said "✗ Wrong article" and the
  // scheduler was then told you knew the card and pushed it further out. The
  // matcher is deliberately strict about French gender — `articlesCompatible`
  // refuses le/la and un/une outright — and grading it as a hit threw away the
  // one distinction it was being strict about, quietly teaching the wrong
  // gender. If you disagree on a given card, the "should have been accepted"
  // link is still right there.
  return typeResult === "correct" || typeResult === "close";
}

// `course` is which language's cards to show: "fr", the app as it always
// was, or "es", the Spanish module (test app, 2026-10-22; src/lib/course.js).
// App.jsx mounts the app afresh for each, so nothing of one course's set,
// deck or place carries over to the other. `onCourse("fr" | "es")` switches;
// it is only passed to someone who has both, and draws the flag that does it.
export default function FlashcardApp({ user, onSignOut: rawSignOut, course: courseId = "fr", onCourse: rawOnCourse }) {
  const course = courseOf(courseId);
  // The Spanish module: its own deck, lessons and voice. No document uploads
  // or tour, which are about French cards; its notebook is the caderno
  // (useCahierSync with "es", since 2026-11-02). Its tutor is the Spanish
  // one (owner, 2026-10-26), and card editing works on Spanish cards.
  const spanish = course.id === "es";
  // Places kept in a set for never-asked cards from the last two weeks of
  // classes, ahead of the due cards: Spanish only for now (the owner,
  // 2026-12-08: "yes build it for spanish first"). See sessionQueue's classNew.
  const classNewFor = (size) => (spanish ? classNewPlaces(size) : 0);
  // A Spanish card shows one answer of the list it accepts, a French card all
  // of them; both show each meaning on its own numbered line (lib/cardText.js).
  const oneAnswer = spanish ? firstAnswer : numberedMeanings;
  const sayAnswer = spanish ? spokenAnswer : sameText;
  // Which table each thing is in, and what this browser keeps it under.
  const tbl = course.table;
  const storeId = course.store(user?.id);
  // The course's lessons. The same object on every render, so it never
  // changes a hook's dependencies.
  const { LESSONS, LESSON_GROUPS, LESSON_STAGES, lessonById, lessonRank, cardInstructionFor, lessonBackFor, lessonAlsoRight, exactPronouns, exactFrench } = catalogueFor(course.id);
  // The browser voice reads this course's language.
  setSpeechLanguage(course.speech);
  const { progress, loaded: progressLoaded, updateCard, resetAll: resetAllProgress } = useProgress(user, { table: tbl("card_progress"), store: storeId });
  const { cards: userCards, archived: archivedCards, loaded: deckLoaded, missing: deckMissing, reload: reloadDeck, patch: patchDeckCard, patchAll: patchAllDeckCards, add: addDeckCard, drop: dropDeckCard, freshSeq: deckFreshSeq, fetchedAt: deckFetchedAt, loadFailed: deckLoadFailed } = useUserDeck(user, { table: tbl("user_cards"), store: storeId });
  // The linked cahier, read again when the app opens: a class taught after
  // the last visit is already cards by the time the student studies. In
  // Spanish, the caderno (2026-11-02), in tables of its own.
  const cahier = useCahierSync(user, spanish ? "es" : "fr");
  // Cards that arrived from it are only in the database until the deck is
  // read again. They then reach the student the way any new card does — the
  // scheduler deals them once due work runs out, most recent class first.
  const arrivedRef = useRef(null);
  useEffect(() => {
    if (!cahier.arrived || arrivedRef.current === cahier.arrived) return;
    arrivedRef.current = cahier.arrived;
    reloadDeck();
  }, [cahier.arrived, reloadDeck]);
  const loaded = progressLoaded && deckLoaded;
  const [deck, setDeck] = useState([]);
  // How the set is made up, counted from the set as it now is. It was counted
  // once, when the set was dealt, and never again, though each retry pushes a
  // card out of the set: with 6 retries, "15 new" might mean 9 (2026-09-27).
  const sessionCounts = useMemo(() => countBuckets(deck), [deck]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const skipFlipAnim = useRef(false); // temporarily disables the card flip transition
  // Tracks the currently-displayed entry (card and way round, itemKey) so the deck-build effect can
  // preserve the user's position when userCards re-references on a
  // background refetch (e.g. when the browser tab regains focus). Without
  // this, every refetch reshuffles and snaps the user back to card 0.
  const currentCardIdRef = useRef(null);
  // Signature of the filters/direction the current deck was built from.
  // The deck-build effect uses this to tell "filters changed, fresh
  // session" apart from "userCards re-referenced, just patch in place".
  const filterSigRef = useRef(null);
  // Which fetch of the deck the block was dealt from, and on which day. When
  // either has moved on, the block is dealt again — see the deck-build effect.
  const dealtSeqRef = useRef(null);
  const dealtDayRef = useRef(null);
  // And which lessons were switched off then (switchSig), and the set size.
  const dealtSwitchRef = useRef(null);
  const dealtSizeRef = useRef(null);
  // Bumped on coming back to the tab on a new day, to run that check.
  const [recheck, setRecheck] = useState(0);
  // Where the student was, kept in this browser (lib/studyPlace.js): the set
  // for each lesson and for the whole deck — today's only — and which of them
  // they were in. Read once. Which fetch a set was dealt from means nothing to
  // a new page, so that is dropped here.
  const placeRef = useRef(null);
  if (placeRef.current === null) {
    const stored = readPlace(storeId);
    const today = localISODate();
    const sets = {};
    for (const [k, v] of Object.entries(stored?.sets || {})) if (v?.day === today) sets[k] = { ...v, seq: null };
    placeRef.current = { current: stored?.current || null, sets };
  }
  // Which set the deck on screen is: the filters it was dealt for. State, not a
  // ref, so it changes in the same render as the deck, and a set is only ever
  // saved under its own key.
  const [deckSig, setDeckSig] = useState(null);
  // What the last deal or return of a set was made from — see the guard at the
  // top of the deck-build effect.
  const scheduledRef = useRef(null);
  // The cards of each lesson gone through again today (practiceSession), by
  // the set's key, so a lesson bigger than the set is gone through a set at a
  // time. This page's only: a reload starts the lesson again from the top.
  // "Go through the lesson again" asks for the top (practiceFreshRef), and the
  // card answered last never starts the next set (lastAnsweredRef).
  const practicedRef = useRef({ day: null, bySig: {} });
  const practicedIn = (sig) => {
    const today = localISODate();
    if (practicedRef.current.day !== today) practicedRef.current = { day: today, bySig: {} };
    const by = practicedRef.current.bySig;
    if (!by[sig]) by[sig] = new Set();
    return by[sig];
  };
  const practiceFreshRef = useRef(false);
  const lastAnsweredRef = useRef(null);
  // The owner's place in Podcasts, read once (see readPodcastsPlace). Never
  // read for anyone without Podcasts, so a student's app opens exactly as it
  // always has.
  const podPlaceRef = useRef(undefined);
  if (podPlaceRef.current === undefined) {
    podPlaceRef.current = podcastsUser(user) ? readPodcastsPlace(user?.id, course.id) : null;
  }
  // The same for Exercises, in Spanish.
  const exPlaceRef = useRef(undefined);
  if (exPlaceRef.current === undefined) {
    exPlaceRef.current = modulesUser(user) ? readExercisesPlace(user?.id, course.id) : null;
  }
  // And for Dialogues.
  const dgPlaceRef = useRef(undefined);
  if (dgPlaceRef.current === undefined) {
    dgPlaceRef.current = modulesUser(user) ? readDialoguesPlace(user?.id, course.id) : null;
  }
  // The page: study | lessons | stats | podcasts. "study" is Cards and also
  // the inside of a lesson (lessonFilter). "podcasts" is the whole Podcasts
  // module, whichever of its pages is showing (podView, below), so the module
  // is derived from the page rather than kept as state of its own: the tour
  // and enterLesson set the page, and that alone brings the sidebar back to
  // Flashcards. A separate module flag left behind on Podcasts would have the
  // tour pointing at a Lessons item that isn't drawn.
  // A reload opens the page you were on (owner, 2026-11-28: "when i reload
  // the app, make it reload on the same page i'm already on"; "it keeps
  // shifting to the vocab cards when i reload"). Kept for this tab only
  // (sessionStorage), so a reload comes back to it and a new visit opens as
  // it always has. Until then only Exercises, Dialogues and Podcasts were
  // remembered; Lessons, Stats and a lesson's test fell back to Cards.
  const pageKey = `page:${user?.id}:${course.id}`;
  const keptPageRef = useRef(undefined);
  if (keptPageRef.current === undefined) {
    try { keptPageRef.current = JSON.parse(sessionStorage.getItem(pageKey) || "null"); } catch { keptPageRef.current = null; }
  }
  const [mode, setMode] = useState(() => {
    const kept = keptPageRef.current?.mode;
    const pages = ["study", "lessons", "stats", "lessontest", "exercises", "dialogues", "podcasts"];
    if (pages.includes(kept) && (kept !== "podcasts" || podPlaceRef.current)) return kept;
    return podPlaceRef.current?.open ? "podcasts" : exPlaceRef.current?.open ? "exercises" : dgPlaceRef.current?.open ? "dialogues" : "study";
  });
  // `answered` counts every graded card in either mode, so the
  // end-of-session summary has something true to say when nothing was typed.
  // firstAnswered/firstGot count each card's FIRST answer of the day, in
  // either mode — what the checkpoint reports as "right first time". A retry
  // or a card revisited with Previous card is not a first answer.
  const [stats, setStats] = useState({ answered:0, firstAnswered:0, firstGot:0 });
  // Bumped by Continue to deal the next block from the deck already in memory.
  const [blockSeq, setBlockSeq] = useState(0);
  // Progress when the current block was dealt, so the checkpoint can say what
  // the block changed.
  const blockStartRef = useRef(null);
  // Each card answered in this block, per way round: the shown direction's
  // FSRS state before the answer that was recorded (null if nothing was
  // recorded), the grade given, and the id of its answer record. Lets Previous
  // card correct a grade rather than be ignored. Cleared per block.
  const blockAnswersRef = useRef(new Map());
  // The queue has been worked to the end. Not derivable from `idx` alone:
  // idx sits on the last card both before and after that card is answered.
  const [sessionDone, setSessionDone] = useState(false);
  // Study one type at a time. Off ("all") by default: mixing types is
  // interleaved practice and tests better than drilling one kind in a block.
  // But when you know your conjugations are the weak spot, being able to sit
  // on them for a session is worth more than the interleaving penalty.
  // Spanish has no Grammar button: its flashcards are words and phrases only
  // (owner, 2026-10-25), so Grammar could only ever show "all caught up"
  // (owner, 2026-11-29: "get rid of the grammar section"). A Spanish set kept
  // under Grammar from before comes back as All.
  const typeChoices = course.id === "es" ? CARD_TYPES.filter((t) => t !== "grammar") : CARD_TYPES;
  const [typeFilter, setTypeFilter] = useState(() => {
    const t = placeRef.current.current?.typeFilter;
    return t === "all" || typeChoices.includes(t) ? t : "all";
  });
  // Study one lesson's cards instead of the whole deck. "all" is everything.
  // Like typeFilter this narrows the candidate pool the session is built
  // from, so the lesson still schedules through FSRS normally.
  // Both, and the direction, start where the student left them on this browser.
  const [lessonFilter, setLessonFilter] = useState(() => {
    const l = placeRef.current.current?.lessonFilter;
    return l === "all" || LESSONS.some((x) => x.id === l) ? l : "all";
  });
  // Cards: everything, or only the student's own cards, "My cahier"
  // (lib/lessonChoice.js). Kept with the other two. Inside a lesson it has no
  // effect, and its control is hidden.
  const [scope, setScope] = useState(() => (placeRef.current.current?.scope === "cahier" ? "cahier" : "all"));
  const [dir, setDir] = useState(() => {
    const d = placeRef.current.current?.dir;
    return ["fr", "en", "mix"].includes(d) ? d : "mix"; // fr | en | mix
  });
  // The direction setting as blocks are dealt, read through a ref so that
  // changing it does not deal a new block (see the effect on `dir`).
  const dirRef = useRef(dir);
  // Typing is the default: it is checked, so FSRS gets real evidence, and
  // producing the answer is what makes it stick. The student's last choice is
  // remembered on this browser.
  const [typeMode, setTypeMode] = useState(() => {
    try { return localStorage.getItem(STUDY_MODE_KEY) !== "flip"; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem(STUDY_MODE_KEY, typeMode ? "type" : "flip"); } catch { /* storage blocked */ }
  }, [typeMode]);
  // How many cards a set has. Changing it changes the set on screen: the
  // cards not yet reached are dealt again to the new length, while the card on
  // screen, every answer and the retries lined up stay where they are. It used
  // to wait for the next set, and the counter went on saying "of 50" after 20
  // was chosen (2026-10-06).
  const [setSize, setSetSize] = useState(() => {
    try {
      const n = Number(localStorage.getItem(SET_SIZE_KEY));
      return SET_SIZES.includes(n) ? n : BLOCK_SIZE;
    } catch { return BLOCK_SIZE; }
  });
  const setSizeRef = useRef(setSize);
  setSizeRef.current = setSize;
  useEffect(() => {
    try { localStorage.setItem(SET_SIZE_KEY, String(setSize)); } catch { /* storage blocked */ }
  }, [setSize]);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [typeResult, setTypeResult] = useState(null); // null | 'correct' | 'close' | 'wrong' | 'wrongArticle' | 'wrongAccent' | 'revealed'
  const studyInputRef = useRef(null);

  // Upload & onboarding state
  const [showUpload, setShowUpload] = useState(false);
  const [uploadInitialTab, setUploadInitialTab] = useState("paste");
  // Tutor chat slide-over — global, so it opens from any view.
  const [showChat, setShowChat] = useState(false);
  // Feedback panel. Its open state lives here rather than inside BetaFeedback
  // so it and the tutor can be kept mutually exclusive. It opens inside the
  // sidebar, into `feedbackDock`, so the page never has to make room for it.
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedbackDock, setFeedbackDock] = useState(null);
  // Minimized sidebar: icons only, no labels, no lesson sub-items. The feedback
  // panel opens INSIDE the sidebar and needs its full width to write in, so
  // opening it widens the sidebar, and closing it puts the sidebar back the
  // way it was.
  const [sidebarMinPref, setSidebarMin] = useState(() => {
    try { return localStorage.getItem(SIDEBAR_MIN_KEY) === "1"; } catch { return false; }
  });
  const widenedForFeedback = useRef(false);
  const setSidebarMinimized = useCallback((v) => {
    widenedForFeedback.current = false;
    setSidebarMin(v);
    try { localStorage.setItem(SIDEBAR_MIN_KEY, v ? "1" : "0"); } catch { /* storage blocked: still toggles */ }
  }, []);
  // Bumped by the flag on the card, so the panel opens with that card attached.
  const [feedbackAttachReq, setFeedbackAttachReq] = useState(0);

  // Only one panel at a time: two overlapping surfaces fighting for the same
  // screen is worse than either alone. Opening the tutor just puts the
  // feedback sheet away — the sheet keeps its draft when it closes, so there
  // is nothing to ask about. (This used to route through a close request on
  // the sheet, so an unsent draft could prompt "discard?" and cancel the
  // tutor opening.)
  // The tutor always knows the card on screen, live, with where the student is
  // with it — see `tutorCard` below. Opening it FROM a card ("Ask the tutor"
  // after a miss) additionally bumps this, so a conversation about some other
  // card is put away for a fresh one.
  //
  // This used to be a snapshot of the card carrying `last_answer_correct:
  // false`, because the miss isn't on the row until the answer is committed.
  // The live typed result says the same thing, and says what was typed.
  const [tutorThread, setTutorThread] = useState(null);
  const openChat = useCallback((aboutCard = null) => {
    setShowFeedback(false);
    setShowLessonPanel(false);
    if (aboutCard) setTutorThread((t) => ({ id: (t?.id || 0) + 1, rowId: aboutCard.row_id ?? null }));
    setShowChat(true);
  }, []);
  const toggleChat = useCallback(() => {
    if (showChat) { setShowChat(false); return; }
    setShowFeedback(false);
    setShowLessonPanel(false);
    setShowChat(true);
  }, [showChat]);
  const openFeedback = useCallback(() => {
    setShowChat(false);
    setShowLessonPanel(false);
    // Widen for the panel without touching the saved preference.
    setSidebarMin((min) => { if (min) widenedForFeedback.current = true; return false; });
    setShowFeedback(true);
  }, []);
  useEffect(() => {
    if (!showFeedback && widenedForFeedback.current) {
      widenedForFeedback.current = false;
      setSidebarMin(true);
    }
  }, [showFeedback]);
  const reportCard = useCallback(() => { openFeedback(); setFeedbackAttachReq((n) => n + 1); }, [openFeedback]);
  // Three panels share the right-hand slot; opening one puts the others away.
  const toggleLessonPanel = useCallback(() => {
    setShowLessonPanel((v) => {
      if (!v) { setShowChat(false); setShowFeedback(false); }
      return !v;
    });
  }, []);
  const [showLessonPanel, setShowLessonPanel] = useState(false);
  // The settings menu behind the gear: direction, typing, auto-speak, lessons,
  // set size. Closes on a click outside it or Escape.
  const [showSettings, setShowSettings] = useState(false);
  const settingsRef = useRef(null);
  useCloseOnOutside(showSettings, settingsRef, () => setShowSettings(false));

  // Leaving a lesson closes its notes.
  //
  // These are two pieces of state and only the first was ever cleared, by both
  // the chip's × and the Cards nav item. The panel then vanished — it renders
  // nothing without a lesson — while the page went on reserving the 460px it
  // had made for it: a dead strip down the right side with nothing in it, and
  // no way back, because the "Lesson notes" toggle only exists while a lesson
  // is selected. One function so a third caller can't reintroduce it.
  const leaveLesson = useCallback(() => {
    setLessonFilter("all");
    setShowLessonPanel(false);
  }, []);

  // Entering one. The type chips are hidden inside a lesson, so a filter left
  // over from the wider deck would go on narrowing the session with nothing on
  // screen to say so and no way to clear it. One function, so a third caller
  // can't reintroduce that.
  const enterLesson = useCallback((id) => {
    setTypeFilter("all");
    setLessonFilter(id);
    setMode("study");
  }, []);
  // A lesson's test page (lib/lessonTest.js), for this lesson.
  const [testLesson, setTestLesson] = useState(() => keptPageRef.current?.testLesson ?? null);
  useEffect(() => {
    try { sessionStorage.setItem(pageKey, JSON.stringify({ mode, testLesson })); } catch { /* private window: a reload opens Cards */ }
  }, [pageKey, mode, testLesson]);
  // Opening a lesson's test from the Lessons page always shows a new one:
  // a test still under way was left (a closed tab, another course), so it
  // ends here, before the page draws it (owner, 2026-12-09: "stop with the
  // carry on test thing, if we leave the test is done and we have to restart
  // it"; lib/lessonTest.js withTestLeft). A reload of the test page doesn't
  // come through here, so it stays where you were.
  const saveTestsRef = useRef(null);
  const openLessonTest = useCallback((id) => {
    saveTestsRef.current?.((all) => (all[id]?.test ? { ...all, [id]: withTestLeft(all[id]) } : all));
    setTestLesson(id);
    setMode("lessontest");
  }, []);

  // Leaving the lesson page closes its notes, wherever you go: Stats, the
  // Lessons page, the whole deck or another lesson. Lessons and Stats only
  // change the page, so the notes stayed open over Stats. Keyed on the page
  // itself rather than on each way off it, so a new way off can't bring it back.
  useEffect(() => { setShowLessonPanel(false); }, [mode, lessonFilter]);

  // "Connect your Claude account". Everything that calls Claude bills the
  // caller's own Anthropic key now, so there has to be somewhere to put one.
  const [showKeyModal, setShowKeyModal] = useState(false);
  // "How much to remember", and the student's own FSRS settings behind it:
  // applied to the scheduler, checked once a day (useFsrsSettings).
  const [showFsrsSettings, setShowFsrsSettings] = useState(false);
  // Each deck has settings of its own, fitted from its own answers and
  // checked once a day (Spanish since 2026-12-01, migration_041; before that
  // is run, the Spanish deck uses the French settings and has no daily check).
  // The cards a set is dealt from (candidatesFrom, below), so a lesson switched
  // off doesn't count as cards left undone.
  const dealtFromRef = useRef(null);
  const fsrs = useFsrsSettings(user, { cards: userCards, freshSeq: deckFreshSeq, dir, dealtFromRef, onEstimatesChanged: reloadDeck, course: spanish ? "es" : "fr" });
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileRef = useRef(null);

  // Close the profile menu on an outside click or Escape (see useCloseOnOutside).
  useCloseOnOutside(showProfileMenu, profileRef, () => setShowProfileMenu(false));

  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState("");

  // Inline card edit state
  const [editingCard, setEditingCard] = useState(null); // null | card object

  // The window's width, because whether a panel can sit beside the card is a
  // question about how much room is left, and whether this is a phone.
  const [winWidth, setWinWidth] = useState(
    typeof window !== "undefined" ? window.innerWidth : 1400
  );
  // Coalesced to one update per frame. A drag fires resize dozens of times a
  // second and each one re-rendered this entire component; rAF collapses a
  // burst into the single measurement that matters, which is the last one.
  useEffect(() => {
    let frame = null;
    const onResize = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        setWinWidth(window.innerWidth);
      });
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);
  // A phone, the iPhone app above all (owner, 2026-10-27: "i want it to be a
  // proper application, so will need to go through the app store"). The
  // sidebar is a drawer there, always at full width: the rail is a choice
  // for a computer, kept for when the window is wide again.
  const phone = IN_IPHONE_APP || winWidth < PHONE_MAX_WIDTH;
  const sidebarMin = sidebarMinPref && !phone;
  const [drawerOpen, setDrawerOpen] = useState(false);
  // For styles.css, and for the panels and modals, which render outside the
  // app's own box.
  useEffect(() => {
    document.documentElement.classList.toggle("phone", phone);
  }, [phone]);
  // Review dates for streak tracking, loaded from Supabase.
  // Set of ISO date strings (e.g. "2026-04-16") on which the user reviewed
  // at least one card. Populated on mount and appended to in answer().
  const [reviewDates, setReviewDates] = useState(() => new Set());

  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      const { data, error } = await supabase
        .from(tbl("user_review_dates"))
        .select("review_date")
        .eq("user_id", user.id)
        .order("review_date", { ascending: false })
        .limit(400);
      if (error) { console.error("Load review dates failed:", error); return; }
      setReviewDates(new Set((data || []).map(r => r.review_date)));
    })();
  }, [user?.id]);

  // Feedback & alternates state
  const [alternates, setAlternates] = useState({}); // { "cardId:direction": ["alt1", "alt2"] }
  // The owner's decided answers, which count for every student
  // (src/lib/answerDecisions.js, migration_039): { cards, items }.
  const [decided, setDecided] = useState({ cards: {}, items: {} });
  const [feedbackState, setFeedbackState] = useState(null); // null | 'submitting' | 'submitted' | 'error'
  const [feedbackErrMsg, setFeedbackErrMsg] = useState("");
  const [feedbackVerdict, setFeedbackVerdict] = useState(null); // {verdict, reasoning}
  // "Why?" under a missed answer: Claude's reason, shown under the answer
  // (owner, 2026-12-07: "clicking why shouldn't open the tutor, it should
  // provide the reason below"). null, { step: "asking" }, { step: "shown",
  // reason } or { step: "error", message }. whyRef holds the ask in progress
  // for the card on screen; moving on drops it, as disputeRef does.
  const [cardWhy, setCardWhy] = useState(null);
  const whyRef = useRef(null);
  // The "My answer should be accepted" check in progress for the card on
  // screen, as a ticket its result must still hold when it arrives. Moving on
  // — Continue, Enter, Previous card — drops the ticket: the answer was saved
  // as the first mark gave it, wrong, and stays so (the owner's rule,
  // 2026-09-27). The result used to land on whichever card was on screen when
  // it came back, and accepted a wrong answer there.
  const disputeRef = useRef(null);
  const isAdmin = isAdminUser(user);
  // Whose Claude account pays: the owner anywhere, and Laura on the test app
  // (api/_lib/anthropicKey.js decides the same on the server).
  const serverPays = isAdmin || usesOwnersKeyOnTestApp({ userId: user?.id, host: typeof window !== "undefined" ? window.location.host : "" });
  // "Status" in the profile menu (admin only): whether the cards are being
  // shown the way FSRS and the app's rules say. See lib/statusChecks.js.

  // ── PODCASTS (owner anywhere, test-app users too, 2026-10-19) ──────────────────────────────────
  // Everything the shell keeps for the Podcasts module sits here, above the
  // early returns (Loading, the onboarding screen): a hook below them would
  // change the number of hooks once the deck loads, and React throws.
  //
  // Who has it: the owner alone, on both apps (owner, 2026-11-25: "Podcasts
  // mine only"; lib/testApp.js).
  //
  // Everyone signed in has the Spanish module (since 2026-11-25), switched to
  // with the flag in the top-right corner. Podcasts is in both languages
  // since 2026-12-08 (owner: "add the podcast module to the spanish app"):
  // each lists its own language's podcasts (src/lib/podcastCatalogue.js) and
  // keeps its own place.
  const hasModules = modulesUser(user);
  const hasPodcasts = podcastsUser(user);
  // Whether Podcasts is showing. Owner only: `mode` can only become
  // "podcasts" through goPodcasts or the owner's saved place, both of which
  // check, and this checks again so nothing a student could reach depends on
  // that holding.
  const podcastsOn = hasPodcasts && mode === "podcasts";
  useEffect(() => { if (mode === "podcasts" && !hasPodcasts) setMode("study"); }, [mode, hasPodcasts]);
  // Which Podcasts page: Episodes, My podcasts, one podcast, or one episode
  // and its tab (shape: build spec §11). Kept here, not in the page, because
  // the sidebar marks Episodes, My podcasts or the podcast you're in from it,
  // and because the page unmounts whenever Flashcards is showing; coming back
  // to Podcasts opens the page you left.
  const [podView, setPodView] = useState(() => podPlaceRef.current?.view || POD_HOME);
  // The Flashcards page to go back to: switching back opens Lessons or Stats
  // if that is where you were, not Cards every time. Nothing else is touched
  // on the way out or back: the set, the card on screen, a typed answer and
  // the retries lined up all stay as they were, because the deck-build effect
  // and the place-saving effect don't depend on the page (never add `mode` to
  // either; owner rule: updates never reset progress).
  const lastCardsModeRef = useRef("study");
  useEffect(() => { if (mode !== "podcasts" && mode !== "exercises" && mode !== "dialogues") lastCardsModeRef.current = mode; }, [mode]);
  // The switch's buttons. Stable, so the tour can call goFlashcards.
  const goPodcasts = useCallback(() => {
    if (hasPodcasts) setMode("podcasts");
  }, [hasPodcasts]);
  // Flashcards opens Cards, as Exercises opens Exercises: Lessons and Stats
  // are in every tab now, so coming back to them is not this button's job.
  const goFlashcards = useCallback(() => {
    setMode("study");
  }, []);
  // ── EXERCISES (Spanish, 2026-10-24) ──
  // The Exercises and Dialogues buttons of the Spanish switch, for the same people as Spanish.
  // Leaving for Flashcards and coming back touches nothing in the cards, as
  // with Podcasts above.
  const hasExercises = hasModules;
  // This course's lessons, and its pages.
  const xs = EXERCISE_SIDES[course.id] || EXERCISE_SIDES.fr;
  const exercisesOn = hasExercises && mode === "exercises";
  useEffect(() => { if (mode === "exercises" && !hasExercises) setMode("study"); }, [mode, hasExercises]);
  const [exView, setExView] = useState(() => ({ lesson: exPlaceRef.current?.lesson || null }));
  // A lesson's exercises open its notes, the panel Flashcards opens beside the
  // cards (owner, 2026-11-01: "lesson notes need to be available on exercises
  // as well as vocab"). Lesson 8's time-and-date sheet opens Lesson 8's, as
  // it shows Lesson 8's text. Another lesson, or the list, closes them, as
  // another lesson does on Flashcards.
  // A French lesson in parts keeps its notes under the lesson, not the sheet:
  // "lecon6-1" opens Leçon 6's (2026-12-03: Leçon 6's and Leçon 11's sheets
  // had no Lesson notes button).
  const notesLessonOf = (id) =>
    LESSONS.find((l) => l.id === id) || LESSONS.find((l) => l.id === sheetLessonOf(course.id)(id)) || null;
  const exNotesLesson = exView.lesson ? notesLessonOf(xs.textOf[exView.lesson] || exView.lesson) : null;
  useEffect(() => { setShowLessonPanel(false); }, [exView.lesson]);
  // ── DIALOGUES (Spanish, 2026-11-07) ──
  // The switch's third part, for the same people as Exercises, with its own
  // place and the same panel of lesson notes.
  const dialoguesOn = hasExercises && mode === "dialogues";
  useEffect(() => { if (mode === "dialogues" && !hasExercises) setMode("study"); }, [mode, hasExercises]);
  const [dgView, setDgView] = useState(() => ({ lesson: dgPlaceRef.current?.lesson || null }));
  const dgNotesLesson = dgView.lesson ? notesLessonOf(dgView.lesson) : null;
  useEffect(() => { setShowLessonPanel(false); }, [dgView.lesson]);
  // The lesson whose notes the panel shows: the one open on this page.
  const notesLesson = exercisesOn ? exNotesLesson : dialoguesOn ? dgNotesLesson : LESSONS.find((l) => l.id === lessonFilter) || null;
  // Its PDF is downloaded as the lesson opens, so pressing Lesson notes shows
  // it at once (2026-12-16). After the cards, which come first.
  useEffect(() => { if (loaded) readyLessonNotes(notesLesson); }, [loaded, notesLesson]);
  // And this course's other pages, once the cards are here.
  useEffect(() => {
    if (!loaded) return;
    return downloadPages([
      ...(hasExercises ? [xs.Exercises, xs.Dialogues] : []),
      LESSON_TEST_PAGES[course.id] || LESSON_TEST_PAGES.fr,
      ...(hasPodcasts ? [PodcastsPage] : []),
    ]);
  }, [loaded, hasExercises, hasPodcasts, xs, course.id]);
  // Going anywhere from the drawer puts it away: a page, a lesson, the tutor,
  // anything from the account menu. Folding Lessons goes nowhere, so the
  // drawer stays.
  useEffect(() => { setDrawerOpen(false); }, [
    mode, lessonFilter, podView, exView, dgView, showChat, showUpload, showKeyModal,
    showFsrsSettings, showFeedbackModal, showUsersModal, courseId,
  ]);
  // Feedback opens inside the sidebar, so on a phone it opens the drawer
  // (the flag on a card does this too). After the effect above, so that
  // opening it from the tutor, which closes the tutor, still opens the drawer.
  useEffect(() => { if (phone && showFeedback) setDrawerOpen(true); }, [phone, showFeedback]);
  const goExercises = useCallback(() => {
    if (hasExercises) setMode("exercises");
  }, [hasExercises]);
  useEffect(() => {
    if (!hasExercises || !user?.id) return;
    writeExercisesPlace(user.id, { open: exercisesOn, lesson: exView.lesson }, course.id);
  }, [hasExercises, user?.id, exercisesOn, exView.lesson, course.id]);
  const goDialogues = useCallback(() => {
    if (hasExercises) setMode("dialogues");
  }, [hasExercises]);
  useEffect(() => {
    if (!hasExercises || !user?.id) return;
    writeDialoguesPlace(user.id, { open: dialoguesOn, lesson: dgView.lesson }, course.id);
  }, [hasExercises, user?.id, dialoguesOn, dgView.lesson, course.id]);
  // Folding the lessons under All exercises folds them under All dialogues too.
  const [exLessonsFolded, setExLessonsFolded] = useState(() => readExercisesFolded(user?.id));
  useEffect(() => {
    if (!user?.id) return;
    try { localStorage.setItem(EXERCISES_FOLDED_KEY + user.id, exLessonsFolded ? "1" : "0"); } catch { /* storage blocked */ }
  }, [user?.id, exLessonsFolded]);
  // The stages open in the sidebar: under All exercises, and under Lessons on
  // Spanish Flashcards (French has no stages).
  const exStageFolds = useStageFolds(xs.groups, exView.lesson);
  const dgStageFolds = useStageFolds(xs.dGroups, dgView.lesson);
  const lessonOpenHere = mode === "study" && lessonFilter !== "all" ? lessonFilter : null;
  // In the sidebar, the lessons in no stage (French L'impératif to Les
  // pronoms) are one more stage after the others, "More lessons", which opens
  // and closes as they do (owner, 2026-11-25: "More lessons, build it"). Only
  // the sidebar: on the Lessons page and on Stats they stay under their open
  // "More lessons" heading.
  const sideLessonStages = useMemo(() => LESSON_STAGES && [
    ...LESSON_STAGES,
    ...LESSON_GROUPS.filter((g) => !g.folds).map((g) => ({ title: g.title, rows: g.lessons.map(({ id, title }) => ({ id, title })) })),
  ], [LESSON_STAGES, LESSON_GROUPS]);
  const lessonStageFolds = useStageFolds(sideLessonStages, lessonOpenHere);
  // Changing module stops the browser voice: a card being read aloud must
  // not carry on over an episode, nor a podcast word over the next card. The
  // episode's own recording is the podcasts page's to pause, and it does so
  // as it unmounts. Keyed on the change itself, so it never runs for a
  // student, whose app can't change module.
  const moduleOn = podcastsOn || exercisesOn || dialoguesOn;
  // The tab the sidebar is in (owner, 2026-11-26: "cards, exercises, dialogues
  // change from tab to respective tab, but lessons, stats, and tutor should be
  // the same for each ... for both spanish and french"). Each tab has its own
  // first item; Lessons, Stats and Tutor are the same in all of them. Lessons,
  // Stats and a lesson's test are shared pages, so on them the sidebar stays
  // in the tab you came from.
  const [homeTab, setHomeTab] = useState("flashcards");
  const tab = podcastsOn ? "podcasts" : exercisesOn ? "exercises" : dialoguesOn ? "dialogues" : mode === "study" ? "flashcards" : homeTab;
  useEffect(() => { if (tab !== homeTab) setHomeTab(tab); }, [tab, homeTab]);
  const moduleWasOnRef = useRef(moduleOn);
  useEffect(() => {
    if (moduleWasOnRef.current === moduleOn) return;
    moduleWasOnRef.current = moduleOn;
    stopSpeaking();
  }, [moduleOn]);
  // The podcasts the owner follows, listed under My podcasts in the sidebar
  // and handed to the page. Not asked for at all in a student's app.
  const podFollows = usePodcastFollows(user, { enabled: hasPodcasts, course: course.id });
  const followedSlugs = useMemo(
    () => (podFollows?.follows || NO_FOLLOWS).map((f) => f?.podcast).filter((s) => typeof s === "string" && s),
    [podFollows?.follows]
  );
  // The owner's place, kept as it changes (see readPodcastsPlace). Never
  // written for anyone else.
  useEffect(() => {
    if (!hasPodcasts || !user?.id) return;
    writePodcastsPlace(user.id, course.id, { open: podcastsOn, view: podView });
  }, [hasPodcasts, user?.id, course.id, podcastsOn, podView]);
  // What the tutor is told about the episode on screen: the podcasts page
  // hands it up (shape: build spec §11) and the tutor gets it while Podcasts
  // is showing. The hidden flashcard is never sent from here: tutorCard is
  // null on any page but Cards.
  const [tutorPodcast, setTutorPodcast] = useState(null);
  const onTutorPodcast = useCallback((ctx) => {
    const next = ctx && typeof ctx === "object" ? ctx : null;
    setTutorPodcast((prev) => (sameTutorContext(prev, next) ? prev : next));
  }, []);
  // The same for the exercise being worked on, on the Spanish Exercises
  // (2026-10-26), while Exercises is showing.
  const [tutorExercise, setTutorExercise] = useState(null);
  const onTutorExercise = useCallback((ctx) => {
    const next = ctx && typeof ctx === "object" ? ctx : null;
    setTutorExercise((prev) => (sameTutorContext(prev, next) ? prev : next));
  }, []);
  // The callbacks of the tutor and the pages, made once, so a page effect that depends on them
  // doesn't run again on every render of the app.
  const tutorCardAdded = useCallback((row) => (row ? addDeckCard(row) : reloadDeck()), [addDeckCard, reloadDeck]);
  const openKeyModal = useCallback(() => setShowKeyModal(true), []);

  // Load card alternates from Supabase on mount (and when user changes)
  useEffect(() => {
    if (!user) return;
    (async () => {
      // Scoped to the owner. This used to select the whole table: alternates
      // had no user_id and RLS let every signed-in user read every row, so
      // one person's accepted answer loosened everyone's grading. See
      // migration_008.
      const { data, error } = await supabase
        .from(tbl("card_alternates"))
        .select("card_id, direction, alternate_text")
        .eq("user_id", user.id);
      if (error) { console.error("Failed to load alternates:", error); return; }
      const map = {};
      for (const row of data || []) {
        const key = `${row.card_id}:${row.direction}`;
        if (!map[key]) map[key] = [];
        map[key].push(row.alternate_text);
      }
      setAlternates(map);
    })();
  }, [user?.id]);

  // The owner's decided answers for this course. Before migration_039 there
  // are none, and cards are marked as before.
  useEffect(() => {
    if (!user) return;
    let live = true;
    loadDecisions({ supabase, course: course.id }).then((d) => { if (live) setDecided(d); }).catch(() => {});
    return () => { live = false; };
  }, [user?.id, course.id]);

  // ── AUDIO STATE ─────────────────────────────────────────────────────
  // Pronunciation states: 'idle' | 'recording' | 'processing' | 'result' | 'error'
  const [autoSpeak, setAutoSpeak] = useState(() => {
    try { return localStorage.getItem(AUTO_SPEAK_KEY) === "on"; } catch { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem(AUTO_SPEAK_KEY, autoSpeak ? "on" : "off"); } catch { /* storage blocked */ }
  }, [autoSpeak]);
  const [recState, setRecState] = useState("idle");
  const [pronResult, setPronResult] = useState(null);
  const [pronError, setPronError] = useState("");
  const recorderRef = useRef(null);
  const recordingTimerRef = useRef(null);

  // Cancel any in-flight speech and recording when component unmounts
  useEffect(() => {
    return () => {
      stopSpeaking();
      if (recorderRef.current && recorderRef.current.recording) {
        recorderRef.current.stop().catch(() => {});
      }
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    };
  }, []);

  // Build flashcard deck — rebuilds when filters or user's card list changes,
  // NOT on every answer and NOT when switching between study/stats/feedback
  // views (that used to reshuffle and snap back to card 0 mid-session).
  //
  // Selection is spaced-repetition driven: the working set comes from
  // buildSession (lapses → due reviews → new once those run out).
  //
  // There is deliberately no category filter. Studying one category at a time
  // is blocked practice, which feels easier during the session and tests worse
  // afterwards; mixing card types is interleaved practice, worth about g=0.42
  // in Brunmair & Richter's (2019) meta-analysis of 59 studies. FSRS has no
  // opinion on categories either — it schedules on memory state alone — so a
  // filter here could only make sessions worse.
  // Which lessons come up on Cards (lib/lessonChoice.js). The student's
  // choices are kept on their account: read from the session, and once from
  // the server on opening, in case another computer has changed them since
  // this one last signed in.
  const [lessonChoices, setLessonChoices] = useState(() => choicesOf(user));
  const lessonChoicesRef = useRef(lessonChoices);
  lessonChoicesRef.current = lessonChoices;
  const sessionChoices = JSON.stringify(choicesOf(user));
  // Saves of a switch still under way. The account echoes each save back as
  // the session changes; an echo of an earlier save, taken while a later tap
  // is still being saved, would put that tap's older map back.
  const choiceSavesRef = useRef(0);
  const choicesTouchedRef = useRef(new Set()); // lessons switched on this page
  useEffect(() => {
    if (choiceSavesRef.current > 0) return;
    setLessonChoices(JSON.parse(sessionChoices));
  }, [sessionChoices]);
  // The student's lesson tests (lib/lessonTest.js), kept on their account as
  // the lesson switches are, and read back the same way, each course's under
  // its own key (testsKeyOf). A lesson whose last test was passed is Mastered.
  const [lessonTests, setLessonTests] = useState(() => testsOf(user, course.id));
  const lessonTestsRef = useRef(lessonTests);
  lessonTestsRef.current = lessonTests;
  const sessionTests = JSON.stringify(testsOf(user, course.id));
  const testSavesRef = useRef(0);
  useEffect(() => {
    if (testSavesRef.current > 0) return;
    setLessonTests(JSON.parse(sessionTests));
  }, [sessionTests]);
  // Saved over the account's copy as it is at that moment, lesson by lesson
  // (lib/lessonChoice.js mergedOver): only the lessons this page has changed
  // are written, so a test passed on another computer in the meantime stays.
  // One save at a time, and a save overtaken by a later one is skipped: the
  // later one writes everything this page has changed.
  const testsTouchedRef = useRef(new Set());
  const testSaveSeqRef = useRef(0);
  const testSaveChainRef = useRef(Promise.resolve());
  const saveLessonTests = useCallback((update) => {
    const was = lessonTestsRef.current;
    const next = update(was);
    if (next === was) return;
    for (const id of new Set([...Object.keys(was), ...Object.keys(next)])) if (was[id] !== next[id]) testsTouchedRef.current.add(id);
    lessonTestsRef.current = next;
    setLessonTests(next);
    testSavesRef.current += 1;
    const seq = ++testSaveSeqRef.current;
    testSaveChainRef.current = testSaveChainRef.current
      .then(async () => {
        if (seq !== testSaveSeqRef.current) return;
        // If the account can't be read, this page's copy is saved, as before.
        const mine = lessonTestsRef.current;
        const ids = [...testsTouchedRef.current];
        let out = mine;
        try {
          const { data } = await supabase.auth.getUser();
          if (data?.user) out = mergedOver(testsOf(data.user, course.id), mine, ids);
        } catch { /* this page's copy */ }
        const { error } = await supabase.auth.updateUser({ data: { [testsKeyOf(course.id)]: out } });
        if (error) { console.error("Saving the lesson test failed:", error); return; }
        // Saved: these lessons are the account's now, unless changed again
        // meanwhile. A later save leaves them as the account has them then.
        for (const id of ids) if (lessonTestsRef.current[id] === mine[id]) testsTouchedRef.current.delete(id);
      })
      .catch((e) => console.error("Saving the lesson test failed:", e))
      .finally(() => { testSavesRef.current -= 1; });
  }, [course.id]);
  saveTestsRef.current = saveLessonTests;
  // Leaving a lesson's test page for anywhere else ends the test under way
  // (owner, 2026-12-09, as above): All lessons, the sidebar, another lesson's
  // test. A reload keeps the page (pageKey), so it doesn't end it.
  const testPageRef = useRef({ mode, testLesson });
  useEffect(() => {
    const was = testPageRef.current;
    testPageRef.current = { mode, testLesson };
    if (was.mode !== "lessontest" || !was.testLesson) return;
    if (mode === "lessontest" && testLesson === was.testLesson) return;
    saveLessonTests((all) => (all[was.testLesson]?.test ? { ...all, [was.testLesson]: withTestLeft(all[was.testLesson]) } : all));
  }, [mode, testLesson, saveLessonTests]);
  const mastered = useMemo(() => masteredOf(lessonTests), [lessonTests]);
  const masteredRef = useRef(mastered);
  masteredRef.current = mastered;
  // For the sidebar's lists: a lesson's Exercises (Lesson 8's annex is Lesson
  // 8; French Leçon 6's three sheets are Leçon 6), Dialogues and Cards ids all
  // lead to the lesson.
  const markedLesson = useMemo(() => {
    const lessonOf = sheetLessonOf(course.id);
    return (id) => mastered.has(lessonOf(id));
  }, [course.id, mastered]);
  // The test page with no lesson to show (none chosen): the Lessons page.
  useEffect(() => {
    if (mode === "lessontest" && !lessonById(testLesson)) setMode("lessons");
  }, [mode, testLesson, lessonById]);

  // Whether the account says the first-visit tour has been shown, read at the
  // same time: null until the server has answered (see the tour, below).
  const [accountTourSeen, setAccountTourSeen] = useState(null);
  useEffect(() => {
    if (!user?.id) return;
    let live = true;
    // Asked with the sign-in's pass in hand. getUser() with none keeps the
    // sign-in software to itself until the server has answered, and every
    // read of the cards, scores and answers needs the pass from it first: on
    // each visit they all waited 0.3 to 1.1 s behind this one question
    // (measured 2026-12-03 and 12-04). With the pass handed over, the
    // question and the reads go out together.
    supabase.auth.getSession()
      .then(({ data }) => {
        const pass = data?.session?.access_token;
        return pass ? supabase.auth.getUser(pass) : { data: null };
      })
      .then(({ data }) => {
        if (!live || data?.user?.id !== user.id) return;
        // Unless a lesson switch is being saved: the account's copy is the old one.
        if (choiceSavesRef.current === 0) setLessonChoices(choicesOf(data.user));
        // And the lesson tests, unless one is being saved: another computer,
        // or a correction to a result, may have changed them since.
        if (testSavesRef.current === 0) setLessonTests(testsOf(data.user, course.id));
        setAccountTourSeen(!!data.user.user_metadata?.tour_shown);
      })
      .catch(() => { /* the session's copy stands */ })
      .finally(() => { if (live) setAccountTourSeen((v) => v ?? !!user?.user_metadata?.tour_shown); });
    return () => { live = false; };
  }, [user?.id]);
  // The lesson whose switch failed to save, to say so beside it.
  const [choiceFailed, setChoiceFailed] = useState(null);
  // Lessons in the sidebar, folded by a press on it on the Lessons page.
  // Opens again on any move to another page or lesson.
  const [lessonsFolded, setLessonsFolded] = useState(false);
  useEffect(() => { setLessonsFolded(false); }, [mode, lessonFilter]);
  // A heading among the lessons (Basic Lessons) folds its own list away. Open
  // unless the student folded it; folded, it still shows the lesson they're in.
  const [closedGroups, setClosedGroups] = useState(() => new Set());
  const toggleGroup = (title) => setClosedGroups((prev) => {
    const next = new Set(prev);
    if (next.has(title)) next.delete(title); else next.add(title);
    return next;
  });
  // The same on the Lessons page, kept apart from the sidebar's.
  const [pageClosedGroups, setPageClosedGroups] = useState(() => new Set());
  const togglePageGroup = (title) => setPageClosedGroups((prev) => {
    const next = new Set(prev);
    if (next.has(title)) next.delete(title); else next.add(title);
    return next;
  });
  const setLessonChoice = useCallback(async (id, on) => {
    const was = lessonChoicesRef.current[id];
    const next = { ...lessonChoicesRef.current, [id]: on };
    lessonChoicesRef.current = next;
    setLessonChoices(next);
    setChoiceFailed(null);
    choiceSavesRef.current += 1;
    choicesTouchedRef.current.add(id);
    let error;
    try {
      // Over the account's copy as it is now, so a switch made on another
      // computer since this page opened stays (mergedOver).
      const mine = lessonChoicesRef.current;
      const ids = [...choicesTouchedRef.current];
      let out = mine;
      try {
        const { data } = await supabase.auth.getUser();
        if (data?.user) out = mergedOver(choicesOf(data.user), mine, ids);
      } catch { /* this page's copy */ }
      ({ error } = await supabase.auth.updateUser({ data: { [CHOICE_KEY]: out } }));
      if (!error) for (const x of ids) if (lessonChoicesRef.current[x] === mine[x]) choicesTouchedRef.current.delete(x);
    } finally {
      choiceSavesRef.current -= 1;
    }
    if (!error) return;
    console.error("Saving the lesson switch failed:", error);
    setLessonChoices((cur) => ({ ...cur, [id]: was }));
    setChoiceFailed(id);
  }, []);
  const lessonIds = useMemo(() => LESSONS.map((l) => l.id), []);
  // A Mastered lesson leaves the daily cards (owner, 2026-11-28: "once the
  // test is mastered, the cards should automatically be removed from daily
  // cards"): its Daily switch goes off once per pass, which the result
  // records (dailyOff), so a lesson switched back on afterwards stays on.
  // Lessons passed before this, such as the owner's Lesson 1, go off too.
  // And a later test failed puts it back (owner, 2026-11-29): the result says
  // so (dailyBack false, set by LessonTestPage) until it's done, once, so a
  // lesson switched off again by hand afterwards stays off.
  useEffect(() => {
    const { off: due, on: back } = dailySwitches(lessonTests);
    if (!due.length && !back.length) return;
    for (const id of due) if (lessonChoicesRef.current[id] !== false) setLessonChoice(id, false);
    for (const id of back) if (lessonChoicesRef.current[id] !== true) setLessonChoice(id, true);
    saveLessonTests((all) => {
      let changed = false;
      const out = { ...all };
      for (const id of due) {
        const r = all[id]?.result;
        if (r?.passed === true && !r.dailyOff) { out[id] = { ...all[id], result: { ...r, dailyOff: true } }; changed = true; }
      }
      for (const id of back) {
        const r = all[id]?.result;
        if (r?.passed === false && r.dailyBack === false) { out[id] = { ...all[id], result: { ...r, dailyBack: true } }; changed = true; }
      }
      return changed ? out : all;
    });
  }, [lessonTests, setLessonChoice, saveLessonTests]);
  const lessonsStarted = useMemo(() => startedLessons(userCards), [userCards]);
  // The lessons switched off, as a string, so that it changes only when one
  // is switched, not on every answer.
  const switchedOn = lessonsInCards(lessonIds, lessonsStarted, lessonChoices);
  const lessonsOff = lessonIds.filter((id) => !switchedOn.has(id)).join(",");
  const lessonsOn = useMemo(
    () => new Set(lessonIds.filter((id) => !lessonsOff.split(",").includes(id))),
    [lessonIds, lessonsOff]
  );
  // What the lesson switches change about the set on screen: on Cards with
  // everything, which lessons are off; nothing under My cahier or inside a
  // lesson. A set dealt under other switches has its cards not yet reached
  // dealt again (the deck-build effect).
  // The cards a passed test of sentences keeps in the daily cards, though
  // their lesson is off (lib/lessonTest.js keptInDaily).
  const keptSig = useMemo(() => keptInDaily(lessonTests).sig, [lessonTests]);
  const keptOn = useMemo(() => new Set(keptSig ? keptSig.split(",") : []), [keptSig]);
  // They matter only while a lesson is off, and go in the set's scope after
  // the lessons off ("|off=a,b|kept=1,2", lib/lessonChoice.js dealScopeOf),
  // which the status check reads back (lib/statusChecks.js candidateItems).
  const switchSig = lessonFilter === "all" && scope === "all" && lessonsOff ? `${lessonsOff}${keptSig ? `|kept=${keptSig}` : ""}` : "";

  // Cards asked from English (lib/sharedEnglish.js): every French or Spanish
  // word the deck has for the English on screen is right, and shown. A word
  // of a lesson that is off and never answered is right too, and not shown:
  // the student hasn't got to it.
  const shared = useMemo(() => sharedEnglish(userCards, { spanish }), [spanish, userCards]);
  const withOthers = useCallback((c) => {
    if (c.shownDir !== "en") return c;
    return asOneCard(c, shared.othersFor(c).filter((o) => !lessonIdOf(o) || lessonsOn.has(lessonIdOf(o)) || isSeen(o)));
  }, [shared, lessonsOn]);
  // A card's two sides as shown, the question first.
  const facesOf = (c) => {
    const { f, b } = withOthers(c);
    return {
      front: shownPrompt({ direction: c.shownDir, french: f, english: b, spanish }),
      back: dropFinalPeriod(oneAnswer(c.shownDir === "fr" ? b : f)),
    };
  };
  // Read through a ref: the deck changes with every answer saved, and
  // auto-speak, which depends on this, would say the same card again.
  const withOthersRef = useRef(withOthers);
  withOthersRef.current = withOthers;
  const spokenSide = useCallback((c) => cleanFrenchPrompt(withOthersRef.current(c).f, c.b), []);
  // The deck as Stats counts it: a question two cards share is one question.
  const statsCards = useMemo(() => askedOnce(userCards, { spanish }), [spanish, userCards]);

  // The cards a set may hold: one lesson's, or the whole deck's, and one
  // type's when the student has narrowed it. A set under way is read back
  // from these, so a card it has already shown stays in it when its lesson is
  // switched off.
  const poolFrom = useCallback((cards) => {
    let candidates = cards;
    if (typeFilter !== "all") candidates = candidates.filter(c => classifyCard(c, course.id) === typeFilter);
    if (lessonFilter !== "all") candidates = candidates.filter(c => lessonIdOf(c) === lessonFilter);
    return candidates;
  }, [typeFilter, lessonFilter]);
  // The cards a set is dealt from: the pool, less on Cards the lessons
  // switched off, or every lesson under My cahier.
  const candidatesFrom = useCallback((cards) => {
    // Spanish cards with the same English question are asked it once.
    const once = (list) => askedOnce(list, { spanish });
    const pool = poolFrom(cards);
    if (lessonFilter !== "all") return once(pool);
    return once(pool.filter((c) => onCards(c, { scope, lessonsOn, lessonIds, keptOn })));
  }, [poolFrom, lessonFilter, scope, lessonsOn, lessonIds, keptOn, spanish]);
  dealtFromRef.current = candidatesFrom;

  // The record of each set dealt (lib/dealLog.js), for the status check. Never
  // waited on and never retried: a set is studied the same whether its record
  // saved or not. Before migration_013 there is no table to write to: after the
  // first refusal nothing more is sent that study day, and the next day tries
  // again, so a page left open picks it up once the update has been run.
  const dealLogOffRef = useRef(null);
  const recordDeal = (fields) => {
    if (!user?.id || dealLogOffRef.current === localISODate()) return;
    const row = dealRow({ id: newReviewId(), userId: user.id, timeZone: browserTimeZone(), ...fields });
    supabase.from(tbl("dealt_sets")).insert(row).then(({ error }) => {
      if (!error) return;
      if (missingTable(error) || missingColumn(error)) dealLogOffRef.current = localISODate();
      else console.warn("Recording a dealt set failed:", error.message || error);
    });
  };

  useEffect(() => {
    if (!loaded) return;
    // Direction is not part of this: changing it re-deals the cards still to
    // come (see the effect below) instead of dealing a new block, which threw
    // away the block's running count and a missed card's pending retry.
    const filterSig = setKeyOf(typeFilter, lessonFilter, scope);
    // A set dealt, or brought back, that hasn't reached the screen yet is not
    // dealt again from the same deck. Under React's strict mode an effect runs
    // twice on mount, the second time before the first one's deck is in state:
    // it dealt a fresh set over one just brought back from the browser.
    const stamp = { sig: filterSig, blockSeq, fresh: deckFreshSeq, cards: userCards, recheck, switches: switchSig };
    const last = scheduledRef.current;
    if (deck.length === 0 && last && last.sig === stamp.sig && last.blockSeq === stamp.blockSeq &&
        last.fresh === stamp.fresh && last.cards === stamp.cards && last.recheck === stamp.recheck &&
        last.switches === stamp.switches) return;
    const prevSig = filterSigRef.current;
    const filterChanged = prevSig !== filterSig;
    filterSigRef.current = filterSig;

    const candidates = candidatesFrom(userCards);
    const pool = poolFrom(userCards);
    const today = localISODate();
    const dealScope = dealScopeOf(filterSig, switchSig);

    // The cards of a set not yet reached, dealt again from the deck as it now
    // is. What has been shown, answered or lined up for a retry stays put.
    //
    // `size` is the set's length afterwards, when the set size has changed:
    // a longer set gets more cards at the end, a shorter one loses the cards
    // not yet reached. A set shorter than its card on screen, answers and
    // retries leave room for loses its last unanswered retries, as a miss with
    // no room for a retry does (placeRetry): due again tomorrow instead. The
    // set never ends before the card on screen.
    const redealRest = (entries, at, size = entries.length) => {
      const head = entries.slice(0, at + 1);
      const tail = entries.slice(at + 1);
      const answered = (c) => blockAnswersRef.current.has(slotKeyOf(c));
      // A lesson gone through again keeps its cards: none of them is due, and
      // dealing again would drop them.
      const staying = tail.filter((c) => c._retry || answered(c) || c._bucket === "practice");
      for (let over = head.length + staying.length - size, j = staying.length - 1; over > 0 && j >= 0; j--) {
        if (!answered(staying[j])) { staying.splice(j, 1); over--; }
      }
      const kept = new Set(staying);
      const room = Math.max(0, size - head.length - kept.size);
      const dealt = room > 0
        ? buildSession(candidates, {
            direction: dirRef.current,
            target: room,
            classNew: classNewFor(size),
            lessonMode: lessonFilter !== "all",
            lessonRank,
            inBlock: [...head, ...kept],
          })
        : null;
      if (dealt) recordDeal({ kind: "rest", scope: dealScope, direction: dirRef.current, slots: room, dealt, kept: [...head, ...kept] });
      const fill = dealt ? dealt.queue : [];
      let f = 0;
      const rest = tail
        .filter((c) => kept.has(c) || !(c._retry || answered(c)))
        .map((c) => (kept.has(c) ? c : fill[f++]))
        .filter(Boolean);
      return [...head, ...rest, ...fill.slice(f)];
    };

    // Moving between sets: a lesson, the whole deck, a type. The set being
    // left is kept, and one kept from earlier today carries on where it was —
    // it used to be thrown away, and coming back dealt a new one from card 1,
    // dropping the retries lined up in it (2026-09-25). The same on opening
    // the app, which is also how an update arrives: see lib/studyPlace.js.
    if (filterChanged) {
      if (prevSig !== null && deckSig === prevSig && deck.length > 0) {
        placeRef.current.sets[prevSig] = packSet({
          deck, idx, stats, done: sessionDone, answers: blockAnswersRef.current, blockStart: blockStartRef.current,
          face: { seen: answerSeen, key: card ? itemKey(card) : null, typeResult, typed: typeResult ? typedAnswer : "", accepted: disputeAccepted },
          day: dealtDayRef.current, dir: dirRef.current, seq: dealtSeqRef.current, switches: dealtSwitchRef.current,
          size: dealtSizeRef.current,
        });
      }
      // Except a lesson's set that was finished: coming back to the lesson, or
      // opening the app on it, deals its next set, or goes through the lesson
      // again once nothing in it is left (the owner, 2026-10-27: "should
      // reload automatically when you navigate away from the lesson").
      // Its last card, on screen at its checkpoint, was answered last, and
      // doesn't start the next set, after a reload too.
      const saved = placeRef.current.sets[filterSig];
      const finishedLesson = !!saved?.done && lessonFilter !== "all";
      if (finishedLesson && lastAnsweredRef.current == null) lastAnsweredRef.current = saved.entries?.[saved.idx]?.r ?? null;
      const back = saved && saved.day === today && !finishedLesson ? unpackEntries(saved, pool) : null;
      if (back && back.entries.length > 0) {
        blockAnswersRef.current = new Map(saved.answers || []);
        for (const [, a] of blockAnswersRef.current) if (a?.reviewId) knownReviewIdsRef.current.add(a.reviewId);
        blockStartRef.current = saved.blockStart || progressByArea(statsCards);
        // Unchanged since it was left, it comes back as it was; otherwise the
        // cards not yet reached are checked against the deck as it now is, and
        // a set not yet finished takes the set size chosen since. One that
        // came out short, the deck having run out, is not topped up unless
        // the size has changed.
        const resized = !saved.done && saved.size !== setSizeRef.current;
        const unchanged = saved.seq === deckFreshSeq && saved.dir === dirRef.current && saved.switches === switchSig && !resized;
        const next = unchanged ? back.entries : redealRest(back.entries, back.idx, resized ? setSizeRef.current : back.entries.length);
        const at = Math.min(back.idx, next.length - 1);
        dealtSeqRef.current = deckFreshSeq;
        dealtDayRef.current = saved.day;
        dealtSwitchRef.current = switchSig;
        dealtSizeRef.current = setSizeRef.current;
        scheduledRef.current = stamp;
        setDeck(next);
        setDeckSig(filterSig);
        setIdx(at);
        setSessionDone(!!saved.done);
        setStats(saved.stats || { answered:0, firstAnswered:0, firstGot:0 });
        // The card on screen always comes back blank, even if its answer had
        // been seen before the student left: the owner did not want to open a
        // lesson on a card already marked (2026-12-08). Until then a seen
        // answer came back showing, so it couldn't be graded afresh. Nothing
        // is lost: an answer is saved only on Continue.
        skipFlipAnim.current = true;
        setFlipped(false);
        setTypeResult(null);
        setTypedAnswer("");
        disputeRef.current = null;
        setFeedbackState(null);
        setFeedbackVerdict(null);
        whyRef.current = null;
        setCardWhy(null);
        requestAnimationFrame(() => { skipFlipAnim.current = false; });
        return;
      }
    }

    // Mid-session userCards refetch (card edit/delete, background reload,
    // Supabase token refresh). Rebuilding here would reshuffle the queue,
    // drop already-answered cards, lose in-session retries, and snap the
    // counter to wherever the current card lands in the new ordering.
    // Instead, patch each card's fields in place by row_id and drop any
    // that were deleted — session order, idx, and retries stay intact.
    //
    // Unless the block was dealt from an out-of-date deck. A block is dealt from
    // the deck in memory, and on opening the app that is the copy saved in the
    // browser, which is only saved when the page loads — so it can be days old
    // — and a page left open knows nothing of answers given on another device.
    // On 2026-09-23 a block dealt from a five-day-old copy asked 22 cards that
    // weren't due and left out 54 that were; the up-to-date deck arrived a
    // second later and only patched the cards in place. And a block dealt one
    // evening and worked the next morning holds the evening's due cards: the
    // cards missed the day before, which come first, weren't in it
    // (2026-09-24). So when a fetch has landed, or the day has turned, since
    // the block was dealt, a block not yet started is dealt again from scratch,
    // and one under way keeps what has been shown, answered or lined up for a
    // retry while the cards not yet reached are dealt again.
    //
    // A new day starts a new set, whatever state the last one was in: its
    // answers are all saved, and a set spread over two days makes its
    // checkpoint meaningless (the owner's choice, 2026-09-26).
    //
    // Switching a lesson on or off does the same to a set on Cards: what has
    // been shown, answered or lined up for a retry stays, so the count and the
    // student's place don't move, and the rest is dealt under the new switches.
    const outOfDate = dealtSeqRef.current !== deckFreshSeq || dealtSwitchRef.current !== switchSig;
    // A finished set keeps its length: the next one has the new size.
    const resized = dealtSizeRef.current !== setSize && !sessionDone;
    const newDay = dealtDayRef.current !== today;
    const started = blockAnswersRef.current.size > 0 || answerSeen;
    if (!filterChanged && deck.length > 0 && !newDay && !(outOfDate && !started)) {
      const byRow = new Map(pool.map(c => [c.row_id, c]));
      const kept = deck.map(c => {
        const u = byRow.get(c.row_id);
        // A card edited into grammar is asked only as written: its English-
        // side entry would record to a state the card no longer uses.
        if (!u || (c.shownDir === "en" && !isTwoWay(u))) return null;
        return { ...u, shownDir: c.shownDir, flippable: isTwoWay(u), _bucket: c._bucket, _retry: c._retry, _rid: c._rid, _added: c._added, _displaced: c._displaced };
      });
      const patched = kept.filter(Boolean);
      // The card on screen stays on screen: the place moves back one for each
      // card dropped before it. If the card on screen is the one that went
      // (removed in the editor, by the tutor, or on another device), the next
      // card takes its place unanswered. Both used to go wrong (2026-10-28):
      // the place stayed put, so the card after slid in under the answer
      // already typed, and Continue saved that answer to it. "to hold", typed
      // for "haber", showed under "He is bored" once haber was removed.
      const at = Math.min(kept.slice(0, idx).filter(Boolean).length, Math.max(0, patched.length - 1));
      if (!kept[idx]) {
        skipFlipAnim.current = true;
        setFlipped(false); setTypedAnswer(""); setTypeResult(null);
        disputeRef.current = null; setFeedbackState(null); setFeedbackVerdict(null); whyRef.current = null; setCardWhy(null);
        requestAnimationFrame(() => { skipFlipAnim.current = false; });
      }
      let next = patched;
      if (outOfDate || resized) {
        next = redealRest(patched, at, resized ? setSize : patched.length);
        dealtSeqRef.current = deckFreshSeq;
        dealtSwitchRef.current = switchSig;
      }
      dealtSizeRef.current = setSize;
      setDeck(next);
      setIdx(Math.min(at, Math.max(0, next.length - 1)));
      return;
    }

    // Full rebuild: initial mount, filter/direction change, or resetSession
    // (which clears deck so the next refetch takes this branch).
    // Inside a lesson, new cards come in the lesson's teaching order; outside,
    // from the student's notes, recent classes first. See orderNewCards.
    // Each entry is a card asked one way round; the direction setting decides
    // which ways of words and phrases are dealt. Grammar and pronunciation
    // cards are rules with examples, not translations — always shown as
    // written, whatever the setting.
    let dealt = buildSession(candidates, {
      direction: dirRef.current,
      target: setSizeRef.current,
      classNew: classNewFor(setSizeRef.current),
      lessonMode: lessonFilter !== "all",
      lessonRank,
    });
    // A lesson with nothing due and nothing new is gone through again
    // (practiceSession): the rest of the time round, or from the top once
    // every card has been gone through, or when the student asked for it.
    if (dealt.queue.length === 0 && lessonFilter !== "all") {
      const done = practicedIn(filterSig);
      if (practiceFreshRef.current || !candidates.some((c) => !done.has(c.row_id ?? c.id))) done.clear();
      practiceFreshRef.current = false;
      dealt = practiceSession(candidates, {
        direction: dirRef.current,
        target: setSizeRef.current,
        done,
        avoid: lastAnsweredRef.current,
      });
    }
    const { queue: cards } = dealt;
    recordDeal({ kind: "new", scope: dealScope, direction: dirRef.current, slots: setSizeRef.current, dealt });
    blockStartRef.current = progressByArea(statsCards);

    // A full rebuild is a NEW block — first load, a filter or direction
    // change, Continue — so it starts at card 1 with nothing counted yet.
    //
    // If the card on screen is in the new block, it moves to the front so it
    // doesn't vanish from under the student. This used to jump to wherever
    // that card landed in the shuffled block instead, which on entering a
    // lesson could start the student at card 35 of 50: the first 34 were
    // skipped, and the checkpoint came after 16 answers. Tracked by row_id
    // (DB pk) because card.id is derived from front text and changes whenever
    // the admin edits the French side — and by the way round, because the
    // same card can be in the new block both ways.
    const preservedKey = currentCardIdRef.current;
    const preservedIdx = preservedKey != null
      ? cards.findIndex(c => itemKey(c) === preservedKey)
      : -1;
    if (preservedIdx > 0) cards.unshift(cards.splice(preservedIdx, 1)[0]);
    else if (preservedIdx < 0) {
      setFlipped(false); setTypedAnswer("");
      // A check on the card that was on screen is not about this one.
      disputeRef.current = null; setFeedbackState(null); setFeedbackVerdict(null); whyRef.current = null; setCardWhy(null);
    }
    blockAnswersRef.current = new Map();
    dealtSeqRef.current = deckFreshSeq;
    dealtDayRef.current = today;
    dealtSwitchRef.current = switchSig;
    dealtSizeRef.current = setSizeRef.current;
    scheduledRef.current = stamp;
    setDeck(cards);
    setDeckSig(filterSig);
    setIdx(0);
    // A rebuilt queue is unworked, whatever the last one's state was.
    setSessionDone(false);
    setStats({ answered:0, firstAnswered:0, firstGot:0 });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, typeFilter, lessonFilter, scope, switchSig, userCards, blockSeq, deckFreshSeq, recheck, setSize]);

  // Answers given somewhere else — another device, another tab — since the
  // deck in memory was fetched. Coming back to the tab asks for their ids,
  // which is one small query; the whole deck is read again only when there is
  // one this page didn't give, and the block is then dealt again from it.
  // Ids this page has written are known, as are ones a check has already
  // acted on.
  const knownReviewIdsRef = useRef(new Set());
  // The record of answers, for the Stats page: today's cards (new, reviews,
  // retries), ~N remembered day by day, each lesson's last 7 days and the
  // days studied (lib/progressHistory.js). Read when the page opens, a page
  // of rows at a time, since the server hands back at most 1,000 per request.
  // Answers given here are added from answersHereRef, so one whose record is
  // still being saved counts too: today's count once said 6 where the
  // end-of-set screen said 8 (2026-09-27).
  const answersHereRef = useRef(new Map()); // review id -> its record
  // A lesson test's cards' last answers of any kind (testCards.deal):
  // { started, map: "row id:way" -> ms }, map null until read.
  const testSeenRef = useRef({ started: null, map: null });
  const [historyRows, setHistoryRows] = useState(null); // null until read, or if it can't be
  const keepAnswerHere = (row) => {
    answersHereRef.current.set(row.id, row);
    keepAnswer(user?.id, course.id, row);
  };
  // The record as last read, { key, rows, syncedTo, wholeAt }: Stats shows it
  // at once and asks only for the answers saved since. Every opening used to
  // read the whole record again, one trip to the database per 1,000 answers
  // (code review, 2026-12-03); since 2026-12-15 it is kept in the browser
  // between visits too (lib/historyCopy.js), and that copy is read as the app
  // opens, so it is here by the time Stats is.
  const historyKeptRef = useRef(null);
  const historyCopyRef = useRef(null); // { key, read }, read a promise
  const historyKey = `${user?.id}:${course.id}`;
  useEffect(() => {
    if (!user?.id) return;
    const key = historyKey;
    const read = readHistoryCopy(user.id, course.id).then((copy) => {
      if (copy && historyCopyRef.current?.key === key && historyKeptRef.current?.key !== key) historyKeptRef.current = { key, ...copy };
    });
    historyCopyRef.current = { key, read };
  }, [historyKey, user?.id, course.id]);
  useEffect(() => {
    if (mode !== "stats" || !user?.id) return;
    let live = true;
    const key = historyKey;
    const keptNow = () => (historyKeptRef.current?.key === key ? historyKeptRef.current : null);
    // The rows as read, with this page's own record of an answer wherever the
    // read hasn't just brought it: one still being saved, or corrected since.
    const withAnswersHere = (rows, fresh) => {
      const here = answersHereRef.current;
      const out = rows.map((r) => (!fresh.has(r.id) && here.has(r.id) ? here.get(r.id) : r));
      const have = new Set(rows.map((r) => r.id));
      for (const [id, row] of here) if (!have.has(id)) out.push(row);
      return out;
    };
    // The answers from a moment on (that moment again: two can share it), or
    // all of them; null if they can't be read, or the student has left.
    const readFrom = async (since) => {
      const rows = [];
      const PAGE = 1000;
      for (let from = 0; ; from += PAGE) {
        const mine = supabase
          .from(tbl("card_reviews"))
          .select(HISTORY_COLUMNS)
          .eq("user_id", user.id);
        const { data, error } = await (since ? mine.gte("answered_at", since) : mine)
          .order("answered_at", { ascending: true })
          .order("id", { ascending: true })
          .range(from, from + PAGE - 1);
        if (!live || error || !Array.isArray(data)) return null;
        rows.push(...data);
        if (data.length < PAGE) return rows;
      }
    };
    if (keptNow()) setHistoryRows(withAnswersHere(keptNow().rows, new Set()));
    (async () => {
      if (!keptNow()) {
        await historyCopyRef.current?.read;
        if (!live) return;
        if (keptNow()) setHistoryRows(withAnswersHere(keptNow().rows, new Set()));
      }
      const kept = keptNow();
      // What was kept stays on the page if the newer answers can't be read.
      if (kept?.syncedTo) {
        const rows = await readFrom(kept.syncedTo);
        if (!rows) return;
        const fresh = new Set(rows.map((r) => r.id));
        const all = [...kept.rows.filter((r) => !fresh.has(r.id)), ...rows];
        const read = { syncedTo: rows.at(-1)?.answered_at ?? kept.syncedTo, wholeAt: kept.wholeAt };
        historyKeptRef.current = { key, rows: all, ...read };
        setHistoryRows(withAnswersHere(all, fresh));
        writeHistoryCopy(user.id, course.id, { rows, ...read, whole: false });
        if (!isOld(kept)) return;
      }
      // No copy yet, or the day's whole read, with the graph already drawn.
      const rows = await readFrom(null);
      if (!rows) { if (live && !keptNow()) setHistoryRows(null); return; }
      const shown = withAnswersHere(rows, new Set(rows.map((r) => r.id)));
      const read = { syncedTo: rows.at(-1)?.answered_at ?? null, wholeAt: Date.now() };
      historyKeptRef.current = { key, rows, ...read };
      setHistoryRows(shown);
      writeHistoryCopy(user.id, course.id, { rows: shown, ...read, whole: true });
    })();
    return () => { live = false; };
  }, [mode, historyKey, user?.id, course.id]);
  const statsHistory = useMemo(
    () => (mode === "stats" && historyRows ? statsOverTime({ cards: statsCards, rows: historyRows, now: Date.now() }) : null),
    [mode, statsCards, historyRows],
  );
  // Stats: each lesson's Grammar (Exercises) and Sentences (Dialogues and the
  // sheets), and the days of those answers (owner, 2026-11-25; French since
  // 2026-12-01). Read when Stats opens, with the course's own exercises
  // loaded only then, so neither course downloads the other's
  // (lib/spanishMastery.js, lib/frenchMastery.js). null until read, or if it
  // can't be.
  const [esMastery, setEsMastery] = useState(null);
  useEffect(() => {
    if (mode !== "stats" || !user?.id) return;
    let live = true;
    (spanish
      ? import("./lib/spanishMastery.js").then(({ loadSpanishMastery }) => loadSpanishMastery({ supabase, userId: user.id }))
      : import("./lib/frenchMastery.js").then(({ loadFrenchMastery }) => loadFrenchMastery({ supabase, userId: user.id })))
      .then((m) => { if (live) setEsMastery(m); })
      .catch(() => { if (live) setEsMastery(null); });
    return () => { live = false; };
  }, [mode, spanish, user?.id]);
  const lastElsewhereCheckRef = useRef(0);
  const checkElsewhere = useCallback(async () => {
    if (!user?.id) return;
    if (Date.now() - lastElsewhereCheckRef.current < 15000) return;
    lastElsewhereCheckRef.current = Date.now();
    // No fetch has landed yet (the first read failed): read the deck again
    // rather than study on from the browser's old copy.
    if (!deckFetchedAt) { reloadDeck(); return; }
    // Ten minutes' margin for a device whose clock runs behind.
    const since = new Date(deckFetchedAt - 10 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from(tbl("card_reviews"))
      .select("id")
      .eq("user_id", user.id)
      .gte("answered_at", since)
      .limit(1000);
    if (error || !Array.isArray(data)) return;
    const unknown = data.filter((r) => !knownReviewIdsRef.current.has(r.id));
    if (!unknown.length) return;
    for (const r of unknown) knownReviewIdsRef.current.add(r.id);
    reloadDeck();
  }, [user?.id, deckFetchedAt, reloadDeck]);
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState !== "visible") return;
      if (dealtDayRef.current && dealtDayRef.current !== localISODate()) setRecheck((n) => n + 1);
      checkElsewhere();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [checkElsewhere]);

  const card = deck[idx];

  // What the checkpoint after a block shows. Computed once when the block
  // ends (and again if the deck changes under it), never per answer.
  //   changes   the areas the block moved: seen and about-remembered deltas
  //   next      the block Continue would deal, to say "reviews only" or
  //             "all caught up" before the student presses anything
  // Inside a lesson it used to add how many cards were due elsewhere in the
  // deck ("9 cards from the rest of your deck are due"); the owner had that
  // line removed (2026-10-27).
  //   practiceLeft  a lesson being gone through again has cards still to
  //             come (practiceSession), which Continue deals
  const checkpoint = useMemo(() => {
    if (!sessionDone) return null;
    const now = Date.now();
    const after = progressByArea(statsCards, now);
    const changes = blockStartRef.current ? progressChanges(blockStartRef.current, after) : [];
    const candidates = candidatesFrom(userCards);
    const next = buildSession(candidates, {
      now,
      direction: dir,
      classNew: classNewFor(BLOCK_SIZE),
      lessonMode: lessonFilter !== "all",
      lessonRank,
    });
    const done = lessonFilter !== "all" && deckSig ? practicedIn(deckSig) : null;
    const practiceLeft = !!done && done.size > 0 && next.queue.length === 0 &&
      candidates.some((c) => !done.has(c.row_id ?? c.id));
    return { after, changes, next, practiceLeft };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionDone, userCards, candidatesFrom, lessonFilter, dir, deckSig]);
  // Keep the ref in sync so deck rebuilds can find the current card.
  useEffect(() => { currentCardIdRef.current = card ? itemKey(card) : null; }, [card]);
  // The card on screen as the tutor needs it: what it asks, and whether its
  // answer has been shown. Until it has, the tutor's header shows only the
  // prompt and the tutor is told not to give the answer away — a recall FSRS
  // records after the tutor said the word is a recall that never happened.
  //
  // "Answered" sticks for this appearance of the card: flip it back over and
  // the answer has still been seen. Keyed on the queue position as well as
  // the row, so the same card re-queued after a miss starts unanswered again.
  const cardSlot = card ? `${idx}:${itemKey(card)}` : null;
  const [revealedSlot, setRevealedSlot] = useState(null);
  useEffect(() => {
    if (cardSlot && (flipped || typeResult)) setRevealedSlot(cardSlot);
  }, [cardSlot, flipped, typeResult]);
  // Switching between flipping and typing once this card's answer has been
  // seen waits for the next card. Switching reset the card, so the answer
  // could be seen one way and then given the other: flip, switch to typing,
  // type what you just read, and FSRS recorded a recall that never happened;
  // or "Show answer" (a miss), switch to flipping, and press Got It. Before
  // the answer is seen, the switch is immediate.
  const [pendingTypeMode, setPendingTypeMode] = useState(null);
  const answerSeen = !!card && (flipped || !!typeResult || revealedSlot === cardSlot);

  // ── The first-visit tour (src/Tour.jsx; its steps are lib/tourSteps.js) ──
  // Every student sees it once, new or not (owner, 2026-10-06): the next time
  // they open the app, once the deck has come from the server and the lesson
  // sync has put Lesson 1's cards in it. That it was shown is kept on the
  // account (user_metadata.tour_shown, like the lesson switches), so it
  // doesn't come back on another computer, and on this browser, so a failed
  // save doesn't bring it back here. The account's copy is the server's, read
  // on opening: a session signed in before the tour was shown elsewhere still
  // holds the old one. Skipping the tour counts as shown. "Take the tour
  // again" in the profile menu opens it any time. (The tour's first version
  // saved tour_seen, and also set it, without showing the tour, for students
  // who had answered cards; so it is no longer read.)
  const tourLesson = LESSONS.find((l) => l.id === TOUR_LESSON) || null;
  const tourSeenKey = `tour-shown:${user?.id}`;
  const [tourOpen, setTourOpen] = useState(false);
  const [tourRun, setTourRun] = useState(0);
  const tourChecked = useRef(false);
  const markTourSeen = useCallback(() => {
    try { localStorage.setItem(tourSeenKey, "1"); } catch {}
    if (!user?.user_metadata?.tour_shown) {
      supabase.auth.updateUser({ data: { tour_shown: true } }).then(({ error }) => {
        if (error) console.error("Saving that the tour was shown failed:", error);
      });
    }
  }, [tourSeenKey, user]);
  const startTour = useCallback(() => {
    markTourSeen();
    // The tour is about the cards and walks the Flashcards sidebar (Lessons,
    // Cards, Stats, Tutor). "Take the tour again" pressed on Podcasts brings
    // Flashcards back first, or its first step would light an item that
    // isn't drawn.
    goFlashcards();
    setShowProfileMenu(false);
    setShowSettings(false);
    setShowChat(false);
    setShowFeedback(false);
    setTourRun((n) => n + 1);
    setTourOpen(true);
  }, [markTourSeen, goFlashcards]);
  useEffect(() => {
    // Not on a phone: the steps point at the computer's sidebar, which is in
    // the drawer there. Nothing is marked, so it opens on a computer instead.
    if (phone) return;
    if (tourChecked.current || !user || !loaded || !deckFreshSeq || !tourLesson || accountTourSeen === null) return;
    let seenHere = false;
    try { seenHere = !!localStorage.getItem(tourSeenKey); } catch {}
    if (accountTourSeen || user.user_metadata?.tour_shown || seenHere) { tourChecked.current = true; return; }
    // Once the lesson sync has put Lesson 1 in the deck.
    if (!userCards.some((c) => lessonIdOf(c) === TOUR_LESSON)) return;
    tourChecked.current = true;
    startTour();
  }, [phone, user, loaded, deckFreshSeq, userCards, tourLesson, tourSeenKey, accountTourSeen, startTour]);
  // What the steps do to set the page up. Read through a ref, so the steps
  // are made once and still act on the page as it is now.
  const tourActsRef = useRef(null);
  tourActsRef.current = {
    goCards: () => { leaveLesson(); setMode("study"); },
    goLessons: () => {
      const group = LESSON_GROUPS.find((g) => g.lessons.some((l) => l.id === TOUR_LESSON));
      if (group?.title) {
        setPageClosedGroups((prev) => {
          if (!prev.has(group.title)) return prev;
          const next = new Set(prev);
          next.delete(group.title);
          return next;
        });
      }
      setMode("lessons");
    },
    goStats: () => setMode("stats"),
    setTutor: (on) => (on ? openChat() : setShowChat(false)),
    // Continue on a typed card already checked: what the button does.
    continueCard: () => { if (typeMode && typeResult && card && !sessionDone) answer(typedRecalled, "typed"); },
    openLesson: (id) => { if (mode !== "study" || lessonFilter !== id) enterLesson(id); },
    setNotes: (on) => {
      if (on) { setShowChat(false); setShowFeedback(false); }
      setShowLessonPanel(on);
    },
    setSettings: (on) => setShowSettings(on),
    setProfileMenu: (on) => setShowProfileMenu(on),
  };
  const tourActions = useMemo(() => {
    const call = (name) => (...args) => tourActsRef.current[name](...args);
    return {
      goCards: call("goCards"),
      goLessons: call("goLessons"),
      goStats: call("goStats"),
      setTutor: call("setTutor"),
      continueCard: call("continueCard"),
      openLesson: call("openLesson"),
      setNotes: call("setNotes"),
      setSettings: call("setSettings"),
      setProfileMenu: call("setProfileMenu"),
    };
  }, []);
  const tourStepList = useMemo(
    () => (tourLesson ? tourSteps(tourActions, tourLesson, serverPays) : []),
    [tourActions, tourLesson, serverPays]
  );
  // Whether a typed answer counts as recalled: the matcher's verdict, or a
  // "my answer should be accepted" dispute that was accepted. An accepted
  // dispute used to save the alternate for next time and still record today's
  // answer as a miss, because Continue read only the matcher's verdict.
  const disputeAccepted =
    feedbackState === "accepted" ||
    (feedbackState === "submitted" && feedbackVerdict?.verdict === "accept");
  const typedRecalled = typedGotIt(typeResult) || disputeAccepted;

  // Keep the set on screen, and which set it is, as it changes: every answer,
  // every card, the checkpoint, and whether the answer on screen has been seen.
  // See lib/studyPlace.js; the deck-build effect brings it back.
  //
  // Written to storage a moment later rather than on every change, so turning
  // or grading a card never waits on it — and at once when the page is hidden
  // or unloaded, which is what a reload, an update or closing the tab does.
  const pendingPlaceRef = useRef(null);
  const placeTimerRef = useRef(null);
  const flushPlace = useCallback(() => {
    clearTimeout(placeTimerRef.current);
    placeTimerRef.current = null;
    const p = pendingPlaceRef.current;
    pendingPlaceRef.current = null;
    if (p) writePlace(p.userId, p.write);
  }, []);
  useEffect(() => {
    if (!user?.id || !deckSig || deckSig !== filterSigRef.current || deck.length === 0) return;
    const set = packSet({
      deck, idx, stats, done: sessionDone, answers: blockAnswersRef.current, blockStart: blockStartRef.current,
      face: { seen: answerSeen, key: card ? itemKey(card) : null, typeResult, typed: typeResult ? typedAnswer : "", accepted: disputeAccepted },
      day: dealtDayRef.current, dir, seq: dealtSeqRef.current, switches: dealtSwitchRef.current,
      size: dealtSizeRef.current,
    });
    placeRef.current.sets[deckSig] = set;
    placeRef.current.current = { lessonFilter, typeFilter, scope, dir };
    pendingPlaceRef.current = { userId: storeId, write: { key: deckSig, set, current: placeRef.current.current, today: localISODate() } };
    clearTimeout(placeTimerRef.current);
    placeTimerRef.current = setTimeout(flushPlace, 400);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, deckSig, deck, idx, stats, sessionDone, answerSeen, typeResult, disputeAccepted, dir, lessonFilter, typeFilter, scope]);
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") flushPlace(); };
    window.addEventListener("pagehide", flushPlace);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flushPlace);
      document.removeEventListener("visibilitychange", onHide);
      flushPlace();
    };
  }, [flushPlace]);

  // Changing direction applies to the cards still to come — and to the card on
  // screen only if its answer hasn't been seen, for the same reason as the
  // flip/type switch. It used to deal a new block, and then to turn the
  // remaining cards round; neither works now each way round is its own entry
  // with its own schedule (the other way may already be in the block, or
  // answered today).
  //
  // So the rest of the block is re-dealt under the new setting. Entries it
  // still asks stay where they are, as does anything already answered; the
  // others are replaced from the deck, by the same rules as any block. The
  // block keeps its count, its length where the deck allows, and its retries.
  useEffect(() => {
    if (dirRef.current === dir) return;
    dirRef.current = dir;
    if (!deck.length || sessionDone) return;
    const firstOpen = answerSeen ? idx + 1 : idx;
    const asked = (c) => !c.flippable || dir === "mix" || c.shownDir === dir;
    const head = deck.slice(0, firstOpen);
    const tail = deck.slice(firstOpen);
    // A lesson gone through again keeps its cards (none of them is due, so
    // nothing could replace them): the ones shown the other way are turned to
    // the new direction, as redealRest keeps them.
    const turned = new Map();
    for (const c of tail) {
      if (!asked(c) && c._bucket === "practice" && !blockAnswersRef.current.has(slotKeyOf(c))) turned.set(c, { ...c, shownDir: dir });
    }
    const kept = new Set(tail.filter((c) => asked(c) || blockAnswersRef.current.has(slotKeyOf(c)) || turned.has(c)));
    const room = tail.length - kept.size;
    const dealt = room > 0
      ? buildSession(candidatesFrom(userCards), {
          direction: dir,
          target: room,
          classNew: classNewFor(head.length + tail.length),
          lessonMode: lessonFilter !== "all",
          lessonRank,
          inBlock: [...head, ...[...kept].map((c) => turned.get(c) ?? c)],
        })
      : null;
    if (dealt) recordDeal({ kind: "direction", scope: dealScopeOf(setKeyOf(typeFilter, lessonFilter, scope), switchSig), direction: dir, slots: room, dealt, kept: [...head, ...kept] });
    const fill = dealt ? dealt.queue : [];
    let f = 0;
    const next = [...head, ...tail.map((c) => (kept.has(c) ? (turned.get(c) ?? c) : fill[f++])).filter(Boolean)];
    setDeck(next);
    if (next.length <= idx) {
      // Nothing left to ask this way round: the block ends where it is.
      setIdx(Math.max(0, next.length - 1));
      if (next.length > 0) setSessionDone(true);
    }
    if (!answerSeen) setTypedAnswer("");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dir]);
  useEffect(() => {
    if (pendingTypeMode === null) return;
    setTypeMode(pendingTypeMode);
    setPendingTypeMode(null);
  // Apply on the NEXT card (or the checkpoint), never on the one it was asked on.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardSlot, sessionDone]);
  const toggleTypeMode = () => {
    const target = pendingTypeMode === null ? !typeMode : !pendingTypeMode;
    if (answerSeen && !sessionDone) {
      // Pressing again before the next card cancels the pending switch.
      setPendingTypeMode(target === typeMode ? null : target);
      return;
    }
    setPendingTypeMode(null);
    setTypeMode(target);
    setTypedAnswer("");
    setTypeResult(null);
    setFlipped(false);
  };

  const tutorCard = useMemo(() => {
    // After the last card of a block the checkpoint replaces it on screen.
    // Off Cards there is no card on screen, Podcasts included: the set is
    // still dealt behind it, and that hidden card must not reach the tutor
    // as "Card on screen" while the question is about an episode.
    if (mode !== "study" || !card || sessionDone) return null;
    return {
      ...card,
      answered: answerSeen,
      // An answer marked wrong and then accepted on review counts as right:
      // the tutor is told so, not that it is still wrong.
      ...(typeResult ? { result: disputeAccepted && typeResult !== "revealed" ? "accepted" : typeResult } : null),
      ...(typeResult && typeResult !== "revealed" && typedAnswer.trim()
        ? { typed: typedAnswer.trim() }
        : null),
    };
  }, [mode, card, sessionDone, answerSeen, typeResult, typedAnswer, disputeAccepted]);
  const flip = useCallback(() => setFlipped(f => !f), []);

  // Auto-speak French when a French side becomes visible. Keyed on the card's
  // slot, not the card object: a deck patch makes a new object for the same
  // card, and the last card turns back to its front behind the checkpoint.
  const cardForSpeechRef = useRef(card);
  cardForSpeechRef.current = card;
  useEffect(() => {
    const c = cardForSpeechRef.current;
    if (!autoSpeak || !c || mode !== "study" || sessionDone) return;
    const isFrenchVisible =
      (c.shownDir === "fr" && !flipped) || (c.shownDir === "en" && flipped);
    if (isFrenchVisible) {
      // Slight delay so the speech starts after the flip animation
      const t = setTimeout(() => speakFrench(sayAnswer(spokenSide(c))), 200);
      return () => clearTimeout(t);
    }
  }, [autoSpeak, cardSlot, flipped, mode, sessionDone, sayAnswer]);

  // Speak French manually (button handler)
  // A press of the speaker button on a browser with no voice for the language
  // used to do nothing at all: now the card says why.
  const [noVoice, setNoVoice] = useState(false);
  useEffect(() => { setNoVoice(false); }, [course.id]);
  const speakAloud = useCallback((text) => {
    speakFrench(text).then((spoke) => { if (spoke === null) setNoVoice(true); });
  }, []);
  const speakCard = useCallback(() => {
    if (card) speakAloud(sayAnswer(spokenSide(card)));
  }, [card, sayAnswer, speakAloud]);

  // Speak any specific text (used for "tap a word to hear it")
  const speakText = speakAloud;

  // ── PRONUNCIATION RECORDING ─────────────────────────────────────────
  const startRecording = async () => {
    if (!STT_AVAILABLE || !card) return;
    stopSpeaking(); // don't let TTS bleed into the mic
    setPronResult(null);
    setPronError("");
    try {
      const recorder = new WavRecorder();
      await recorder.start();
      recorderRef.current = recorder;
      setRecState("recording");
      // Auto-stop after 10 seconds to prevent runaway recordings
      recordingTimerRef.current = setTimeout(() => {
        if (recorderRef.current && recorderRef.current.recording) {
          stopRecording();
        }
      }, 10000);
    } catch (e) {
      console.error("Recording failed to start:", e);
      setPronError(e.message || "Could not access microphone");
      setRecState("error");
    }
  };

  const stopRecording = async () => {
    if (!recorderRef.current || !recorderRef.current.recording) return;
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setRecState("processing");
    try {
      const blob = await recorderRef.current.stop();
      recorderRef.current = null;
      if (!blob) {
        setPronError("Recording was empty. Try holding the mic button while speaking.");
        setRecState("error");
        return;
      }
      // For production-style grammar cards (front contains "→", e.g.
      // "vivre (présent) → il/elle"), the back holds the answer the user
      // is supposed to say ("il vit"). For everything else (vocab,
      // expressions), the front IS the French word being practiced.
      const refText = card.f.includes("→") ? card.b : card.f;
      const result = await assessPronunciation(blob, refText);
      if (result.error) {
        setPronError(result.error);
        setRecState("error");
      } else {
        setPronResult(result);
        setRecState("result");
      }
    } catch (e) {
      console.error("Assessment failed:", e);
      setPronError(e.message || "Assessment failed");
      setRecState("error");
    }
  };

  const cancelRecording = () => {
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.recording) {
      recorderRef.current.stop().catch(() => {});
      recorderRef.current = null;
    }
    setRecState("idle");
    setPronResult(null);
    setPronError("");
  };

  // Auto-focus study input when entering type mode, advancing cards, or
  // flipping back to the front. When a type result is shown, blur focus so
  // keyboard shortcuts (Space, arrows) reach the window handler instead of
  // being captured by buttons. When peeking at the back of the card mid-type,
  // leave focus alone so the back is actually readable.
  useEffect(() => {
    if (typeMode && mode === "study") {
      if (!typeResult && !flipped) {
        setTimeout(() => studyInputRef.current?.focus(), 50);
      } else if (typeResult) {
        // Result is showing — blur any focused button so Space/arrows
        // go to the window keydown handler, not the button
        if (document.activeElement && document.activeElement.tagName === "BUTTON") {
          document.activeElement.blur();
        }
      }
    }
  }, [typeMode, idx, typeResult, mode, flipped]);


  // Answer handling: update progress + spaced-repetition state.
  //
  // Two parallel updates per answer:
  //   1. card_progress (legacy score/seen/got) — read only by the admin users
  //      page's Studied and Mastered columns (api/admin-users.js). The Stats
  //      page does not read it.
  //   2. user_cards spaced-rep fields (box, next_due_at, lapses) — drives
  //      session selection on the next deck build.
  //
  // Wrong answers also re-queue the card later in the same session so the
  // user gets another shot before the session ends.
  // Saving an answer, visibly. The write to user_cards used to be
  // fire-and-forget with its error sent to the console: the screen moved on as
  // if it had saved, and a reload brought the card back with the answer gone.
  // Now a failed write is kept and retried, with backoff, and the student is
  // told while any answer is unsaved.
  //
  // Each write is kept under a key, and a newer write under the same key
  // replaces an older one waiting to be retried. A schedule's key is the card
  // AND the way round it was asked — keyed by the card alone, a French-side
  // answer waiting to be retried was replaced by an English-side answer to the
  // same card, and lost. An answer's record is keyed by its own id. `answer`
  // groups an answer's writes, so the notice counts answers, not writes.
  const unsavedRef = useRef(new Map()); // key -> { answer, send, failed }
  const [unsavedCount, setUnsavedCount] = useState(0);
  const retryTimerRef = useRef(null);
  const retryDelayRef = useRef(3000);
  const countFailed = () =>
    setUnsavedCount(new Set([...unsavedRef.current.values()].filter((e) => e.failed).map((e) => e.answer)).size);
  const attemptSave = async (key, entry) => {
    const { error } = await entry.send();
    if (unsavedRef.current.get(key) !== entry) return; // superseded by a newer write
    if (error) {
      console.error("Saving an answer failed:", key, error);
      entry.failed = true;
      countFailed();
      if (!retryTimerRef.current) {
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null;
          retryDelayRef.current = Math.min(retryDelayRef.current * 2, 60000);
          for (const [k, e] of unsavedRef.current) attemptSave(k, e);
        }, retryDelayRef.current);
      }
    } else {
      unsavedRef.current.delete(key);
      if (unsavedRef.current.size === 0) retryDelayRef.current = 3000;
      countFailed();
    }
  };
  // An answer's record. Before migration_013 the database has no columns for
  // the settings it was scheduled with: the answer is saved without them
  // rather than not at all, and after the first refusal they aren't sent again
  // that study day.
  const reviewExtrasOffRef = useRef(null);
  const saveReviewRow = async (row) => {
    if (reviewExtrasOffRef.current !== localISODate()) {
      const res = await supabase.from(tbl("card_reviews")).upsert(row, { onConflict: "id" });
      if (!missingColumn(res.error)) return res;
      reviewExtrasOffRef.current = localISODate();
    }
    return supabase.from(tbl("card_reviews")).upsert(withoutExtras(row), { onConflict: "id" });
  };
  // `send` makes a fresh request each time: a retry sends it again.
  const save = (key, answer, send) => {
    const entry = { answer, send, failed: false };
    unsavedRef.current.set(key, entry);
    attemptSave(key, entry);
  };
  // Leaving with answers unsaved asks first.
  useEffect(() => {
    if (!unsavedCount) return;
    const onLeave = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [unsavedCount]);
  // Leaving the page (another language, signing out) takes this component
  // away and with it the retry timer, so every answer still waiting gets one
  // last try on its way out, and the student is asked first.
  useEffect(() => () => {
    clearTimeout(retryTimerRef.current);
    for (const e of unsavedRef.current.values()) if (e.failed) { try { e.send(); } catch { /* nothing more to do */ } }
  }, []);
  const confirmLeaveUnsaved = () => unsavedRef.current.size === 0 ||
    window.confirm("Some answers are not saved yet. The app will try once more as you leave, but they can be lost if you are offline. Leave anyway?");
  const onSignOut = () => { if (confirmLeaveUnsaved()) rawSignOut?.(); };
  const onCourse = rawOnCourse ? (id) => { if (confirmLeaveUnsaved()) rawOnCourse(id); } : undefined;

  // What "Mark for review" did to the card it was pressed on, shown beside the
  // counter for a few seconds. The card moves on at once, so without this
  // nothing on screen said the press had worked.
  const [reviewMark, setReviewMark] = useState(null);
  const reviewMarkTimerRef = useRef(null);
  useEffect(() => () => clearTimeout(reviewMarkTimerRef.current), []);
  // Under a card, the message stays until that card is checked (see the well
  // under the card); only the end-of-set screen's goes after a few seconds.
  useEffect(() => {
    if (reviewMark && !sessionDone) clearTimeout(reviewMarkTimerRef.current);
  }, [reviewMark, sessionDone]);

  // Returns the schedule written for the way round shown, or null when the
  // answer wasn't counted (a retry, or a card already answered today).
  // Today in the study calendar: the streak's day, once per day.
  const markStudyDay = () => {
    // Record today's review date for streak tracking.
    // Write to Supabase (persists across devices) and update local state so
    // the streak UI reflects it immediately without a refetch.
    const todayISO = localISODate();
    if (!reviewDates.has(todayISO)) {
      setReviewDates(prev => {
        const next = new Set(prev);
        next.add(todayISO);
        return next;
      });
      // Saved like each answer: tried again until it goes through, and counted
      // in the "not saved yet" notice, since the day is added above before it
      // is saved. upsert with ignoreDuplicates is idempotent against the
      // (user_id, review_date) primary key, so a repeat is a no-op server-side.
      save(`day:${todayISO}`, `day:${todayISO}`, () =>
        supabase
          .from(tbl("user_review_dates"))
          .upsert(
            { user_id: user.id, review_date: todayISO },
            { onConflict: "user_id,review_date", ignoreDuplicates: true }
          )
      );
    }
  };

  // ── A lesson's test: its flashcards (lib/lessonTest.js) ──
  // Asked on the test page itself, marked as Cards marks them
  // (markTypedAnswer), and kept as practice, as the test's rules say: the
  // answer is recorded and changes no schedule. The status check wants every
  // answer to come from a set dealt that day, so the cards asked are recorded
  // as one (`deal`), as Cards records each set it deals.
  const testCards = {
    promptOf: (c, dir) => ({
      // The question as the review of an answer quotes it (shownPrompt).
      ...facesOf({ ...c, shownDir: dir }),
      instruction: dir === "fr" ? cardInstructionFor(c) : null,
      // As answerLang says on Cards (defined further down, past the page's
      // own return): a drill's answer is in the course's language.
      lang: dir === "en" || String(c.f || "").includes("→") ? course.language : "English",
    }),
    mark: (c, dir, typed) => {
      const result = markTypedAnswer({ ...c, shownDir: dir }, typed);
      return { result, got: typedGotIt(result) };
    },
    // "My answer should be accepted", as on Cards (submitFeedback and
    // forceAcceptAnswer): Claude judges the answer, and an accepted one is
    // kept as one of the card's answers from now on. `force` is Accept anyway.
    // Resolves to the server's reply ({ verdict, reasoning, kept }), or throws
    // with a plain sentence.
    dispute: async (c, dir, typed, force = false) => {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/review-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}`, ...keyHeaders(user?.id) },
        body: JSON.stringify({
          card_id: c.id, direction: dir, french: c.f, english: c.b,
          user_answer: typed, expected_answer: dir === "fr" ? c.b : c.f,
          ...(force ? { force: true } : { drill: dir === "fr" && String(c.f || "").includes("→") && (isConjugationDrill(c.f) || !!lessonIdOf(c)) }),
          ...(spanish ? { course: "es" } : {}),
        }),
      });
      const text = await res.text();
      let data = null;
      try { data = JSON.parse(text); } catch { data = null; }
      if (!res.ok) throw new Error(data?.error || `The server answered ${res.status}. Try again.`);
      const verdict = force ? "accept" : data?.verdict;
      if (verdict === "accept") {
        const key = `${c.id}:${dir}`;
        setAlternates((prev) => ({ ...prev, [key]: [...(prev[key] || []), typed] }));
      }
      return { ...(data || {}), verdict };
    },
    deal: (lessonId, started, cards, keys) => {
      const dealt = testSession(cards, keys);
      if (!dealt.queue.length) return;
      recordDeal({ kind: "new", scope: dealScopeOf(`${setKeyOf("all", lessonId, "all")}|test:${started}`, switchSig), direction: dirRef.current, slots: dealt.queue.length, dealt });
      // When each card was last answered in any way, practice included, both
      // ways round: a test answer is scored from then (record, below).
      const ids = [...new Set(keys.map((k) => Number(String(k).split(":")[0])))].filter(Number.isFinite);
      testSeenRef.current = { started, map: null };
      if (!ids.length || !user?.id) return;
      supabase.from(tbl("card_reviews")).select("card_id, direction, answered_at").eq("user_id", user.id).in("card_id", ids)
        .order("answered_at", { ascending: false }).limit(5000)
        .then(({ data, error }) => {
          if (error || testSeenRef.current.started !== started) return;
          const map = new Map();
          for (const r of data || []) {
            const k = `${r.card_id}:${r.direction === "en" ? "en" : "fr"}`;
            if (!map.has(k)) map.set(k, Date.parse(r.answered_at));
          }
          testSeenRef.current = { started, map };
        }, () => {});
    },
    // A card answered in the test counts as a review, as on Cards (owner,
    // 2026-11-29: "Test card answers count as normal reviews"), with two
    // rules so that a test can't be crammed for:
    //   - FSRS measures the gap from the card's last answer of any kind,
    //     practice included (a lesson gone through again just before the
    //     test is a practice the schedule never saw);
    //   - a card already answered today, either way round, stays practice, as
    //     the app counts one answer a card a day (and a word one way a day).
    // Until those last answers are read, or if they can't be, the answer is
    // practice, as every test answer was before.
    record: (lessonId, c, dir, got) => {
      const prev = progress[c.id] || { score:0, seen:0, got:0 };
      updateCard(c.id, { score: Math.max(0, Math.min(5, prev.score + (got?1:-1))), seen: prev.seen + 1, got: prev.got + (got?1:0) });
      if (c.row_id != null && user?.id) {
        const at = Date.now();
        const card = { ...c, shownDir: dir };
        const seen = testSeenRef.current;
        const lastOf = (d) => {
          let t = seen.map?.get(`${c.row_id}:${d}`) ?? NaN;
          for (const r of answersHereRef.current.values()) {
            if (r.card_id !== c.row_id || (r.direction === "en" ? "en" : "fr") !== d) continue;
            const x = Date.parse(r.answered_at);
            if (!(x <= t)) t = x;
          }
          return t;
        };
        const today = (t) => Number.isFinite(t) && reviewedToday(new Date(t).toISOString(), new Date(at));
        const counts = !!seen.map && countsAnswer(sideOf(card, dir), {}, at) && !directionsOf(card).some((d) => today(lastOf(d)));
        let sr = null, before = null, sched;
        const reviewId = newReviewId();
        knownReviewIdsRef.current.add(reviewId);
        if (counts) {
          const side = sideOf(card, dir);
          const seenAt = lastOf(dir);
          const lastReview = Date.parse(side.last_review ?? "");
          const fromSeen = (side.fsrs_state ?? 0) !== 0 && Number.isFinite(seenAt) && (!Number.isFinite(lastReview) || seenAt > lastReview + 1000);
          const asSeen = fromSeen ? { ...card, ...sideColumns({ ...side, last_review: new Date(seenAt).toISOString() }, dir) } : card;
          sched = got && masteredRef.current.has(lessonIdOf(card)) ? withTarget(PASSED_TARGET) : undefined;
          sr = applyAnswer(asSeen, got, at, dir, sched);
          before = sideColumns(sideOf(asSeen, dir), dir);
          setDeck((prevDeck) => prevDeck.map((x) => (x.row_id === card.row_id ? { ...x, ...sr } : x)));
          patchDeckCard(card.row_id, sr);
          save(`card:${itemKey(card)}`, reviewId, () => supabase.from(tbl("user_cards")).update(sr).eq("id", card.row_id));
        }
        const row = reviewRow({
          id: reviewId, userId: user.id, cardId: c.row_id, dir, got, before, after: before ? sr : null, at,
          settings: before ? settingsInUse(sched) : null, timeZone: before ? browserTimeZone() : null,
        });
        save(`review:${reviewId}`, reviewId, () => saveReviewRow(row));
        keepAnswerHere(row);
      }
      markStudyDay();
      const k = `${c.row_id ?? c.id}:${dir}`;
      saveLessonTests((all) => {
        const t = all[lessonId]?.test;
        const next = withCardAnswer(t, k, got);
        return next === t ? all : { ...all, [lessonId]: { ...all[lessonId], test: next } };
      });
    },
  };

  const answer = (got, source = "flip") => {
    if (!card) return null;
    // Once the queue is worked out the last card stays on screen behind the
    // completion panel. Grading it again would write a second FSRS review for
    // a card that was answered once, so the session end is a hard stop.
    if (sessionDone) return null;
    setReviewMark(null);
    // Whether this answer empties the queue. Read BEFORE the wrong-answer
    // splice below, which grows the deck by one and would hide the end.
    const wasLastCard = idx >= deck.length - 1;
    // The class banner has said its piece once a card is answered. Left up, it
    // kept 42px from the card on every card after — on a short window, the
    // difference between a card that fits and one whose contents overlap.
    if (cahier.arrived) cahier.dismissArrived();
    const prev = progress[card.id] || { score:0, seen:0, got:0 };
    const newProg = {
      score: Math.max(0, Math.min(5, prev.score + (got?1:-1))),
      seen: prev.seen + 1,
      got: prev.got + (got?1:0),
    };
    // NOT awaited. updateCard writes local state synchronously and only the
    // Supabase upsert is async, so awaiting it held the whole advance —
    // including setIdx below — behind a network round trip. The card sat
    // there for exactly as long as the write took. The other two writes in
    // this function were already fire-and-forget; this one was the outlier.
    // updateCard logs its own failures and never throws.
    updateCard(card.id, newProg);

    // Spaced-repetition update — the FIRST answer of the day, and since
    // 2026-10-14 the retry after a miss counted today (countsAnswer, and
    // nextCard in lib/spacedRepetition.js for FSRS's same-day rule). Anything
    // else shown again the same day is still graded on screen, but FSRS
    // already has today's answer for it.
    //
    // Optimistic local deck patch first so the in-memory card carries today's
    // last_review into its retry; DB update is fire-and-forget (errors
    // logged, not surfaced).
    //
    // A card answered again with Previous card is a CORRECTION, not a second
    // review: if its first answer in this block was the one recorded, the new
    // grade replaces it, recomputed from the card's state before that answer.
    // Without this, a mistaken Got It stood — the day's answer was already in,
    // so the corrected Again was shown and never recorded. A counted retry
    // answered again is corrected the same way.
    //
    // Everything here is for the way round the card was SHOWN: "la pomme → ?"
    // is recorded to the French-side state and "apple → ?" to the English-side
    // one, and the other is never touched. applyAnswer returns only the shown
    // direction's columns, so patching every entry for this card with them is
    // right even when the block holds it both ways.
    //
    // A lesson gone through again is practice, and never counted
    // (practiceSession): its answers are recorded and change no schedule.
    const cardDir = card.shownDir ?? "fr";
    const slotKey = slotKeyOf(card);
    const earlier = blockAnswersRef.current.get(slotKey);
    const isCorrection = !!earlier;
    const practice = card._bucket === "practice";
    const answeredAt = Date.now();
    // A Mastered lesson's card got right is scheduled at the lower target, so
    // it comes back later; one got wrong as always (lib/lessonTest.js).
    const sched = got && masteredRef.current.has(lessonIdOf(card)) ? withTarget(PASSED_TARGET) : undefined;
    let recordsReview = false;
    let sr = null;
    if (isCorrection) {
      if (earlier.before && earlier.got !== got) {
        sr = applyAnswer({ ...card, ...earlier.before }, got, answeredAt, cardDir, sched);
      }
    } else {
      recordsReview = !practice && countsAnswer(sideOf(card, cardDir), { retry: !!card._retry }, answeredAt);
      if (recordsReview) sr = applyAnswer(card, got, answeredAt, cardDir, sched);
    }
    if (practice) practicedIn(deckSig).add(card.row_id ?? card.id);
    lastAnsweredRef.current = card.row_id ?? card.id;
    const before = isCorrection ? earlier.before : recordsReview ? sideColumns(sideOf(card, cardDir), cardDir) : null;
    const reviewId = isCorrection ? earlier.reviewId : newReviewId();
    knownReviewIdsRef.current.add(reviewId);
    blockAnswersRef.current.set(slotKey, { before, got, reviewId });
    if (sr) {
      setDeck(prev => prev.map(c =>
        c.row_id === card.row_id ? { ...c, ...sr } : c
      ));
      // And the deck the next block is built from — see patch() in useUserDeck.
      patchDeckCard(card.row_id, sr);
      if (card.row_id != null) {
        save(`card:${itemKey(card)}`, reviewId, () => supabase.from(tbl("user_cards")).update(sr).eq("id", card.row_id));
      }
    }
    // The first answer inside a lesson switches it on for Cards: the class has
    // reached it (lib/lessonChoice.js). Only the first, so a student who
    // switches it off again is not overruled by studying it.
    if (recordsReview && lessonFilter !== "all" && lessonIdOf(card) === lessonFilter &&
        !lessonsStarted.has(lessonFilter) && lessonChoicesRef.current[lessonFilter] !== true) {
      setLessonChoice(lessonFilter, true);
    }
    // The record of the answer: every answer, counted or not. A correction
    // rewrites the same record, and only if the grade changed.
    if (card.row_id != null && user?.id && (!isCorrection || earlier.got !== got)) {
      const row = reviewRow({
        id: reviewId, userId: user.id, cardId: card.row_id, dir: cardDir, got,
        before, after: before ? sr : null, at: answeredAt,
        settings: before ? settingsInUse(sched) : null, timeZone: before ? browserTimeZone() : null,
      });
      save(`review:${reviewId}`, reviewId, () => saveReviewRow(row));
      // Kept here too, for the Stats page while the record is on its way to
      // the database. A correction rewrites it under the same id.
      keepAnswerHere(row);
    }
    markStudyDay();
    // Accuracy counts typed answers only — those are verifiable, and a
    // flip-mode "got it" is self-reported. `answered` counts both, so the
    // end of a flip-only session still has something true to report.
    // A correction changes the block's count of right answers, never its count
    // of answers: the checkpoint's "50 answers" is the block's own length.
    // "Right first time" is about first answers: a counted retry isn't one.
    // In a lesson gone through again, where nothing counts, it is each card's
    // first answer in the set.
    const recordedBefore = isCorrection && !card._retry && (practice || !!earlier.before);
    const firstAnswer = (practice ? !isCorrection : recordsReview) && !card._retry;
    setStats(s => ({
      ...s,
      answered: s.answered + (isCorrection ? 0 : 1),
      firstAnswered: s.firstAnswered + (firstAnswer ? 1 : 0),
      firstGot: s.firstGot + (firstAnswer && got ? 1 : 0)
        + (recordedBefore ? (got ? 1 : 0) - (earlier.got ? 1 : 0) : 0),
    }));
    // Wrong answers: the card comes back RE_QUEUE_OFFSET cards later, INSIDE
    // the block — added on top while the block is shorter than the set size,
    // otherwise taking the place of the block's last unseen card (see
    // placeRetry). The block never grows past the set size. Splice runs after
    // setDeck above so we use the post-SR-patch deck.
    if (!got && !(isCorrection && earlier.got === false)) {
      setDeck(prev =>
        // A correction to a miss gets a retry only if the card has none coming.
        prev.slice(idx + 1).some((c) => c._retry && itemKey(c) === itemKey(card))
          ? prev
          : placeRetry(prev, idx, { ...card, ...(sr || {}), _rid: Math.random().toString(36).slice(2) }, RE_QUEUE_OFFSET, setSizeRef.current)
      );
    }
    // A miss changed to right: its retry is taken back out, and the card that
    // retry pushed out of the block goes back in. See withdrawRetry.
    if (got && isCorrection && earlier.got === false) {
      setDeck(prev => withdrawRetry(prev, idx, itemKey(card)));
    }

    // Skip the un-flip animation — snap instantly to the next card's front
    skipFlipAnim.current = true;
    setFlipped(false);
    setTypeResult(null);
    setTypedAnswer("");
    disputeRef.current = null; setFeedbackState(null); setFeedbackVerdict(null); whyRef.current = null; setCardWhy(null);
    // Cap at last index. A miss on the last card adds nothing after it (a
    // retry needs a card between), so the last card stays put, and `sessionDone` below is
    // what turns that into a visible end — the clamp alone can't, since idx
    // reads the same before and after the last card is answered.
    setIdx(i => Math.min(i + 1, deck.length - 1));
    // Any answer to the last card ends the block. A miss there has no room
    // for a retry; it is due again tomorrow, first in that day's block.
    if (wasLastCard) setSessionDone(true);
    // Re-enable the flip animation on the next frame
    requestAnimationFrame(() => { skipFlipAnim.current = false; });
    return sr;
  };

  // "Mark for review": a typed answer the app accepted, recorded as a miss
  // instead. Says when the card comes back: later in this set when there is
  // room for a retry (see placeRetry), otherwise the day it is next due.
  const markForReview = () => {
    if (!card || sessionDone) return;
    const dir = card.shownDir ?? "fr";
    const key = itemKey(card);
    // The same test answer() makes: a miss already recorded in this set gets
    // no second retry.
    const missedBefore = blockAnswersRef.current.get(slotKeyOf(card))?.got === false;
    const comesBackInSet =
      deck.slice(idx + 1).some((c) => c._retry && itemKey(c) === key) ||
      (!missedBefore && placeRetry(deck, idx, card, RE_QUEUE_OFFSET, setSizeRef.current) !== deck);
    const sr = answer(false, "typed");
    let when = "later in this set";
    if (!comesBackInSet) {
      const due = Date.parse((sr ? sr[dir === "en" ? "en_next_due_at" : "next_due_at"] : null) ?? sideOf(card, dir).next_due_at);
      const now = new Date();
      const tomorrowEnds = endOfLocalDay(new Date(endOfLocalDay(now) + 1));
      when = !Number.isFinite(due) || due <= endOfLocalDay(now) ? "in your next set"
        : due <= tomorrowEnds ? "tomorrow"
        : `on ${new Date(`${localISODate(new Date(due))}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}`;
    }
    // No card name: the student has just pressed the button on it, and a long
    // front ran the message off the top bar on a narrow window.
    setReviewMark(`Marked for review: counted as wrong, back ${when}`);
    clearTimeout(reviewMarkTimerRef.current);
    reviewMarkTimerRef.current = setTimeout(() => setReviewMark(null), 6000);
  };

  // Submit typed answer
  // The verdict on `typed`, an answer to card `card` shown `card.shownDir` up:
  // "correct", "close", "wrongAccent", "wrongArticle" or "wrong". Cards and a
  // lesson's test (LessonTestPage) mark with it, so both mark alike.
  const markTypedAnswer = (card, typedAnswer) => {
    const correctText = card.shownDir === "fr" ? card.b : card.f;
    const altKey = `${card.id}:${card.shownDir}`;
    // A French-answered drill ("vivre → je", "relatif → adverbe") is marked
    // exactly; see matchAnswer. An "il/elle" drill takes either pronoun, and
    // a subjunctive is right with or without its que.
    // Only a real drill or a lesson card: a leftover rule card with an arrow
    // ("si + imparfait → conditionnel") has English prose for an answer.
    // The tutor's grammar cards too ("Il pleut. → bien que"), which have a
    // French answer by design (code check 2026-11-07, no. 12).
    const drill = card.shownDir === "fr" && String(card.f || "").includes("→") &&
      (isConjugationDrill(card.f) || !!lessonIdOf(card) || card.source === "tutor-chat");
    const extraAlts = [
      // The student's own accepted answers, less any the owner marked wrong,
      // plus every answer the owner accepted for this card.
      ...cardAlternates(alternates[altKey], decided.cards, card),
      ...(drill ? drillAlternates(card.f, card.b) : []),
      // The lesson's current answer, which a deck synced before a lesson
      // widened it doesn't have on its row.
      ...(card.shownDir === "fr" ? [lessonBackFor(card)].filter(Boolean) : []),
      // Other right answers the lesson lists without showing them on the card.
      ...lessonAlsoRight(card, card.shownDir === "fr" ? "en" : "fr"),
    ];
    // Spanish typed: estadounidense and americano answer for each other
    // (owner, 2026-11-29; src/lib/spanishSameWords.js).
    // And in both languages, every other word the deck has for the English on
    // screen (src/lib/sharedEnglish.js).
    if (card.shownDir === "en") extraAlts.push(...shared.othersFor(card).map((o) => o.f));
    if (spanish && card.shownDir === "en") extraAlts.push(...withSameWords([correctText, ...extraAlts]));
    // English typed for a word or phrase whose French has no comma: the
    // answer's commas separate meanings (see matchAnswer). A grammar card
    // too, when its French is a few words and its answer a ";" list: "en même
    // temps" = "at the same time; meanwhile" refused "at the same time"
    // (feedback #44, the owner, 2026-10-14). A rule's prose answer stays whole.
    const frShown = stripParens(card.f) || "";
    const meaningList = isTwoWay(card) ||
      (/;/.test(String(card.b || "")) && frShown.trim().split(/\s+/).length <= 4);
    const meanings = card.shownDir === "fr" && !drill && meaningList && hasMeaningList(frShown);
    // In Spanish, which leading words are articles depends on the answer's
    // language and the kind of card (see matchAnswer).
    const articles = !spanish ? "fr"
      : card.shownDir === "fr" ? "en"
      : card.cat === "vocab" ? "es" : "none";
    // Spanish answers have their accents checked: a drill's and any card's
    // asked English side up (owner, 2026-10-22).
    const accents = spanish && (card.shownDir === "en" || drill);
    // And on a Spanish card the irregular verb forms, numbers and months are
    // marked exactly, whichever side is typed (owner, 2026-10-25; see
    // matchAnswer).
    const exactWords = !spanish ? null : card.shownDir === "en" ? SPANISH_EXACT : ENGLISH_EXACT;
    // A lesson about pronouns has them marked exactly, both ways round.
    const pronouns = !spanish && !drill && exactPronouns(card) ? (card.shownDir === "fr" ? "en" : "fr") : null;
    // A lesson whose French must be exact (La négation) marks French typed
    // as a drill is marked.
    const exact = drill || (!spanish && card.shownDir === "en" && exactFrench(card));
    const result = matchAnswer(typedAnswer, correctText, extraAlts, { exact, meanings, articles, accents, exactWords, pronouns });
    return result.match ? (result.close ? "close" : "correct")
      : result.wrongAccent ? "wrongAccent"
      : result.wrongArticle ? "wrongArticle"
      : "wrong";
  };
  const submitTyped = () => {
    if (!card || !typedAnswer.trim()) return;
    setTypeResult(markTypedAnswer(card, typedAnswer));
    setFlipped(true);
  };

  // Give up: reveal the answer without typing. Still counts as wrong for
  // scoring (user couldn't recall it), but displayed neutrally — not framed
  // as "you typed the wrong answer", since no answer was typed.
  const giveUpTyped = () => {
    if (!card) return;
    setTypeResult("revealed");
    setFlipped(true);
  };

  const goBack = () => {
    if (idx === 0) return;
    setReviewMark(null);
    // Stepping back puts an answerable card on screen again, so the session
    // is no longer over.
    setSessionDone(false);
    skipFlipAnim.current = true;
    setFlipped(false);
    setIdx(i => Math.max(0, i-1));
    setTypedAnswer("");
    setTypeResult(null);
    disputeRef.current = null; setFeedbackState(null); setFeedbackVerdict(null); whyRef.current = null; setCardWhy(null);
    requestAnimationFrame(() => { skipFlipAnim.current = false; });
  };

  const resetSession = () => {
    setIdx(0);
    // Clear the deck so the userCards refetch below takes the full-rebuild
    // branch instead of patching the now-stale in-memory session in place.
    // Without this, "New Session" would re-show the cards you just finished
    // (patched but still in old order) until the next filter change.
    setDeck([]);
    currentCardIdRef.current = null;
    setFlipped(false);
    setStats({ answered:0, firstAnswered:0, firstGot:0 });
    setSessionDone(false);
    setTypedAnswer("");
    setTypeResult(null);
    disputeRef.current = null; setFeedbackState(null); setFeedbackVerdict(null); whyRef.current = null; setCardWhy(null);
    // Refetch user_cards so the new session sees fresh box / next_due_at
    // values written by the previous session's answer() updates.
    reloadDeck();
  };

  // Continue, from the checkpoint: deal the next block from the deck already in
  // memory, which carries every answer just given. resetSession refetches
  // instead, and a refetch can land before the last answers' writes do.
  const startNextBlock = () => {
    setIdx(0);
    setDeck([]);
    currentCardIdRef.current = null;
    setFlipped(false);
    setStats({ answered:0, firstAnswered:0, firstGot:0 });
    setSessionDone(false);
    setTypedAnswer("");
    setTypeResult(null);
    disputeRef.current = null; setFeedbackState(null); setFeedbackVerdict(null); whyRef.current = null; setCardWhy(null);
    setBlockSeq(n => n + 1);
    // Dealt from the deck in memory, which has every answer given here; if
    // any were given elsewhere meanwhile, the deck is read again and the new
    // block dealt again from it.
    checkElsewhere();
  };

  // "Go through the lesson again", from the checkpoint of a lesson with
  // nothing left in it: every card of it, from the top (practiceSession).
  const goThroughAgain = () => {
    practiceFreshRef.current = true;
    startNextBlock();
  };

  // Leaving a lesson's finished set for another page (Stats, the Lessons page,
  // Exercises) deals the lesson's next set, so that one is waiting on the way
  // back (the owner, 2026-10-27: "should reload automatically when you
  // navigate away from the lesson"). Going to another lesson or to Cards does
  // the same in the deck-build effect, which doesn't bring a finished lesson
  // set back.
  useEffect(() => {
    if (mode !== "study" && sessionDone && lessonFilter !== "all") startNextBlock();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Keyboard shortcuts (study mode). Uses refs so the handler always
  // calls the latest version of each function without needing them in
  // the useEffect dependency array. Works in both flip mode and type
  // mode — in type mode it only fires when the input isn't focused
  // (e.g. after a result is shown and Again/Got It buttons are visible).
  const flipRef = useRef(flip);
  const answerRef = useRef(answer);
  useEffect(() => { flipRef.current = flip; }, [flip]);
  useEffect(() => { answerRef.current = answer; });

  // Anything layered over the study view. While one of these is up the card
  // is not what the keyboard is addressing: pressing Enter to submit in a
  // modal, or after clicking anywhere in the tutor that isn't its textarea,
  // used to fall through and grade the card behind it as "Got It" — a real
  // FSRS review, written for a card the user never saw an answer for.
  // Checking the event target for INPUT/TEXTAREA isn't enough; most of a
  // panel is neither.
  //
  // The tutor is the exception when it sits BESIDE the card rather than over
  // it. It is built for studying with it open — it follows you from card to
  // card — and treating it as an overlay left Space, Enter and the arrows dead
  // the whole time. Beside the card it only takes the keyboard while it is
  // what you are using: focus inside it, or your last click was in it (the
  // inert-click case above, where focus falls to the body).
  //
  // So are the lesson notes. They counted as an overlay wherever they sat, so
  // studying a lesson with its notes open beside the card left Enter, Space
  // and the arrows dead: after a typed answer the only way on was to click
  // Continue. The notes have nothing to type into, so beside the card they
  // take a key only when it is pressed on one of their own buttons, reached
  // with Tab. Not a clicked one: Chrome leaves focus on a tab you click, and
  // that held the keys the same way. (Nor :focus-visible, which Chrome turns
  // on for a clicked button at the very keypress being asked about.)
  const sidebarWidth = phone ? 0 : sidebarMin ? SIDEBAR_MIN_WIDTH : SIDEBAR_WIDTH;
  const roomToReflow = (panelWidth, floor = MIN_REFLOW_CONTENT) =>
    winWidth - sidebarWidth - panelWidth >= floor;
  const chatReflow = showChat && roomToReflow(CHAT_PANEL_WIDTH);
  const lessonReflow = showLessonPanel && roomToReflow(LESSON_PANEL_WIDTH);
  // On a window too narrow for the notes to sit beside the cards, they cover
  // the page under a dim, and the "Lesson notes" button with it. A copy of
  // the button sits on the original, above the dim, so pressing it closes the
  // notes there too.
  const lessonToggleRef = useRef(null);
  const [lessonToggleBox, setLessonToggleBox] = useState(null);
  const notesOver = showLessonPanel && !lessonReflow;
  useEffect(() => {
    if (!notesOver) { setLessonToggleBox(null); return; }
    const measure = () => {
      const r = lessonToggleRef.current?.getBoundingClientRect();
      setLessonToggleBox(r && r.width ? { left: r.left, top: r.top, minWidth: r.width } : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [notesOver, sidebarMin]);
  const overlayOpen =
    (showChat && !chatReflow) || showFeedback || showUpload || showKeyModal ||
    (showLessonPanel && !lessonReflow) ||
    showProfileMenu || showFeedbackModal || showUsersModal || editingCard != null;
  const pointerInTutorRef = useRef(false);
  useEffect(() => {
    // click as well as pointerdown: a click from the keyboard or assistive
    // tech arrives with no pointer event in front of it.
    const onDown = (e) => {
      pointerInTutorRef.current = !!e.target?.closest?.("[data-tutor-panel]");
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("click", onDown, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("click", onDown, true);
    };
  }, []);
  // The ✕ is a click inside the panel; closing must not leave the keys held.
  useEffect(() => { if (!showChat) pointerInTutorRef.current = false; }, [showChat]);
  const tutorHasKeyboard = () =>
    pointerInTutorRef.current || !!document.activeElement?.closest?.("[data-tutor-panel]");
  // Whether focus last moved by Tab rather than by a click.
  const tabbedRef = useRef(false);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Tab") tabbedRef.current = true; };
    const onPointer = () => { tabbedRef.current = false; };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, []);
  const notesHaveKeyboard = () =>
    tabbedRef.current && !!document.activeElement?.closest?.("[data-lesson-panel]");

  useEffect(() => {
    if (mode !== "study" || typeMode || overlayOpen || sessionDone) return;
    const handler = (e) => {
      if (!card) return;
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (tutorHasKeyboard() || notesHaveKeyboard()) return;
      if (e.key === " ") { e.preventDefault(); flipRef.current(); }
      // A card is only graded once its answer has been seen. Before that the
      // grading keys turn it over instead — they used to record Got It (or
      // Again) on a card whose answer was never on screen.
      else if (!answerSeen && (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Enter")) {
        e.preventDefault(); flipRef.current();
      }
      else if (e.key === "ArrowLeft") { e.preventDefault(); answerRef.current(false); }
      else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); answerRef.current(true); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [card, mode, typeMode, overlayOpen, sessionDone, answerSeen]);

  // In type mode, after a result is showing (input gone), Enter/Space/→
  // auto-commits the matcher's verdict and advances to the next card.
  // The matcher's verdict is the progress update — no self-report needed.
  useEffect(() => {
    if (mode !== "study" || !typeMode || !typeResult || overlayOpen || sessionDone) return;
    // One rule, one place. This was a second copy of typedGotIt's logic, so
    // the two could — and did — disagree about what counts as recall.
    const gotIt = typedRecalled;
    const handler = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (tutorHasKeyboard() || notesHaveKeyboard()) return;
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
        e.preventDefault();
        answerRef.current(gotIt, "typed");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [mode, typeMode, typeResult, typedRecalled, overlayOpen, sessionDone]);

  // Submit a feedback claim: "my answer should have been accepted"

  const submitFeedback = async () => {
    if (!card || !typedAnswer.trim()) return;
    // The result is for this card as it is now. If the student has moved on
    // when it comes back, it changes nothing on screen: see disputeRef.
    const ticket = {};
    disputeRef.current = ticket;
    const key = `${card.id}:${card.shownDir}`;
    const typed = typedAnswer;
    setFeedbackState("submitting");
    setFeedbackErrMsg("");
    setFeedbackVerdict(null);
    const correctText = card.shownDir === "fr" ? card.b : card.f;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/review-answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
          ...keyHeaders(user?.id),
        },
        body: JSON.stringify({
          card_id: card.id,
          direction: card.shownDir,
          french: card.f,
          english: card.b,
          user_answer: typedAnswer,
          expected_answer: correctText,
          // A drill is answered in French or Spanish, so Claude isn't told
          // its answer is English. The same rule as submitTyped's.
          drill: card.shownDir === "fr" && String(card.f || "").includes("→") &&
            (isConjugationDrill(card.f) || !!lessonIdOf(card)),
          // Spanish cards are judged as Spanish, and an accepted answer is
          // kept with the Spanish deck (api/review-answer.js).
          ...(spanish ? { course: "es" } : {}),
        }),
      });
      const responseText = await res.text();
      let data;
      try { data = JSON.parse(responseText); } catch { data = null; }
      if (res.ok && data?.verdict === "accept") {
        // Update local alternates so the matcher accepts it from now on. Done
        // even if the student has moved on: the server has saved it anyway.
        setAlternates(prev => ({
          ...prev,
          [key]: [...(prev[key] || []), typed],
        }));
      }
      if (disputeRef.current !== ticket) return;
      if (!res.ok) {
        setFeedbackErrMsg(data?.error || `HTTP ${res.status}`);
        setFeedbackState("error");
        return;
      }
      setFeedbackVerdict(data);
      setFeedbackState("submitted");
    } catch (e) {
      console.error("Feedback failed:", e);
      if (disputeRef.current !== ticket) return;
      setFeedbackErrMsg(e.message);
      setFeedbackState("error");
    }
  };

  // "Why?": ask Claude why the typed answer was marked as it was, and show the
  // reason under it (api/_lib/cardWhy.js). Nothing is saved and the marking
  // doesn't change. A reply for a card already left changes nothing.
  const askCardWhy = async () => {
    if (!card || !typedAnswer.trim()) return;
    const ticket = {};
    whyRef.current = ticket;
    setCardWhy({ step: "asking" });
    const failed = "Couldn’t get the reason. Try again.";
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/review-answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
          ...keyHeaders(user?.id),
        },
        body: JSON.stringify({
          why: {
            direction: card.shownDir,
            french: card.f,
            english: card.b,
            expected: card.shownDir === "fr" ? card.b : withOthers(card).f,
            typed: typedAnswer.trim(),
            result: typeResult,
            // As submitFeedback says it: a drill is answered in French or Spanish.
            drill: card.shownDir === "fr" && String(card.f || "").includes("→") &&
              (isConjugationDrill(card.f) || !!lessonIdOf(card)),
            ...(spanish ? { course: "es" } : {}),
          },
        }),
      });
      let data = null;
      try { data = JSON.parse(await res.text()); } catch { data = null; }
      if (whyRef.current !== ticket) return;
      if (!res.ok || !data?.reason) setCardWhy({ step: "error", message: data?.error || failed });
      else setCardWhy({ step: "shown", reason: data.reason });
    } catch (e) {
      console.error("Why failed:", e);
      if (whyRef.current === ticket) setCardWhy({ step: "error", message: failed });
    }
  };

  // Force-accept: user overrides Claude's reject/uncertain verdict
  const forceAcceptAnswer = async () => {
    if (!card || !typedAnswer.trim()) return;
    const ticket = {};
    disputeRef.current = ticket;
    const key = `${card.id}:${card.shownDir}`;
    const typed = typedAnswer;
    setFeedbackState("submitting");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/review-answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token}`,
          ...keyHeaders(user?.id),
        },
        body: JSON.stringify({
          card_id: card.id,
          direction: card.shownDir,
          french: card.f,
          english: card.b,
          user_answer: typedAnswer,
          expected_answer: card.shownDir === "fr" ? card.b : card.f,
          // The server honours this now: it records the alternate without a
          // model call instead of re-running the review it just lost.
          force: true,
          ...(spanish ? { course: "es" } : {}),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        if (disputeRef.current !== ticket) return;
        setFeedbackErrMsg(data?.error || `HTTP ${res.status}`);
        setFeedbackState("error");
        return;
      }
      // Update local alternates
      setAlternates(prev => ({
        ...prev,
        [key]: [...(prev[key] || []), typed],
      }));
      if (disputeRef.current !== ticket) return;
      setFeedbackState("accepted");
    } catch (e) {
      if (disputeRef.current !== ticket) return;
      setFeedbackErrMsg(e.message);
      setFeedbackState("error");
    }
  };

  // Every card back to not yet seen, both ways round, the legacy tally, and
  // the streak. Until 2026-09-14 this cleared only that tally (card_progress):
  // every card kept its FSRS schedule, so the button reset nothing a student
  // could see. The owner decided the same day that the streak goes too. The
  // record of past answers (card_reviews) is history, and stays.
  const resetAll = async () => {
    if (!confirm(spanish
      ? "Reset all of your Spanish progress? Every Spanish card goes back to not yet seen, and your Spanish streak starts again. Your French cards aren't touched. This can't be undone."
      : "Reset all of your progress? Every card goes back to not yet seen, and your streak starts again. This can't be undone.")) return;
    const reset = resetColumns();
    const { error } = await supabase.from(tbl("user_cards")).update(reset).eq("user_id", user.id);
    if (error) {
      console.error("Reset failed:", error);
      alert("Your progress couldn't be reset, and nothing was changed. Please try again.");
      return;
    }
    // An answer still waiting to be saved would put its schedule back.
    for (const k of [...unsavedRef.current.keys()]) if (k.startsWith("card:")) unsavedRef.current.delete(k);
    countFailed();
    patchAllDeckCards(reset);
    // The kept sets hold answers that no longer apply.
    clearTimeout(placeTimerRef.current);
    pendingPlaceRef.current = null;
    placeRef.current.sets = {};
    dropSets(storeId);
    await resetAllProgress();
    // The streak. Asked to return what it deleted: a delete that row security
    // refuses reports success and removes nothing, and the streak would
    // quietly survive the reset.
    const hadDays = reviewDates.size > 0;
    const { data: cleared, error: streakError } = await supabase
      .from(tbl("user_review_dates")).delete().eq("user_id", user.id).select("review_date");
    if (streakError || (hadDays && !(cleared || []).length)) {
      console.error("Clearing the streak failed:", streakError || "no rows deleted");
      alert("Your cards were reset, but your streak couldn't be cleared.");
    } else {
      setReviewDates(new Set());
    }
    resetSession();
  };

  // ── LESSON SYNC ─────────────────────────────────────────────────────
  // Keep every lesson's cards in step with the lesson itself.
  //
  // Lessons are part of the app, not something a student uploads: a new
  // account should find L'impératif already in its deck. And because the
  // lesson is the authority, this also removes cards it no longer contains —
  // otherwise an earlier version's mistakes live on in the deck of everyone
  // who added it. That is how the eight "state the rule" cards, which asked
  // things like "L'impératif a combien de personnes ?" with nothing to type,
  // outlived being deleted from the source.
  //
  // Runs once per mount, and only writes when there is a difference, so the
  // usual case costs one comparison and no network.
  //
  // Only against the deck as the server has it. The deck on screen at first is
  // the copy saved in the browser, which can be days old: a card answered
  // since would look never answered there, and be deleted with its history
  // instead of kept. So this waits for the first fetch to land.
  const lessonsSynced = useRef(false);
  // The lesson sync has finished (or failed) for this deck: until then a deck
  // that came back empty is a new student whose lessons are being added, not
  // someone to show the Welcome page.
  const [lessonSyncDone, setLessonSyncDone] = useState(false);
  useEffect(() => {
    if (!user || !deckLoaded || !deckFreshSeq || lessonsSynced.current) return;
    lessonsSynced.current = true;
    (async () => {
      try {
      const { missing, rekey, retext, recat, stale, archive, adopt, unkeyed, taken, away } = reconcileLessons(LESSONS, userCards, archivedCards);
      if (away.length) {
        // Out of study: the student removed them, or they were put away as a
        // repeat. Putting them back would undo that. See reconcileLessons.
        console.info(`[lessons] ${away.length} lesson card(s) out of study left out:`, away.map((t) => t.front));
      }
      if (taken.length) {
        // The deck already has its own card with that front; the lesson card
        // would have overwritten it. See reconcileLessons.
        console.info(`[lessons] ${taken.length} lesson card(s) skipped; the deck has its own:`, taken.map((t) => t.front));
      }
      if (unkeyed.length) {
        // Written before lesson cards had a stable key, and matching nothing in
        // the lesson now. That is either a card the lesson retired or one the
        // user corrected, and there is no way to tell which — so it stays.
        console.info(
          `[lessons] ${unkeyed.length} unkeyed card(s) match no lesson card; left alone:`,
          unkeyed.map((c) => c.f)
        );
      }
      if (!missing.length && !rekey.length && !retext.length && !recat.length && !stale.length && !archive.length && !adopt.length) return;
      const owned = (rows) => rows.map((r) => ({ ...r, user_id: user.id }));
      try {
        if (missing.length) {
          const { error } = await supabase
            .from(tbl("user_cards"))
            .upsert(owned(missing), { onConflict: "user_id,front" });
          if (error) throw error;
        }
        if (rekey.length) {
          const { error } = await supabase
            .from(tbl("user_cards"))
            .upsert(owned(rekey), { onConflict: "user_id,front" });
          if (error) throw error;
        }
        for (const r of retext) {
          const { error } = await supabase
            .from(tbl("user_cards"))
            .update({ front: r.front, back: r.back })
            .eq("id", r.row_id)
            .eq("user_id", user.id);
          // One refused rename (the database has that front already) must not
          // stop the rest of the update on every load.
          if (error) console.error("[lessons] rename refused:", r.front, error);
        }
        // A grammar card the lesson now asks as a word or phrase. See
        // reconcileLessons.
        for (const r of recat) {
          const { error } = await supabase
            .from(tbl("user_cards"))
            .update({ category: r.category, back: r.back })
            .eq("id", r.row_id)
            .eq("user_id", user.id);
          if (error) throw error;
        }
        // A card with an answer on record, even after "Reset all progress"
        // zeroed its schedule, is taken out of study, not deleted: deleting a
        // card deletes its answers with it. Asked of the answer record
        // itself; if that cannot be read, nothing is deleted.
        const answeredStale = new Set();
        let readable = true;
        for (let i = 0; i < stale.length && readable; i += 25) {
          const ids = stale.slice(i, i + 25);
          for (let from = 0; ; from += 1000) {
            const { data, error } = await supabase
              .from(tbl("card_reviews"))
              .select("card_id")
              .in("card_id", ids)
              .eq("user_id", user.id)
              .range(from, from + 999);
            if (error) { readable = false; break; }
            for (const r of data || []) answeredStale.add(r.card_id);
            if (!data || data.length < 1000) break;
          }
        }
        const toDelete = readable ? stale.filter((id) => !answeredStale.has(id)) : [];
        const toArchive = readable ? [...archive, ...stale.filter((id) => answeredStale.has(id))] : [...archive, ...stale];
        // Deleted only if still never answered either way, checked by the
        // database itself: a card answered on another device since the deck
        // was read is left, and archived on the next visit. A few hundred at
        // a time, as the ids go in the address: the Spanish grammar cards
        // left a deck 900 at once (2026-10-25).
        for (let i = 0; i < toDelete.length; i += 200) {
          const { error } = await supabase
            .from(tbl("user_cards"))
            .delete()
            .in("id", toDelete.slice(i, i + 200))
            .eq("user_id", user.id)
            .eq("fsrs_state", 0)
            .eq("en_fsrs_state", 0);
          if (error) throw error;
        }
        // A card the student has answered is taken out of study, not deleted:
        // its answers stay on record. See reconcileLessons.
        for (const rowId of toArchive) {
          const row = userCards.find((c) => c.row_id === rowId);
          const { error } = await supabase
            .from(tbl("user_cards"))
            .update({ source: archivedSource(row?.source) })
            .eq("id", rowId)
            .eq("user_id", user.id);
          if (error) throw error;
        }
        // A card the lesson dropped that a class in the student's notes had
        // landed on: it stays, as one of their own cards. See reconcileLessons.
        if (adopt.length) {
          const { error } = await supabase
            .from(tbl("user_cards"))
            .update({ source: ADOPTED_SOURCE })
            .in("id", adopt)
            .eq("user_id", user.id);
          if (error) throw error;
        }
        console.info(
          `[lessons] synced: +${missing.length} card(s), ${rekey.length} re-keyed, ${retext.length} renamed, ${recat.length} now words or phrases, ` +
            `-${toDelete.length} never answered and removed, ${toArchive.length} answered and kept out of study, ` +
            `${adopt.length} kept as cards from your notes`
        );
        reloadDeck();
      } catch (e) {
        // A lesson that cannot sync is not worth blocking the app for; the
        // deck the student already has still works.
        console.error("Lesson sync failed:", e);
      }
      } finally {
        setLessonSyncDone(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, deckLoaded, deckFreshSeq]);

  // addLesson() lived here: it copied a lesson's cards into the deck for an
  // "Add" button that no longer exists, because the sync above puts every
  // lesson in every deck on load. Nothing had called it since.

  // ── SEED DEMO DECK (admin only) ─────────────────────────────────────
  // Bulk-inserts RAW into user_cards for the current user. Preserves
  // categories (vocab/expr/gram/pron → V/E/G/P) and dates so Matt's existing
  // card_progress rows continue to match via the lowercased-front id.
  const seedDemoDeck = async () => {
    if (!user) return;
    setSeeding(true);
    setSeedError("");
    try {
      // Build rows from RAW, deduped by lowercased front (matches old buildDeck)
      const seen = new Map();
      for (const [f, b, cat, dates] of RAW) {
        const key = f.toLowerCase().trim();
        if (seen.has(key)) {
          const ex = seen.get(key);
          ex.dates = [...new Set([...ex.dates, ...dates])];
        } else {
          seen.set(key, { front: f, back: b, category: CAT_UI_TO_DB[cat] || "V", dates: [...dates] });
        }
      }
      const rows = [...seen.values()].map(r => ({
        user_id: user.id,
        front: r.front,
        back: r.back,
        category: r.category,
        dates: r.dates,
        source: "demo-seed",
      }));
      // Insert in chunks of 500
      for (let i = 0; i < rows.length; i += 500) {
        const chunk = rows.slice(i, i + 500);
        const { error } = await supabase
          .from(tbl("user_cards"))
          .upsert(chunk, { onConflict: "user_id,front" });
        if (error) throw error;
      }
      reloadDeck();
    } catch (e) {
      console.error("seed failed:", e);
      setSeedError(e.message || "Seed failed");
    } finally {
      setSeeding(false);
    }
  };

  // ── INLINE CARD EDIT ────────────────────────────────────────────────
  /**
   * Update a card via the admin endpoint and log the diff to the
   * corrections ledger.
   *
   * @param {number} rowId — user_cards.id (bigint)
   * @param {string} newFront
   * @param {string} newBack
   * @param {{originalFront?: string, originalBack?: string, batchId?: string}} ctx
   *   Pre-edit values + batch_id passed straight from EditCardModal so we
   *   never re-look them up in React state (stale state was silently
   *   dropping the ledger log).
   */
  const saveCardEdit = async (rowId, newFront, newBack, ctx = {}) => {
    const trimmedFront = newFront.trim();
    const trimmedBack = newBack.trim();

    // Service-role endpoint bypasses RLS. row_id is the primary lookup;
    // original_front is a fallback when React state has lost row_id.
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/admin-update-card", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token || ""}`,
        },
        body: JSON.stringify({
          row_id: rowId || null,
          original_front: ctx.originalFront || null,
          front: trimmedFront,
          back: trimmedBack,
          // A Spanish card is edited in the Spanish deck (2026-10-22).
          ...(spanish ? { course: "es" } : {}),
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        let body;
        try { body = JSON.parse(text); } catch { body = text; }
        console.error("Card update failed:", body);
        // For known 4xx errors (duplicate front, etc.) the server returns
        // a human-readable `error` string — surface it directly. Only fall
        // back to the noisy "HTTP N + raw response" dump for unexpected 5xx.
        const friendly = body && typeof body === "object" && body.error;
        // The reason is returned, and shown once in the Edit card window.
        if (res.status >= 400 && res.status < 500 && friendly) return { error: friendly };
        return {
          error: `Card update failed.\n` +
            `HTTP ${res.status}\n` +
            `Response: ${typeof body === "string" ? body.slice(0, 400) : JSON.stringify(body).slice(0, 400)}`,
        };
      }
    } catch (e) {
      console.error("Card update network error:", e);
      return { error: `Card update network error: ${e.message || e}` };
    }

    // Fire-and-forget: log to the parse-corrections ledger every time the
    // owner's save succeeds (the route refuses anyone else). No diff guard — the small cost of logging a no-op
    // save is nothing compared to the cost of silently swallowing logs
    // because the guard mis-fires.
    const frontChanged = ctx.originalFront !== trimmedFront;
    if (isAdmin) logCorrection({
      category: frontChanged
        ? CORRECTION_CATEGORIES.FRONT_TEXT_EDIT
        : CORRECTION_CATEGORIES.BACK_TEXT_EDIT,
      action: CORRECTION_ACTIONS.EDIT,
      card_id: rowId,
      batch_id: ctx.batchId || null,
      original_front: ctx.originalFront ?? null,
      original_back: ctx.originalBack ?? null,
      corrected_front: trimmedFront,
      corrected_back: trimmedBack,
      ...(spanish ? { course: "es" } : {}),
    });

    // Shown at once; the reload behind it brings anything else the save changed.
    if (rowId) patchDeckCard(rowId, { f: trimmedFront, b: trimmedBack, id: trimmedFront.toLowerCase().trim() });
    reloadDeck();
    return true;
  };

  // Removing a card takes it out of study and remembers why; it never erases
  // it (api/_lib/removeCard.js, 2026-10-06). Deleting the row used to delete
  // every answer on it too, and nothing then stopped the next upload, or a
  // later class with the same word, from making the card again.
  const deleteCard = async (rowId) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/admin-update-card", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token || ""}` },
        body: JSON.stringify({ action: "remove", row_id: rowId, ...(spanish ? { course: "es" } : {}) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) {
        console.error("Card removal failed:", body);
        alert(body.error || `The card couldn't be removed (HTTP ${res.status}).`);
        return false;
      }
    } catch (e) {
      console.error("Card removal failed:", e);
      alert(`The card couldn't be removed: ${e.message || e}`);
      return false;
    }
    // Reset answer state so the card that slides into this idx position on
    // the deck rebuild starts with a fresh prompt, not a stale verdict from
    // the card we just removed.
    setTypedAnswer("");
    setTypeResult(null);
    setFlipped(false);
    disputeRef.current = null;
    setFeedbackState(null);
    setFeedbackVerdict(null);
    whyRef.current = null;
    setCardWhy(null);
    // Gone at once; the reload behind it lists it among the cards out of study.
    dropDeckCard(rowId);
    reloadDeck();
    return true;
  };

  if (!loaded) return <div style={S.loading}>Loading…</div>;

  // An empty Spanish deck is never a new student to welcome: the lesson sync
  // is adding the lessons' cards, or the database hasn't the Spanish tables
  // yet (migration_020), which only the owner can fix. Either way, a way
  // back to French.
  if (spanish && userCards.length === 0) {
    return (
      <div style={S.onbPage}>
        <div style={{ ...S.onboarding, marginTop: 120 }} data-spanish-empty>
          <p style={{ margin: "0 0 18px", fontSize: 17, color: T.color.onSurface }}>
            {deckMissing
              ? "Spanish needs one update to the database before it can open: run migration_020_spanish.sql in Supabase, then reload."
              : LESSONS.length
                ? "Adding the Spanish lessons to your cards…"
                : "There are no Spanish lessons yet."}
          </p>
          <button style={S.onbTopSignOut} onClick={() => onCourse?.("fr")}>Back to French</button>
        </div>
      </div>
    );
  }

  // A new French student: the deck came back empty and the lesson sync is
  // adding the lessons' cards, which swaps this page for the app within
  // seconds. The Welcome page is for when that has finished and the deck is
  // still empty (or the deck could not be read at all).
  if (userCards.length === 0 && deckFreshSeq > 0 && !lessonSyncDone && LESSONS.length) {
    return (
      <div style={S.onbPage}>
        <div style={{ ...S.onboarding, marginTop: 120 }} data-lessons-adding>
          <p style={{ margin: 0, fontSize: 17, color: T.color.onSurface }}>Adding the lessons to your cards…</p>
        </div>
      </div>
    );
  }

  // ── ONBOARDING (empty deck) ─────────────────────────────────────────
  if (userCards.length === 0) {
    const openUpload = (tab) => { setUploadInitialTab(tab); setShowUpload(true); };
    return (
      <div style={S.onbPage}>
        {/* Sign out cluster top right */}
        {user && (
          <div style={S.onbTopBar}>
            <span style={S.onbTopEmail}>{user.email}</span>
            <button style={S.onbTopSignOut} onClick={onSignOut}>Sign out</button>
          </div>
        )}

        <div style={S.onbInner} className="page-pad">
          {/* Hero — left text + right typographic preview */}
          <section style={S.onbHero}>
            <div style={S.onbHeroLeft}>
              <h1 style={S.onbHeroTitle}>Your class notes, as flashcards</h1>
              <p style={S.onbHeroText}>
                Upload your document to get started. We'll turn your class notes into a personal deck — vocabulary, expressions, grammar, and conjugation drills.
              </p>
              <button style={S.onbHeroCta} onClick={() => openUpload("paste")}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                Upload document
              </button>
            </div>
            <div style={S.onbHeroRight}>
              <div style={{...S.onbSample, ...S.onbSample1}}>
                <div style={S.onbSampleEyebrow}>Vocabulaire</div>
                <div style={S.onbSampleWord}>vivre</div>
                <div style={S.onbSampleEn}>to live</div>
              </div>
              <div style={{...S.onbSample, ...S.onbSample2}}>
                <div style={S.onbSampleEyebrow}>Expressions</div>
                <div style={S.onbSampleWord}>Tu en es où ?</div>
                <div style={S.onbSampleEn}>where are you with it?</div>
              </div>
              <div style={{...S.onbSample, ...S.onbSample3}}>
                <div style={S.onbSampleEyebrow}>Grammaire</div>
                <div style={S.onbSampleWord}>vivre → je vis</div>
                <div style={S.onbSampleEn}>présent</div>
              </div>
            </div>
          </section>

          {/* Import methods bento */}
          <section style={S.onbBento}>
            <button style={S.onbCard} onClick={() => openUpload("paste")}>
              <div style={S.onbCardIcon}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>
              </div>
              <h3 style={S.onbCardTitle}>Paste text</h3>
              <p style={S.onbCardDesc}>Paste your document contents directly from your clipboard.</p>
              <div style={S.onbCardArrow}>→</div>
            </button>
            <button style={{...S.onbCard, ...S.onbCardFeatured}} onClick={() => openUpload("file")}>
              <div style={{...S.onbCardIcon, ...S.onbCardIconFeatured}}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
              </div>
              <h3 style={S.onbCardTitle}>Upload a file</h3>
              <p style={S.onbCardDesc}>Drag and drop a .txt, .pdf or .docx file of your class notes.</p>
              <div style={S.onbCardArrow}>→</div>
            </button>
            <button style={S.onbCard} onClick={() => openUpload("link")}>
              <div style={S.onbCardIcon}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              </div>
              <h3 style={S.onbCardTitle}>Google Doc link</h3>
              <p style={S.onbCardDesc}>Paste a public Google Doc URL and we'll fetch the contents.</p>
              <div style={S.onbCardArrow}>→</div>
            </button>
            <button data-tutor-toggle style={S.onbCard} onClick={() => openChat()}>
              <div style={S.onbCardIcon}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/></svg>
              </div>
              <h3 style={S.onbCardTitle}>Ask the tutor</h3>
              <p style={S.onbCardDesc}>Look a word or phrase up and add the cards one at a time.</p>
              <div style={S.onbCardArrow}>→</div>
            </button>
          </section>

          {/* Admin seed button — small, below */}
          {isAdmin && (
            <div style={S.onbAdmin}>
              <button onClick={seedDemoDeck} disabled={seeding} style={S.onbAdminBtn}>
                {seeding ? "Seeding…" : "Seed demo deck (admin)"}
              </button>
              {seedError && <div style={S.onbError}>{seedError}</div>}
            </div>
          )}
        </div>

        {/* A separate instance from the main app's, so the conversation
            lives in lib/tutorThreads rather than in either one: adding the
            first card from here swaps this screen for the main app. */}
        <ChatPanel
          open={showChat}
          onClose={() => setShowChat(false)}
          user={user}
          logsCorrections={isAdmin}
          cards={userCards}
          onCardAdded={tutorCardAdded}
          onCardUpdated={patchDeckCard}
          onNeedKey={openKeyModal}
        />

        <ApiKeyModal
          open={showKeyModal}
          onClose={() => setShowKeyModal(false)}
          user={user}
          serverPays={serverPays}
        />

        <CahierUpload
          open={showUpload}
          user={user}
          cahier={cahier}
          onClose={() => setShowUpload(false)}
          hasExisting={false}
          initialTab={uploadInitialTab}
          onSuccess={(result) => {
            setShowUpload(false);
            reloadDeck();
            if (result.linked) return alert(uploadDoneText(result) + classNote(result));
            alert(uploadResultText(result));
          }}
        />
      </div>
    );
  }

  // ── SHELL: SIDEBAR ──────────────────────────────────────────────────
  // The sidebar is the global app shell. On wide screens it's a fixed
  // 256px-wide column, or a 64px rail when minimized.
  // Defined here (inside the component) so it captures all the closure
  // variables it needs without prop-drilling.
  // Icon SVGs for sidebar nav (18×18, inline, match Material Symbols style)
  const NAV_ICONS = {
    study: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/></svg>,
    stats: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" x2="18" y1="20" y2="10"/><line x1="12" x2="12" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="14"/></svg>,
    lessons: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>,
    tutor: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9.1 9a2.5 2.5 0 0 1 4.9.6c0 1.7-2.5 2.5-2.5 2.5"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>,
    // Podcasts (the owner, and test-app users): Episodes, My podcasts, and the switch's button on
    // the rail. The same drawings as the approved mockup.
    episodes: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></svg>,
    mine: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16.85 18.58a9 9 0 1 0-9.7 0"/><path d="M8 14a5 5 0 1 1 8 0"/><circle cx="12" cy="11" r="1"/><path d="M13 17a1 1 0 1 0-2 0l.5 4.5a.5.5 0 1 0 1 0Z"/></svg>,
    // Exercises (Spanish): the switch's button on the rail, and All exercises.
    pencil: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>,
    // Dialogues (Spanish): the switch's third part on the rail.
    dialogues: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/></svg>,
    headphones: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg>,
  };

  const navItems = [["study", "Cards"], ["lessons", "Lessons"], ["stats", "Stats"]];

  // ── Podcasts' side of the sidebar (owner only, 2026-10-09) ──
  // Episodes, then My podcasts with the podcasts followed beneath it, then
  // Tutor, as on Flashcards. Same buttons, same marker, same rail.
  // Since 2026-11-26 My podcasts alone, with All episodes and the podcasts
  // followed under it (owner: "my podcasts and episodes should all just be
  // under my podcasts"), then Lessons, Stats and Tutor as in every tab.
  const podNavItems = [["mine", "My podcasts"]];
  // Which one is marked: exactly one, as on Flashcards. Episodes and My
  // podcasts are their own pages. On a podcast's page, or one of its
  // episodes, the podcast under My podcasts is marked, however you got there.
  // Where that podcast isn't drawn (the rail has no room for sub-items, and a
  // podcast still loading isn't listed yet), My podcasts, which it sits
  // under, stands in for it, so the marker never vanishes.
  const podMarked = (() => {
    const v = podView.view;
    if (v === "episodes" || v === "mine") return v;
    const slug = podView.podcast;
    return slug && !sidebarMin && followedSlugs.includes(slug) ? `follow:${slug}` : "mine";
  })();
  // Opening a podcasts page from the sidebar. An episode page is reached from
  // the pages themselves; they set `from`, which the back pill reads.
  // From Lessons or Stats in the Podcasts tab too, so it opens Podcasts.
  const openPodPage = (view, podcast = null) => {
    setPodView({ ...POD_HOME, view, podcast, from: view === "podcast" ? "podcast" : "episodes" });
    setMode("podcasts");
  };

  // Exactly one thing in the nav is ever marked.
  //
  // Studying a lesson is still mode "study", so Cards and the lesson under
  // Lessons were both lighting up — two selected items, which says nothing
  // about where you are. The most specific selection wins: pick a lesson and
  // only the lesson is marked; Cards means the whole deck.
  const navActive = (m) =>
    m === "study" ? mode === "study" && lessonFilter === "all" : mode === m;

  // The lessons drop down from Lessons: open on the Lessons page and inside a
  // lesson, where you pick one or see which you are in; folded away
  // everywhere else, so the sidebar is just its four items. On the Lessons
  // page a press on Lessons folds the list away or opens it again, as its
  // arrow says; it used to do nothing there.
  //
  // In every tab (2026-11-26): a lesson picked there opens in the tab you are
  // in, its cards on Flashcards, its sheet on Exercises, its text on
  // Dialogues; on Podcasts, which has no lessons, its cards. The lesson open
  // in the tab is the one marked.
  const sheetOf = (titles, id) => (titles?.[id] ? id : Object.keys(titles || {}).find((k) => k.startsWith(`${id}-`)) || null);
  const lessonOfSheet = (sheet) => (sheet ? LESSONS.find((l) => l.id === sheet || sheet.startsWith(`${l.id}-`))?.id ?? lessonOfExercises(sheet) : null);
  const sideLessonHere = tab === "exercises" ? (exercisesOn ? lessonOfSheet(exView.lesson) : null)
    : tab === "dialogues" ? (dialoguesOn ? lessonOfSheet(dgView.lesson) : null)
    : lessonOpenHere;
  const openLessonInTab = (id) => {
    if (tab === "exercises") { setExView({ lesson: sheetOf(xs.titleOf, id) }); setMode("exercises"); }
    else if (tab === "dialogues") { setDgView({ lesson: sheetOf(xs.dTitleOf, id) }); setMode("dialogues"); }
    else enterLesson(id);
  };
  const lessonsOpen = !lessonsFolded && (mode === "lessons" || (mode === "study" && lessonFilter !== "all") || !!sideLessonHere);

  // Open the tutor panel and the app reflows to sit beside it rather than
  // being covered — you can still read the card you're asking about. Reflow
  // only while the content column stays usable: a 900px window leaves
  // 900 - 256 of sidebar - 460 of panel = 184px of column, where the card
  // turns portrait and crushes and the answer row runs off the edge. Below
  // the floor the panel covers the app with a scrim instead.
  //
  // See MIN_REFLOW_CONTENT for where the floor comes from.
  // (roomToReflow, chatReflow and lessonReflow are computed further up, before
  // the keyboard handlers, which need to know whether the tutor covers the card.)
  const shellStyle = phone ? { ...S.shell, ...S.shellPhone } : S.shell;
  // The room is made by MAIN, not by the shell. Padding the shell shrank the
  // sidebar too — its account block jumped up the page and left a gap —
  // when the sidebar is not what either panel covers. Only the content column
  // has to move.
  const mainStyle = {
    ...S.main,
    boxSizing: "border-box",
    paddingRight: chatReflow ? CHAT_PANEL_WIDTH : lessonReflow ? LESSON_PANEL_WIDTH : 0,
    // Clear of the phone's bar across the top.
    paddingTop: phone ? `calc(${PHONE_BAR_HEIGHT}px + env(safe-area-inset-top))` : 0,
    // Same duration and curve as the panel's own slide, so the page and the
    // panel move together instead of as two separate animations. (There is no
    // padding-bottom any more: the feedback panel moved into the sidebar.)
    transition: `padding-right ${PANEL_ANIM_MS}ms ${PANEL_EASING}`,
  };
  
  // On a phone the corner flag sits below the bar across the top.
  const cornerFlagTopPhone = `calc(${PHONE_BAR_HEIGHT + 14}px + env(safe-area-inset-top))`;
  const sidebar = (
    <>
    {/* On a phone: the bar across the top, with the menu button that opens the
        sidebar as a drawer, and the dim behind the open drawer that closes it. */}
    {phone && (
      <>
        <header data-phone-bar style={S.phoneBar}>
          <button
            data-drawer-toggle
            style={S.phoneMenuBtn}
            onClick={() => setDrawerOpen(true)}
            aria-label="Menu"
            aria-expanded={drawerOpen}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
          </button>
          <span style={S.phoneBarTitle}>Déjà Review</span>
        </header>
        <div
          data-drawer-scrim
          style={{ ...S.drawerScrim, opacity: drawerOpen ? 1 : 0, pointerEvents: drawerOpen ? "auto" : "none" }}
          onClick={() => setDrawerOpen(false)}
        />
      </>
    )}
    <aside
      data-sidebar
      data-minimized={sidebarMin ? "" : undefined}
      data-drawer={phone ? (drawerOpen ? "open" : "closed") : undefined}
      style={phone
        ? { ...S.sideBar, ...S.sideBarPhone, transform: drawerOpen ? "translateX(0)" : "translateX(-100%)", boxShadow: drawerOpen ? S.sideBarPhone.boxShadow : "none" }
        : sidebarMin ? { ...S.sideBar, ...S.sideBarMin } : S.sideBar}
    >
      {!sidebarMin && !phone && (
        // Full width: in the corner of the sidebar's top padding, clear of the nav.
        <button
          data-sidebar-toggle
          style={S.sideToggle}
          onClick={() => setSidebarMinimized(true)}
          aria-label="Minimize sidebar"
          title="Minimize sidebar"
          aria-expanded="true"
        >
          {SIDEBAR_TOGGLE_ICON(false)}
        </button>
      )}
      {/* Nav items with icons. Full width, the nav scrolls on its own, so a
          long list (Exercises' 27 lessons) never pushes the account and Send
          feedback out of view, nor the feedback card that opens above them
          (owner, 2026-10-25: "usernamef/feedback should always been in view"). */}
      <nav style={sidebarMin ? S.sideNavMin : S.sideNav}>
        {sidebarMin && (
          // Minimized, the expand button is one more item in the rail: the
          // same button style as Cards and the rest, so it shares their centre
          // line (the 4px marker border offsets it, equally), their spacing and
          // their colour. Positioned on its own it sat 2px right of the column
          // and 11px closer to Cards than Cards is to Lessons.
          <button
            data-sidebar-toggle
            className="side-btn"
            style={{ ...S.sideItem, ...S.sideItemMin }}
            onClick={() => setSidebarMinimized(false)}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            aria-expanded="false"
          >
            <span style={S.sideIcon}>{SIDEBAR_TOGGLE_ICON(true)}</span>
          </button>
        )}
        {/* Flashcards or Podcasts (owner, 2026-10-09): the buttons at the top
            of the nav, below the rail's expand button, the selected one
            white. On the rail they stack as icons, named on hover. Owner
            only until the owner has tried it, except on the test app: a
            student's sidebar has no switch and is exactly what it was. */}
        {/* Spanish, a part of the app of its own (owner, 2026-10-22: "the
            spanish module and the french modules should be separate"), has
            Exercises and Dialogues there instead (2026-10-24). */}
        {(hasPodcasts || hasExercises) && (
          <div
            data-module-switch
            role="group"
            aria-label={hasExercises ? (hasPodcasts ? "Flashcards, exercises, dialogues or podcasts" : "Flashcards, exercises or dialogues") : "Flashcards or podcasts"}
            // Four tabs (French, for the owner: Flashcards, Exercises,
            // Dialogues, Podcasts) don't fit in one row of the sidebar: the
            // names ran into each other (owner, 2026-11-26: "fix this"). They
            // go in two rows of two; three stay in one row.
            style={sidebarMin ? S.modSwitchMin : hasPodcasts && hasExercises ? S.modSwitchGrid : S.modSwitch}
          >
            {[
              ["flashcards", "Flashcards", NAV_ICONS.study, goFlashcards],
              ...(hasExercises
                ? [["exercises", "Exercises", NAV_ICONS.pencil, goExercises], ["dialogues", "Dialogues", NAV_ICONS.dialogues, goDialogues]]
                : []),
              // Podcasts is the owner's (podcastsOpenTo), in both languages.
              ...(hasPodcasts ? [["podcasts", "Podcasts", NAV_ICONS.headphones, goPodcasts]] : []),
            ].map(([key, label, icon, go]) => {
              const on = key === tab;
              return (
                <button
                  key={key}
                  data-module={key}
                  className="mod-btn"
                  aria-pressed={on}
                  // Composed from four parts with the same keys whichever
                  // button is selected and whichever width: React updates styles property by
                  // property, and an override setting a key the other variant
                  // lacks is left behind on the way back (the 24b55b7 bug).
                  style={{ ...S.modBtn, ...(sidebarMin ? S.modBtnRail : S.modBtnWide), ...(on ? S.modBtnOn : S.modBtnOff) }}
                  onClick={go}
                  title={sidebarMin ? label : undefined}
                  aria-label={sidebarMin ? label : undefined}
                >
                  {sidebarMin ? <span style={S.sideIcon}>{icon}</span> : label}
                </button>
              );
            })}
          </div>
        )}
        {tab === "podcasts" && podNavItems.map(([key, label]) => {
          const baseStyle = sidebarMin ? { ...S.sideItem, ...S.sideItemMin } : S.sideItem;
          // On the rail, which has no sub-items, My podcasts stands in for All
          // episodes and for a podcast.
          const marked = podcastsOn && (podMarked === key || sidebarMin);
          return (
            <Fragment key={key}>
              <button
                data-pod-nav={key}
                className="side-btn"
                aria-current={marked ? "page" : undefined}
                style={marked ? { ...baseStyle, ...S.sideItemActive } : baseStyle}
                onClick={() => openPodPage(key)}
                title={sidebarMin ? label : undefined}
                aria-label={sidebarMin ? label : undefined}
              >
                <span style={S.sideIcon}>{NAV_ICONS[key]}</span>
                {!sidebarMin && label}
              </button>
              {/* The podcasts followed, under My podcasts, each opening its
                  own page. Not on the rail, which has no room to nest
                  anything (as with the lessons under Lessons). */}
              {key === "mine" && !sidebarMin && (
                <button
                  data-pod-nav="episodes"
                  className="side-btn"
                  aria-current={podcastsOn && podMarked === "episodes" ? "page" : undefined}
                  style={podcastsOn && podMarked === "episodes" ? { ...S.sideSubItem, ...S.sideSubItemActive } : S.sideSubItem}
                  onClick={() => openPodPage("episodes")}
                >
                  All episodes
                </button>
              )}
              {key === "mine" && !sidebarMin && followedSlugs.map((slug) => {
                const on = podcastsOn && podMarked === `follow:${slug}`;
                return (
                  <button
                    key={slug}
                    data-pod-follow={slug}
                    className="side-btn"
                    aria-current={on ? "page" : undefined}
                    style={on ? { ...S.sideSubItem, ...S.sideSubItemActive } : S.sideSubItem}
                    onClick={() => openPodPage("podcast", slug)}
                  >
                    {podcastBySlug(slug)?.name || slug}
                  </button>
                );
              })}
            </Fragment>
          );
        })}
        {/* Exercises' and Dialogues' own item: the page with every lesson's
            sheet or text. The lessons themselves are under Lessons, as in
            every tab, and open here (owner, 2026-11-26). */}
        {(tab === "exercises" || tab === "dialogues") && (() => {
          // Shown on Lessons and Stats too, from this tab: pressing it there
          // opens its page.
          const side = tab === "exercises"
            ? { label: "Exercises", view: exView, setView: setExView, data: "ex", icon: NAV_ICONS.pencil, mode: "exercises", here: exercisesOn }
            : { label: "Dialogues", view: dgView, setView: setDgView, data: "dlg", icon: NAV_ICONS.dialogues, mode: "dialogues", here: dialoguesOn };
          const on = side.here && !side.view.lesson;
          const base = sidebarMin ? { ...S.sideItem, ...S.sideItemMin } : S.sideItem;
          return (
            <button
              {...{ [`data-${side.data}-nav`]: "all" }}
              className="side-btn"
              aria-current={on ? "page" : undefined}
              style={on ? { ...base, ...S.sideItemActive } : base}
              onClick={() => { side.setView((v) => (v.lesson ? { lesson: null } : v)); setMode(side.mode); }}
              title={sidebarMin ? side.label : undefined}
              aria-label={sidebarMin ? side.label : undefined}
            >
              <span style={S.sideIcon}>{side.icon}</span>
              {!sidebarMin && side.label}
            </button>
          );
        })()}
        {navItems.filter(([m]) => m !== "study" || tab === "flashcards").map(([m, label]) => {
          const baseStyle = sidebarMin ? { ...S.sideItem, ...S.sideItemMin } : S.sideItem;
          const activeStyle = S.sideItemActive;
          return (
            <Fragment key={m}>
              <button
                data-tour={`nav-${m === "study" ? "cards" : m}`}
                className="side-btn"
                aria-current={navActive(m) ? "page" : undefined}
                style={navActive(m) ? {...baseStyle, ...activeStyle} : baseStyle}
                onClick={() => {
                  // Cards means the whole deck, so it clears any lesson you
                  // were inside — otherwise it selects itself while the lesson
                  // beneath it stays filtered and marked.
                  if (m === "study") leaveLesson();
                  if (m === "lessons" && mode === "lessons" && !sidebarMin) { setLessonsFolded((v) => !v); return; }
                  setMode(m);
                }}
                title={sidebarMin ? label : undefined}
                aria-label={sidebarMin ? label : undefined}
                aria-expanded={m === "lessons" && !sidebarMin ? lessonsOpen : undefined}
              >
                <span style={S.sideIcon}>{NAV_ICONS[m]}</span>
                {!sidebarMin && label}
                {m === "lessons" && !sidebarMin && (
                  <span style={lessonsOpen ? { ...S.sideChevron, ...S.sideChevronOpen } : S.sideChevron} aria-hidden="true">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                  </span>
                )}
              </button>
              {/* Lessons are the one nav item with children: each lesson sits
                  under it as a sub-item, so picking one is a single click
                  rather than a trip through the catalogue. Not on the rail,
                  which has no room to nest anything. In Spanish they are in
                  the same stages as on Exercises (owner, 2026-11-07), and
                  French has stages of its own (2026-11-13), with the lessons
                  in none of them under a last one, "More lessons"
                  (2026-11-25). */}
              {m === "lessons" && !sidebarMin && lessonsOpen && sideLessonStages && (
                <SideStages
                  stages={sideLessonStages}
                  folds={lessonStageFolds}
                  current={sideLessonHere}
                  titleOf={(id) => lessonById(id)?.title}
                  tooltip={(id) => `Study ${lessonById(id)?.title}`}
                  onPick={openLessonInTab}
                  data="lesson"
                  marked={markedLesson}
                />
              )}
              {/* Without stages, every group. With them, nothing here: the
                  lessons in no stage are the last stage above. */}
              {m === "lessons" && !sidebarMin && lessonsOpen && !LESSON_STAGES && LESSON_GROUPS.map((group) => {
                // Folded, it still shows the lesson you're in. (It used to
                // refuse to fold there, so the press did nothing you could
                // see.)
                const closed = group.folds && closedGroups.has(group.title);
                const base = group.folds ? { ...S.sideSubItem, ...S.sideSubItemNested } : S.sideSubItem;
                return (
                  <Fragment key={group.title || "lessons"}>
                    {group.folds && (
                      <button
                        className="side-btn"
                        style={S.sideGroup}
                        onClick={() => toggleGroup(group.title)}
                        aria-expanded={!closed}
                        data-lesson-group={group.title}
                      >
                        {group.title}
                        <span style={closed ? S.sideChevron : { ...S.sideChevron, ...S.sideChevronOpen }} aria-hidden="true">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                        </span>
                      </button>
                    )}
                    {group.lessons.filter((l) => !closed || (mode === "study" && lessonFilter === l.id)).map((lesson) => {
                      const on = mode === "study" && lessonFilter === lesson.id;
                      return (
                        <button
                          key={lesson.id}
                          className="side-btn"
                          aria-current={on ? "page" : undefined}
                          style={on ? {...base, ...S.sideSubItemActive} : base}
                          onClick={() => enterLesson(lesson.id)}
                          title={`Study ${lesson.title}`}
                        >
                          {lesson.title}
                        </button>
                      );
                    })}
                  </Fragment>
                );
              })}
            </Fragment>
          );
        })}

        {/* The tutor chat is an overlay, not a page, so it sits alongside the
            nav items but never takes the active state. It lives here rather
            than in the profile menu because looking a word up mid-session is
            a primary action, and nobody finds it behind an avatar. */}
        {/* In Spanish too (owner, 2026-10-26: "tutor needs to be added to
            spanish module"): there it is a Spanish tutor, and the cards it
            adds and changes are Spanish cards (ChatPanel's course). */}
        <button
          data-tutor-toggle
          data-tour="nav-tutor"
          className="side-btn"
          style={sidebarMin ? { ...S.sideItem, ...S.sideItemMin } : S.sideItem}
          onClick={toggleChat}
          title={sidebarMin ? "Tutor" : undefined}
          aria-label={sidebarMin ? "Tutor" : undefined}
        >
          <span style={S.sideIcon}>{NAV_ICONS.tutor}</span>
          {!sidebarMin && "Tutor"}
        </button>
      </nav>

      {/* Bottom: account, then feedback beneath it */}
      {user && (
        <>
        {/* The feedback panel's slot: the empty stretch between the nav and
            the account block. It takes the free height, pins the panel to its
            bottom edge just above the account, and its top padding keeps the
            panel well clear of Tutor. On a short window it holds a floor while
            the panel is open, and the sidebar scrolls instead of the panel
            climbing over the nav. */}
        {/* Open, it never gives up height: the nav scrolls instead, so the
            whole card is in view as it opens (owner, 2026-10-25). */}
        <div
          ref={setFeedbackDock}
          data-feedback-dock
          style={{ ...S.sideFeedbackDock, minHeight: showFeedback ? 244 : 0, flexShrink: showFeedback ? 0 : 1 }}
        />
        <div style={sidebarMin ? { ...S.sideDivider, ...S.sideDividerMin } : S.sideDivider} />
        <div style={sidebarMin ? { ...S.sideBottom, ...S.sideBottomMin } : S.sideBottom}>
          <div style={sidebarMin ? { ...S.sideBottomRow, ...S.sideBottomRowMin } : S.sideBottomRow}>
            <div style={S.sideProfileRow} ref={profileRef}>
              <button
                data-tour="avatar"
                style={S.profileBtn}
                onClick={() => setShowProfileMenu(v => !v)}
              >
                <div style={S.profileAvatar}>{user.email[0].toUpperCase()}</div>
              </button>
              {showProfileMenu && (
                <div style={S.profileMenuBottom} data-tour="profile-menu">
                  <button
                    data-tutor-toggle
                    style={S.profileMenuItem}
                    onClick={() => { openChat(); setShowProfileMenu(false); }}
                  >
                    Ask the tutor
                  </button>
                  {/* Uploads are French only: they make cards from French
                      notes. Spanish links the caderno instead. */}
                  {spanish && (
                  <button
                    data-caderno-link
                    style={S.profileMenuItem}
                    onClick={() => { setShowUpload(true); setShowProfileMenu(false); }}
                  >
                    {cahier.link ? "Caderno ✓" : "Link your caderno"}
                  </button>
                  )}
                  {!spanish && (
                  <button
                    data-tour="upload"
                    style={S.profileMenuItem}
                    onClick={() => { setUploadInitialTab("paste"); setShowUpload(true); setShowProfileMenu(false); }}
                  >
                    Upload document
                  </button>
                  )}
                  <button
                    style={S.profileMenuItem}
                    onClick={() => { setShowKeyModal(true); setShowProfileMenu(false); }}
                  >
                    {hasKey(user?.id) || serverPays ? "Claude account ✓" : "Connect Claude account"}
                  </button>
                  <button
                    data-fsrs-settings-toggle
                    style={S.profileMenuItem}
                    onClick={() => { setShowFsrsSettings(true); setShowProfileMenu(false); }}
                  >
                    How much to remember
                  </button>
                  {tourStepList.length > 0 && !spanish && !phone && (
                    <button data-tour-again style={S.profileMenuItem} onClick={startTour}>
                      Take the tour again
                    </button>
                  )}
                  {isAdmin && (<>
                    <button
                      style={S.profileMenuItem}
                      onClick={() => { setShowFeedbackModal(true); setShowProfileMenu(false); }}
                    >
                      View feedback
                    </button>
                    <button
                      style={S.profileMenuItem}
                      onClick={() => { setShowUsersModal(true); setShowProfileMenu(false); }}
                    >
                      View users
                    </button>
                  </>)}
                  <button style={S.profileMenuItem} onClick={onSignOut}>
                    Sign out
                  </button>
                </div>
              )}
            </div>
            {!sidebarMin && <span style={S.sideBottomEmail}>{user.email}</span>}
          </div>
          <div style={sidebarMin ? { ...S.sideFeedbackRow, ...S.sideFeedbackRowMin } : S.sideFeedbackRow}>
            <BetaFeedback
              compact={sidebarMin}
              user={user}
              // Which Podcasts page feedback came from (podcasts/episode,
              // podcasts/mine…), not just "podcasts": the review reads it as
              // "from the <page> page".
              currentPage={podcastsOn ? `${spanish ? "Spanish " : ""}podcasts/${podView.view}` : exercisesOn ? `${course.language} exercises/${exView.lesson || "all"}` : dialoguesOn ? `${course.language} dialogues/${dgView.lesson || "all"}` : spanish ? `Spanish ${mode}` : mode}
              currentCard={mode === "study" && !sessionDone ? card : null}
              course={course.id}
              open={showFeedback}
              onOpen={openFeedback}
              onClose={() => setShowFeedback(false)}
              dockEl={feedbackDock}
              attachRequest={feedbackAttachReq}
            />
          </div>
        </div>
        </>
      )}
    </aside>
    </>
  );

  // ── SHARED MODALS ───────────────────────────────────────────────────
  // Mounted at the top level so they render regardless of active view —
  // they're triggered from the sidebar profile menu, which is global.
  // What the steps read: where the student is and what the card is doing.
  const tourState = {
    mode,
    lessonFilter,
    typeMode: typeMode && !!card,
    front: card && !sessionDone
      ? facesOf(card).front
      : "",
    hasCard: !!card && !sessionDone,
    // Never answered the way round it is shown.
    cardNew: !!card && !sessionDone && (sideOf(card, card.shownDir ?? "fr").fsrs_state ?? State.New) === State.New,
    graded: !!card && !sessionDone && (typeMode ? !!typeResult : answerSeen),
    result: typeResult,
    cardKey: sessionDone ? "done" : cardSlot,
    notesOpen: showLessonPanel,
    // Whether the notes sit beside the card or cover it (the window's width).
    notesBeside: roomToReflow(LESSON_PANEL_WIDTH),
    tourLessonOn: lessonsOn.has(TOUR_LESSON),
  };
  const modals = (
    <>
      <LessonPanel
        open={showLessonPanel}
        onClose={() => setShowLessonPanel(false)}
        lesson={notesLesson}
        reflow={lessonReflow}
        sidebarWidth={sidebarWidth}
      />
      {lessonToggleBox && createPortal(
        <button
          data-lesson-toggle-copy
          style={{ ...S.chipToggle, ...S.chipToggleA, position: "fixed", zIndex: 1001, margin: 0, boxSizing: "border-box", whiteSpace: "nowrap", ...lessonToggleBox }}
          onClick={toggleLessonPanel}
          title="The lesson, beside the cards"
        >
          Lesson notes
        </button>,
        document.body
      )}
      <ChatPanel
        open={showChat}
        onClose={() => setShowChat(false)}
        user={user}
        logsCorrections={isAdmin}
        // In the Spanish module, the Spanish tutor and the Spanish deck.
        course={course.id}
        cards={userCards}
        // Live rather than a snapshot, so the tutor follows you as you advance
        // through the session — with whether each card's answer has been shown.
        currentCard={tutorCard}
        // On Podcasts, the episode on screen instead, and the passage being
        // answered, handed up by the podcasts page. Only while Podcasts is
        // showing: a context left over from an episode must not ride along
        // with a question asked on Cards.
        podcast={podcastsOn ? tutorPodcast : null}
        // On the Spanish Exercises, the exercise being worked on, handed up
        // by the exercises page in the same way; on Dialogues, the text.
        exercise={exercisesOn || dialoguesOn ? tutorExercise : null}
        thread={tutorThread}
        // The insert hands back the row, so the deck takes it in place; only a
        // write that returned nothing falls back to a refetch.
        onCardAdded={tutorCardAdded}
        onCardUpdated={patchDeckCard}
        // A card the tutor removed leaves the deck in place, as the editor's
        // Remove leaves it: the set keeps its place, and if it was the card on
        // screen, the next one comes up unanswered.
        onCardRemoved={dropDeckCard}
        onNeedKey={() => { setShowChat(false); setShowKeyModal(true); }}
        reflow={chatReflow}
        sidebarWidth={sidebarWidth}
      />
      <ApiKeyModal
        open={showKeyModal}
        onClose={() => setShowKeyModal(false)}
        user={user}
        serverPays={serverPays}
      />
      <FsrsSettingsModal
        open={showFsrsSettings}
        onClose={() => setShowFsrsSettings(false)}
        settings={fsrs}
      />
      <CahierUpload
        open={showUpload}
        user={user}
        cahier={cahier}
        caderno={spanish}
        onClose={() => setShowUpload(false)}
        hasExisting={userCards.length > 0}
        initialTab={uploadInitialTab}
        onSuccess={(result) => {
          setShowUpload(false);
          reloadDeck();
          if (result.linked) return alert(uploadDoneText(result, spanish) + classNote(result));
          alert(uploadResultText(result));
        }}
      />
      {showFeedbackModal && (
        <FeedbackReviewModal user={user} onClose={() => setShowFeedbackModal(false)} onOwnCardChanged={reloadDeck} />
      )}
      {showUsersModal && (
        <UsersModal onClose={() => setShowUsersModal(false)} />
      )}
      {editingCard && (
        <EditCardModal
          card={editingCard}
          language={course.language}
          onClose={() => setEditingCard(null)}
          onSave={async (newFront, newBack) => {
            // Pass originals + batch_id through from the modal itself, so
            // saveCardEdit doesn't depend on a React-state lookup that
            // might miss.
            const ok = await saveCardEdit(
              editingCard.row_id,
              newFront,
              newBack,
              {
                originalFront: editingCard.f,
                originalBack: editingCard.b,
                batchId: editingCard.batch_id,
              }
            );
            if (ok === true) setEditingCard(null);
            return ok;
          }}
          onDelete={async () => {
            if (!confirm("Remove this card from your deck? Your answers on it are kept, and the same word in your notes won't bring it back.")) return;

            // Only the admin is asked why, in the correction codes the notes
            // checks read, and only the admin's correction is logged
            // (/api/parse-corrections accepts no one else). A student used to
            // get the list of codes too, and their pick was refused without a
            // word; Cancel on it called off a removal they had just said yes
            // to (2026-10-06).
            let removalCategory = null;
            if (isAdmin) {
              // duplicate_detected is the default: by far the commonest
              // reason. Anything not on the menu falls back to it.
              const CATEGORY_MENU = [
                "duplicate_detected",
                "should_split_polysemy",
                "should_merge_gendered",
                "wrong_disambiguator",
                "wrong_card_type",
                "reversed_front_back",
                "spelling_correction",
                "other",
              ];
              const categoryInput = window.prompt(
                `Why are you removing this card?\n\nPick one:\n  ${CATEGORY_MENU.join(
                  "\n  "
                )}\n\n(press Enter to accept the default)`,
                "duplicate_detected"
              );
              // Pressing Cancel returns null — treat as abort.
              if (categoryInput === null) return;
              removalCategory = CATEGORY_MENU.includes(categoryInput.trim())
                ? categoryInput.trim()
                : "duplicate_detected";
            }

            const ok = await deleteCard(editingCard.row_id);
            if (!ok) return;
            // Logged only once the removal has worked, as a saved edit is, so a
            // failed removal leaves no "delete" in the ledger.
            if (isAdmin && removalCategory) {
              logCorrection({
                category: removalCategory,
                action: CORRECTION_ACTIONS.DELETE,
                card_id: editingCard.row_id,
                batch_id: editingCard.batch_id || null,
                original_front: editingCard.f,
                original_back: editingCard.b,
                ...(spanish ? { course: "es" } : {}),
              });
            }
            setEditingCard(null);
          }}
        />
      )}
      {tourOpen && tourStepList.length > 0 && (
        <Tour key={tourRun} steps={tourStepList} app={tourState} onClose={() => setTourOpen(false)} />
      )}
    </>
  );

  // The frame every module page shares: the same three children as every other
  // page (sidebar, main, modals), in the same places, with the French / Spanish
  // flag in the corner it has on every page. Built here, not as a component of
  // its own, so React sees exactly the tree it saw before.
  const modulePage = (page) => (
    <div style={shellStyle}>
      {sidebar}
      <main style={{ ...mainStyle, position: "relative" }}>
        {onCourse && (
          // Clear of the tutor or notes panel, which main makes room for.
          <div style={{ ...S.cornerFlag, right: (mainStyle.paddingRight || 0) + 24, top: phone ? cornerFlagTopPhone : S.cornerFlag.top }}>
            <LanguageFlag course={course.id} onCourse={onCourse} />
          </div>
        )}
        {page}
      </main>
      {modals}
    </div>
  );

  // ── PODCASTS (owner only, 2026-10-09) ───────────────────────────────
  // Every page of the module is PodcastsPage's: Episodes, My podcasts, a
  // podcast, an episode with its questions, and the episode's audio.
  //
  // The same three children as every other page (sidebar, main, modals), in
  // the same places, so React keeps the sidebar, the tutor, the lesson notes
  // and the tour mounted across the switch: anything added beside them, or a
  // wrapper round them, would remount the tutor and lose a question being
  // typed. The page sits INSIDE main, so the tutor's reflow (main's right
  // padding) moves it aside like any page; a play bar fixed to the window
  // would sit under the tutor instead.
  if (podcastsOn) {
    return modulePage(
      <Suspense fallback={null}>
      <PodcastsPage
        user={user}
        view={podView}
        setView={setPodView}
        follows={podFollows?.follows || NO_FOLLOWS}
        followsMissing={!!podFollows?.missing}
        reloadFollows={podFollows?.reload}
        deckCards={userCards}
        archivedCards={archivedCards}
        onCardAdded={tutorCardAdded}
        onTutorContext={onTutorPodcast}
        openChat={openChat}
        onNeedKey={openKeyModal}
        course={course.id}
      />
      </Suspense>
    );
  }

  // ── EXERCISES (Spanish, 2026-10-24) ─────────────────────────────────
  // The same three children as every other page, as with Podcasts above.
  if (exercisesOn) {
    return modulePage(
      <Suspense fallback={null}>
        <xs.Exercises
          user={user}
          view={exView}
          setView={setExView}
          onNeedKey={openKeyModal}
          onTutorContext={onTutorExercise}
          openChat={openChat}
          mastered={mastered}
          notes={hasLessonNotes(exNotesLesson)
            ? { open: showLessonPanel, onToggle: toggleLessonPanel, toggleRef: lessonToggleRef }
            : null}
        />
      </Suspense>
    );
  }

  // ── DIALOGUES (Spanish, 2026-11-07) ─────────────────────────────────
  // The same three children again.
  if (dialoguesOn) {
    return modulePage(
      <Suspense fallback={null}>
        <xs.Dialogues
          user={user}
          view={dgView}
          setView={setDgView}
          onNeedKey={openKeyModal}
          onTutorContext={onTutorExercise}
          openChat={openChat}
          mastered={mastered}
          notes={hasLessonNotes(dgNotesLesson)
            ? { open: showLessonPanel, onToggle: toggleLessonPanel, toggleRef: lessonToggleRef }
            : null}
        />
      </Suspense>
    );
  }

  // ── A LESSON'S TEST (Spanish, 2026-11-25; French, 2026-12-01) ────────
  // lib/lessonTest.js. Everything is answered on the page, flashcards too.
  if (mode === "lessontest") {
    const lesson = lessonById(testLesson);
    const LessonTestPage = LESSON_TEST_PAGES[course.id] || LESSON_TEST_PAGES.fr;
    if (lesson) {
      const sectionOfFront = new Map((lesson.cards || []).map(([f, , , section]) => [f, section || ""]));
      return modulePage(
        <Suspense fallback={null}>
          <LessonTestPage
            key={lesson.id}
            user={user}
            lesson={lesson}
            tests={lessonTests}
            saveTests={saveLessonTests}
            cards={userCards.filter((c) => lessonIdOf(c) === lesson.id)}
            sectionOf={(c) => sectionOfFront.get(c.f) || ""}
            direction={dirRef.current}
            testCards={testCards}
            onBack={() => setMode("lessons")}
            onNeedKey={openKeyModal}
          />
        </Suspense>
      );
    }
  }

  // ── LESSONS ──────────────────────────────────────────────────────────
  // The catalogue. A lesson you have added is studied from here or from the
  // sidebar; one you haven't is added, which copies its cards into your deck.
  if (mode === "lessons") {
    return (
      <div style={shellStyle}>
        {sidebar}
        <main style={mainStyle}>
          <div style={S.mainInnerScroll} className="page-pad">
            <div style={S.pageHead}>
              <h1 style={S.statsHeading}>Lessons</h1>
              {onCourse && <LanguageFlag course={course.id} onCourse={onCourse} style={S.pageHeadFlag} />}
            </div>
            {LESSON_GROUPS.map((group) => (
              <Fragment key={group.title || "lessons"}>
              {group.title && (group.folds ? (
                <button
                  style={S.lessonGroupToggle}
                  onClick={() => togglePageGroup(group.title)}
                  aria-expanded={!pageClosedGroups.has(group.title)}
                  data-lesson-group-heading={group.title}
                >
                  {group.title}
                  <span style={pageClosedGroups.has(group.title) ? S.lessonGroupChevron : { ...S.lessonGroupChevron, ...S.sideChevronOpen }} aria-hidden="true">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                  </span>
                </button>
              ) : (
                <h2 style={S.lessonGroupHeading} data-lesson-group-heading={group.title}>{group.title}</h2>
              ))}
              {/* A list, one panel per stage (owner, 2026-11-26, Option 3 of
                  three mockups, after Option 1 was built: "actually can we go
                  with option 3"). Each lesson is a row: its title, its card
                  count ("we should just indicate 43 cards"), the Daily cards
                  switch, then Test (Spanish) and Study as links. No
                  description, credit or note ("remove the grey explainer text
                  everywhere"). Lessons ship with the app and sync themselves
                  into the deck on load, so there is no "add" step: Study says
                  Adding… until they have. */}
              {!(group.folds && pageClosedGroups.has(group.title)) && (
              <div style={S.lessonList} data-lesson-list={group.title || "lessons"}>
              {group.lessons.map((lesson, i) => {
              const owned = userCards.filter((c) => lessonIdOf(c) === lesson.id);
              const added = owned.length > 0;
              // Whether its cards come up on Cards (lib/lessonChoice.js).
              const on = lessonsOn.has(lesson.id);
              return (
                <div key={lesson.id} style={i ? { ...S.lessonRow, ...S.lessonRowNext } : S.lessonRow} className="lesson-row" data-tour-lesson={lesson.id}>
                  <div style={S.lessonCardName}>
                    {/* A Mastered lesson's name is grey: done, moving on (owner,
                        2026-11-28: "grey the lesson 1 text in lessons to
                        indicate it's mastered"). */}
                    <div style={mastered.has(lesson.id) ? { ...S.lessonRowTitle, color: "rgba(3,22,50,0.42)" } : S.lessonRowTitle} data-lesson-title-mastered={mastered.has(lesson.id) ? "1" : undefined}>
                      {lesson.title}
                      {mastered.has(lesson.id) && <MasteredBadge small style={{ marginLeft: 8, position: "relative", top: -2 }} />}
                    </div>
                    {choiceFailed === lesson.id && (
                      <div style={{ ...S.lessonCount, ...S.lessonSwitchFailed }} data-lesson-include-note>That didn't save. Try again.</div>
                    )}
                  </div>
                  <div style={S.lessonCount} data-lesson-count>{`${lesson.cards.length} cards`}</div>
                  <div data-tour-include={lesson.id}>
                    <button
                      role="switch"
                      aria-checked={on}
                      data-lesson-include={lesson.id}
                      style={S.lessonSwitch}
                      onClick={() => setLessonChoice(lesson.id, !on)}
                      title={on ? "Its cards come up on Cards each day" : "Its cards come up only when you study the lesson"}
                    >
                      <span style={on ? {...S.switchTrack, ...S.switchTrackOn} : S.switchTrack}>
                        <span style={on ? {...S.switchKnob, ...S.switchKnobOn} : S.switchKnob} />
                      </span>
                      Daily
                    </button>
                  </div>
                  <div style={{ ...S.lessonActs, minWidth: 104 }}>
                    {/* Every lesson has a test (lib/lessonTest.js): Spanish's
                        since 2026-11-25, French's since 2026-12-01. */}
                    <button
                      data-lesson-test-open={lesson.id}
                      style={S.lessonLink}
                      disabled={!added}
                      onClick={() => openLessonTest(lesson.id)}
                      title="Test this lesson"
                    >
                      {/* Never "Carry on test": a test left is ended
                          (openLessonTest), so Test always starts a new one. */}
                      Test
                    </button>
                    <button
                      data-tour-study={lesson.id}
                      style={S.lessonLink}
                      disabled={!added}
                      onClick={() => enterLesson(lesson.id)}
                    >
                      {added ? "Study" : "Adding…"}
                    </button>
                  </div>
                </div>
              );
            })}
              </div>
              )}
              </Fragment>
            ))}
          </div>
        </main>
        {modals}
      </div>
    );
  }

  // ── STATS ───────────────────────────────────────────────────────────
  if (mode === "stats") {
    const now = Date.now();
    const todayISO = localISODate();

    // The days of Exercises and Dialogues answers count as studied too
    // (owner, 2026-11-25; French since 2026-12-01), { [YYYY-MM-DD]: { items,
    // sentences } }.
    const answerDays = esMastery?.days ?? null;
    const todayAnswers = answerDays?.[todayISO] ?? null;

    // Streak: based on actual review days stored in Supabase
    // (loaded into reviewDates state on mount, appended to by answer()),
    // and in Spanish the days of exercise and dialogue answers.
    let streak = 0;
    for (let i = 0; i < 365; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = localISODate(d);
      if (reviewDates.has(iso) || answerDays?.[iso]) streak++;
      // Not having studied yet TODAY doesn't end a streak — the day isn't over.
      else if (iso !== todayISO) break;
    }

    // Seen / ~N remembered / not yet seen, for the whole deck and each area.
    const areas = progressByArea(statsCards, now);
    const history = statsHistory;

    // Today, from the record of answers: the cards studied, in three (new
    // cards, reviews back from an earlier day, and retries), and how many
    // first tries were right. A retry isn't a first try. Every figure names
    // what it counts and they add up: 64 cards = 21 new + 29 reviews + 14
    // retries, and right first time is out of the 50 new and reviews (owner,
    // 2026-10-06). Until the record is read, or if it can't be, each card's
    // own last answer stands in: one per card and way round answered today,
    // with no split.
    let today;
    if (history) {
      const d = history.days.at(-1)?.iso === todayISO ? history.days.at(-1) : { cards: 0, fresh: 0, reviews: 0, practice: 0, retries: 0, right: 0 };
      today = { ...d, tries: d.fresh + d.reviews + (d.practice || 0) };
    } else {
      let tries = 0, right = 0;
      for (const c of userCards) for (const dir of directionsOf(c)) {
        const side = sideOf(c, dir);
        if (!reviewedToday(side.last_review, new Date(now))) continue;
        tries++;
        if (side.last_answer_correct === true) right++;
      }
      today = { cards: tries, tries, right, fresh: null };
    }

    // The last 7 days: ~N remembered now against the end of the day a week
    // ago, for the whole deck and each area, worked out from the record.
    const weekAgo = history ? history.rememberedAt(endOfDayAgo(7, now)) : null;
    const gain = (nowRem, thenRem) => Math.round(nowRem) - Math.round(thenRem || 0);
    const firstDayLong = history?.days.length
      ? new Date(history.days[0].start).toLocaleDateString(undefined, { day: "numeric", month: "long" })
      : null;
    // "Since you started" only if the record goes back to the first day
    // studied: the streak's days go back further for anyone who studied before
    // every answer was kept (2026-09-14).
    const startedThen = history?.days.length > 0 && ![...reviewDates].some((d) => d < history.days[0].iso);

    // The chart: ~N remembered at the end of each day, and now for today, so
    // its last point is the figure above it.
    const points = history ? history.days.map((d) => ({ ...d })) : [];
    if (points.length) points[points.length - 1].remembered = areas.all.remembered;

    // At the pace of the last 14 days, when every card will have been seen.
    const allSeenDate = history ? allSeenBy({ history, notSeen: areas.all.notSeen, now }) : null;

    // Which classes each group holds, in dates: the line between them moves
    // with the calendar, and a card changes group when its class turns two
    // weeks old, so the page says where the line is today.
    const areaSpan = (() => {
      const { since, earliestOlder } = areaDates(userCards, now);
      const day = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long" });
      const month = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
      const dayBefore = (() => { const d = new Date(`${since}T12:00:00`); d.setDate(d.getDate() - 1); return localISODate(d); })();
      return {
        recent: `Classes since ${day(since)}`,
        earlier: earliestOlder ? `${month(earliestOlder)} to ${day(dayBefore)}` : `Classes before ${day(since)}`,
      };
    })();
    // Progress by Lesson: a group that folds (Basic Lessons) as one row, its
    // lessons added together, then every other lesson, then the two class
    // groups. Each with its change over the last 7 days.
    // Each lesson's rows are its test's sections, Vocab, Grammar and
    // Sentences, over the same questions, with every test answer counting
    // (owner, 2026-11-29; French since 2026-12-01; lib/courseMastery.js
    // lessonRowsFor), a rating from its lowest part (lib/lessonMastery.js),
    // and a line with its last test.
    const esRows = esMastery ? esMastery.rowsFor({ tests: lessonTests, lessons: LESSONS, cards: statsCards, now }) : null;
    const testLine = (r) => {
      if (!r?.parts) return null;
      const day = new Date(r.at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      const figures = partsOf(r.design).filter((p) => r.parts[p.id]).map((p) => `${p.label} ${r.parts[p.id].right}/${r.parts[p.id].total}`);
      return `${r.passed ? "Test passed" : "Test not passed"} ${day}: ${figures.join(", ")}`;
    };
    const lessonRow = (l) => {
      const m = esRows?.[l.id];
      if (!m) {
        return {
          key: `lesson:${l.id}`, label: l.title, summary: areas.lessons[l.id],
          delta: weekAgo ? gain(areas.lessons[l.id].remembered, weekAgo.byArea[`lesson:${l.id}`]) : null,
        };
      }
      // The Vocab row's week: its word cards' ~N remembered then and now.
      const then = weekAgo ? m.vocabIds.reduce((n, id) => n + (weekAgo.byCard.get(id) || 0), 0) : null;
      return {
        key: `lesson:${l.id}`, label: l.title, summary: m.vocab,
        delta: weekAgo ? gain(m.vocab.remembered, then) : null,
        parts: { grammar: m.grammar, sentences: m.sentences },
        rating: esMastery.rate({ words: m.vocab, grammar: m.grammar, sentences: m.sentences }),
        mastered: mastered.has(l.id),
        test: testLine(lessonTests?.[l.id]?.result),
      };
    };
    // A group's Grammar or Sentences: its lessons' added together.
    const sumParts = (rows, k) => {
      const list = rows.map((r) => r.parts?.[k]).filter(Boolean);
      if (!list.length) return null;
      const firsts = list.map((x) => x.first).filter((x) => x != null), lasts = list.map((x) => x.last).filter((x) => x != null);
      const add = (f) => list.reduce((n, x) => n + (x[f] || 0), 0);
      return { total: add("total"), right: add("right"), almost: add("almost"), tried: add("tried"), hinted: add("hinted"), cards: add("cards"),
        first: firsts.length ? Math.min(...firsts) : null, last: lasts.length ? Math.max(...lasts) : null };
    };
    const lessonGroups = [];
    const lessonRows = [];
    for (const g of LESSON_GROUPS) {
      const rows = g.lessons.filter((l) => areas.lessons[l.id]?.total > 0).map(lessonRow);
      if (!rows.length) continue;
      if (!g.folds) { lessonRows.push(...rows); continue; }
      const sum = (k) => rows.reduce((n, r) => n + r.summary[k], 0);
      // Lessons, not parts: Spanish Lesson 7's three parts are one lesson.
      const lessonCount = new Set(rows.map((r) => r.label.split(" · ")[0])).size;
      lessonGroups.push({
        key: `group:${g.title}`, label: g.title, sub: `${lessonCount} ${lessonCount === 1 ? "lesson" : "lessons"}`, lessons: rows,
        summary: { total: sum("total"), seen: sum("seen"), remembered: sum("remembered"), notSeen: sum("notSeen") },
        delta: weekAgo ? rows.reduce((n, r) => n + r.delta, 0) : null,
        ...(rows.some((r) => r.parts?.sentences) ? { parts: { grammar: sumParts(rows, "grammar"), sentences: sumParts(rows, "sentences") } }
          : rows.some((r) => r.parts) ? { parts: { grammar: sumParts(rows, "grammar"), text: sumParts(rows, "text") } } : null),
      });
    }
    const classRows = ["recent", "earlier"].map((k) => ({
      key: k, label: AREA_LABEL[k], sub: areaSpan[k], summary: areas[k],
      delta: weekAgo ? gain(areas[k].remembered, weekAgo.byArea[k]) : null,
    })).filter((r) => r.summary.total > 0);

    return (
      <div style={shellStyle}>
        {sidebar}
        <main style={mainStyle}>
          <div style={S.mainInnerScroll} className="page-pad">
            <div style={S.pageHead}>
              <h1 style={S.statsHeading}>Progress</h1>
              {onCourse && <LanguageFlag course={course.id} onCourse={onCourse} style={S.pageHeadFlag} />}
            </div>

            {/* Row 1: Today · Right first time today · Streak */}
            <div style={S.statsRow3}>
              <div style={S.metricCard} data-stats-today>
                <div style={S.metricLabel}>Today</div>
                <div><span style={S.metricVal}>{today.cards.toLocaleString()}</span> <span style={S.metricUnit}>{today.cards === 1 ? "card" : "cards"}</span></div>
                <div style={S.metricSub}>
                  {today.cards === 0 ? (todayAnswers ? "" : "nothing studied yet today") : today.fresh == null ? "" : splitText(today)}
                </div>
                {todayAnswers && (
                  <div style={S.metricSub} data-stats-today-answers>
                    {[todayAnswers.items && `${todayAnswers.items.toLocaleString()} exercise ${todayAnswers.items === 1 ? "item" : "items"}`,
                      todayAnswers.sentences && `${todayAnswers.sentences.toLocaleString()} dialogue ${todayAnswers.sentences === 1 ? "sentence" : "sentences"}`]
                      .filter(Boolean).join(" · ")}
                  </div>
                )}
              </div>
              {(() => {
                // Cards, and in Spanish exercise items and dialogue sentences:
                // each one's first answer today (lib/lessonMastery.js
                // answerDays), so a lesson's test counts in full.
                const firstItems = todayAnswers?.itemsFirst || 0, firstSentences = todayAnswers?.sentencesFirst || 0;
                const tries = today.tries + firstItems + firstSentences;
                const right = today.right + (todayAnswers?.itemsRight || 0) + (todayAnswers?.sentencesRight || 0);
                return (
                  <div style={S.metricCard} data-stats-first-time>
                    <div style={S.metricLabel}>Right first time today</div>
                    <div style={S.metricVal}>{tries > 0 ? `${Math.round((right / tries) * 100)}%` : "—"}</div>
                    <div style={S.metricSub}>
                      {tries === 0 ? "nothing answered yet today"
                        : today.tries === 0 ? ""
                        : `${today.right.toLocaleString()} of ${today.tries.toLocaleString()} ${today.tries === 1 ? "card" : "cards"}` +
                          (today.fresh == null ? "" : ` (${[`${today.fresh} new`, `${today.reviews} ${today.reviews === 1 ? "review" : "reviews"}`, ...(today.practice ? [`${today.practice} practice`] : [])].join(" + ")})`)}
                    </div>
                    {(firstItems > 0 || firstSentences > 0) && (
                      <div style={S.metricSub} data-stats-first-time-answers>
                        {[firstItems && `${(todayAnswers.itemsRight || 0).toLocaleString()} of ${firstItems.toLocaleString()} exercise ${firstItems === 1 ? "item" : "items"}`,
                          firstSentences && `${(todayAnswers.sentencesRight || 0).toLocaleString()} of ${firstSentences.toLocaleString()} dialogue ${firstSentences === 1 ? "sentence" : "sentences"}`]
                          .filter(Boolean).join(" · ")}
                      </div>
                    )}
                  </div>
                );
              })()}
              <div style={S.streakCard}>
                <div style={{display:"flex", color:"rgba(253,248,246,0.75)"}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" /></svg></div>
                <div style={S.streakNum}>{streak}</div>
                <div style={S.streakSub}>day streak</div>
              </div>
            </div>

            {/* ~N remembered, day by day */}
            {history && points.length > 0 && (
              <RememberedChart
                points={points}
                week={{ gain: gain(areas.all.remembered, weekAgo.all), met: history.newMetBetween(endOfDayAgo(7, now), now) }}
                all={{ remembered: aboutRemembered(areas.all), met: history.newMetBetween(-Infinity, now) }}
                allLabel={startedThen ? "Since you started" : `Since ${firstDayLong}`}
              />
            )}

            {/* All cards: seen / ~N remembered / not yet seen, and when all will be seen */}
            <div style={S.pipelineCard} data-stats-all>
              <div style={S.pipeTitle}>All your cards</div>
              <Bands summary={areas.all} height={28} />
              <div style={S.pipeLegend}>
                <div style={S.pipeLegItem}><div style={{...S.pipeDot, background:T.color.primary}} />~{aboutRemembered(areas.all).toLocaleString()} remembered</div>
                <div style={S.pipeLegItem}><div style={{...S.pipeDot, background:T.color.primary, opacity:0.3}} />{Math.max(0, areas.all.seen - aboutRemembered(areas.all)).toLocaleString()} seen, not currently remembered</div>
                <div style={S.pipeLegItem}><div style={{...S.pipeDot, background:T.color.surfaceHigh}} />{areas.all.notSeen.toLocaleString()} not yet seen</div>
              </div>
              <p style={S.statsFootnote}>A word or phrase counts as remembered once you'd get it right from {course.language} and from English. It's an estimate: it rises when you study and falls when you don't.</p>
              {allSeenDate && (
                <div style={S.finishLine} data-stats-finish>
                  At your current pace, all seen by <b>{allSeenDate.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</b>.
                </div>
              )}
            </div>

            {/* The days studied since the first answer on record */}
            {history && history.days.length > 0 && (
              <StudyCalendar days={history.days} extra={answerDays} since={startedThen ? `since you started on ${firstDayLong}` : `since ${firstDayLong}`} />
            )}

            {/* Each lesson, Basic Lessons folded together, and the class groups */}
            {(lessonGroups.length > 0 || lessonRows.length > 0 || classRows.length > 0) && (
              <ProgressByLesson groups={lessonGroups} rows={[...lessonRows, ...classRows]} parts={!!esMastery} />
            )}

            <button style={S.resetBtn} onClick={resetAll}>{spanish ? "Reset all Spanish progress" : "Reset all progress"}</button>
          </div>
        </main>
        {modals}
      </div>
    );
  }

  // ── STUDY MODE ──────────────────────────────────────────────────────
  // French shown as the prompt gets its English gloss stripped — otherwise the
  // card answers itself. English shown as the prompt loses any note naming the
  // French form ("to re-elect (past participle: réélu)"), for the same reason.
  // The answer side keeps everything, apart from a sentence-final full stop,
  // which neither side shows. In Spanish both sides show only the first of
  // the answers the card accepts; marking still takes them all.
  // The question, as the review of an answer quotes it (lib/cardText.js
  // shownPrompt): an answer is judged by this alone.
  const { front, back } = card ? facesOf(card) : { front: "", back: "" };
  // Typing mode: user enabled it AND the card exists. All cards are
  // typable — if the back is a long explanation, the user can hit
  // "Show answer" to skip. The old isTypable guard (back ≤ 25 chars)
  // silently disabled type mode on many cards, making the toggle button
  // appear broken.
  const effectiveTypeMode = typeMode && !!card;

  // What the completion panel says it did: a count of the answers given, and
  // how many were right the first time. Answers, not cards: a block of 50
  // includes its retries. Right first time counts each card's first answer of
  // the day, flipped or typed.
  const blockSummary = stats.firstAnswered > 0
    ? `${stats.answered} ${stats.answered === 1 ? "answer" : "answers"}, ${stats.firstGot} right first time`
    : `${stats.answered} ${stats.answered === 1 ? "answer" : "answers"}`;
  const areaLabel = (area) =>
    area === "recent" ? AREA_LABEL.recent
      : area === "earlier" ? AREA_LABEL.earlier
      : LESSONS.find((l) => `lesson:${l.id}` === area)?.title || "Lesson";
  const moreOrFewer = (n, word) => `about ${Math.abs(n)} ${n >= 0 ? "more" : "fewer"} ${word}`;

  const cardLesson = card ? LESSONS.find((l) => l.id === lessonIdOf(card)) || null : null;
  // What to type, above the prompt of a grammar card: "Present tense, with
  // je", "Write the adverb for this adjective". "vivre → je" never said which
  // tense, and "relatif → adverbe" read as a word to translate. In italics, like
  // the tap hint, so it reads as the app talking rather than part of the card.
  // Grammar cards are only ever shown French side.
  const instruction = card && card.shownDir === "fr" ? cardInstructionFor(card) : null;

  // Which language the typed answer is supposed to be in.
  //
  // Not the same question as which side is showing. A vocab card shown
  // French-side wants English back, but a drill shown French-side wants
  // FRENCH back: "regarder (impératif) → tu" answers "regarde". The input
  // used to read "Type English…" on every one of those, which is a plain
  // instruction to type the wrong language.
  //
  // The arrow is the test, the same marker classifyCard treats as definitive
  // for a conjugation drill.
  const answerLang = (c) =>
    !c ? "English"
      : c.shownDir === "en" ? course.language
      : String(c.f || "").includes("→") ? course.language
      : "English";

  // The card face is the same affordance as the "Show answer" button, so in
  // type mode tapping it has to run giveUpTyped. A bare flip() would turn the
  // card over while leaving typeResult null — the answer visible, but the app
  // still believing the card was unanswered, so the action row never appears.
  // Once the answer is showing, the card is the same affordance as
  // "Continue →": tapping it grades and moves on, so you can work through a
  // session without moving the pointer off the card.
  const onCardClick = () => {
    if (!effectiveTypeMode) return flip();
    // With an answer typed but not checked, tapping the card checks it. It
    // used to be Show answer: the typed text was ignored and a miss recorded.
    if (!typeResult) return typedAnswer.trim() ? submitTyped() : giveUpTyped();
    // Turned back to its question with the turn-back arrow: a tap turns it
    // over again. Moving on from there would record the answer from a card
    // the student was only re-reading.
    if (!flipped) return flip();
    answer(typedRecalled, "typed");
  };

  return (
    <div style={shellStyle}>
      {sidebar}
      <main style={mainStyle}>
        {/* Top app bar — kind of card, settings menu, sticky glass */}
        <div style={S.topBar} className="page-pad">
          <div style={S.topBarInner}>
          {/* The row scrolls in a narrow window rather than squeezing; the gear
              sits outside it, as the scrolling would clip its menu. */}
          <div style={S.topBarLeft} className="chip-row">
          {/* The kind of card: the one choice left on the bar. Hidden inside a
              lesson, where it does not survive contact: of the 108 impératif
              cards, 80 classify as grammar and 28 as phrase, so Vocab hands
              you an empty session and the other two collapse to "drills or
              sentences" — a distinction the lesson's own sections make far
              better. enterLesson() clears it so nothing narrows the deck
              invisibly while the control that would show it is gone.
              Everything or only the student's own cards is "Include lessons"
              in the settings menu. */}
          {lessonFilter === "all" && (
            <div style={S.typeGroup} data-type-filter>
              {[["all", "All"], ...typeChoices.map((t) => [t, TYPE_LABEL[t] === "Phrase" ? "Phrases" : TYPE_LABEL[t]])]
                .map(([k, label]) => (
                  <button
                    key={k}
                    style={typeFilter === k ? {...S.dirBtn, ...S.dirBtnA} : S.dirBtn}
                    onClick={() => setTypeFilter(k)}
                    title={k === "all"
                      ? "Everything, mixed — best for long-term retention"
                      : `Only ${label.toLowerCase()} this session`}
                  >
                    {label}
                  </button>
                ))}
            </div>
          )}
          {/* Which lesson you are in — a label, not a control. It sat beside
              the "Lesson notes" toggle as an identically shaped pill with an ×
              on it, so the two read as a pair of switches when only one is.
              Leaving a lesson is the Cards nav item, which is where going back
              to the whole deck belongs. */}
          {lessonFilter !== "all" && (
            <div style={S.lessonName}>
              {LESSONS.find((l) => l.id === lessonFilter)?.title || lessonFilter}
              {mastered.has(lessonFilter) && <MasteredBadge small style={{ marginLeft: 8 }} />}
            </div>
          )}

          {/* The lesson's progress. Read when the block was dealt and again at
              its checkpoint — never per answer, because a figure that moves
              on every card reads as noise rather than progress. Plain
              "N/M remembered" (owner, 2026-10-04). */}
          {lessonFilter !== "all" && (() => {
            const snap = (sessionDone && checkpoint ? checkpoint.after : blockStartRef.current)?.lessons?.[lessonFilter];
            return snap ? (
              <div style={S.lessonProgress} data-lesson-progress>
                {aboutRemembered(snap).toLocaleString()}/{snap.total.toLocaleString()} remembered
              </div>
            ) : null;
          })()}
          {lessonFilter !== "all" && (
            <button
              data-lesson-toggle
              ref={lessonToggleRef}
              style={showLessonPanel ? {...S.chipToggle, ...S.chipToggleA} : S.chipToggle}
              onClick={toggleLessonPanel}
              title="The lesson, beside the cards"
            >
              Lesson notes
            </button>
          )}
          </div>
          {onCourse && <LanguageFlag course={course.id} onCourse={onCourse} />}
          <div style={S.settingsWrap} ref={settingsRef}>
            <button
              data-settings-toggle
              style={showSettings ? {...S.gearBtn, ...S.gearBtnA} : S.gearBtn}
              onClick={() => setShowSettings((v) => !v)}
              aria-label="Settings"
              aria-expanded={showSettings}
              title="Settings"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
            {/* Kept in the page when closed, only hidden, so its switches can
                be reached the same way whether or not it is showing. */}
            <div style={showSettings ? S.settingsMenu : {...S.settingsMenu, display:"none"}} data-settings-menu role="dialog" aria-label="Settings" aria-hidden={!showSettings}>
              <div style={S.settingsSec}>
                <div style={S.settingsSeg}>
                  {[["fr", `${course.language} → English`], ["en", `English → ${course.language}`], ["mix", "Mixed"]].map(([k, label]) => (
                    <button key={k} data-dir-choice={k} style={dir === k ? {...S.dirBtn, ...S.dirBtnA, ...S.settingsSegBtn} : {...S.dirBtn, ...S.settingsSegBtn}} onClick={() => setDir(k)}>{label}</button>
                  ))}
                </div>
              </div>
              {/* A change made once the card's answer has been seen waits for
                  the next card (toggleTypeMode, the effect on dir); the
                  switch shows where it is going. */}
              <div style={{...S.settingsSec, ...S.settingsSecRule}}>
                <SettingsSwitch label="Type answer" on={pendingTypeMode ?? typeMode} onClick={toggleTypeMode} data-type-toggle />
                {TTS_AVAILABLE && (
                  <SettingsSwitch label="Auto-speak" on={autoSpeak} onClick={() => setAutoSpeak((v) => !v)} data-auto-speak />
                )}
                {/* Everything (on) or only the student's own cards (off):
                    lib/lessonChoice.js. Inside a lesson it means nothing. */}
                {lessonFilter === "all" && !spanish && (
                  <SettingsSwitch label="Include lessons" on={scope === "all"} onClick={() => setScope(scope === "all" ? "cahier" : "all")} data-scope />
                )}
              </div>
              <div style={{...S.settingsSec, ...S.settingsSecRule}}>
                <div style={S.settingsCap}>Cards in a set</div>
                <div style={S.settingsSeg}>
                  {SET_SIZES.map((n) => (
                    <button key={n} data-set-size={n} style={setSize === n ? {...S.dirBtn, ...S.dirBtnA, ...S.settingsSegBtn} : {...S.dirBtn, ...S.settingsSegBtn}} onClick={() => setSetSize(n)}>{n}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* What the cahier brought in. The cards are already in the deck and
            already scheduled; this says so once, and goes when dismissed —
            new cards arriving silently read as the app inventing work. */}
        {cahier.arrived && (
          <div style={S.cahierNotice} data-cahier-notice role="status">
            <span>
              {cahierArrivalText(cahier.arrived, spanish)}
            </span>
            <button style={S.cahierDismiss} onClick={cahier.dismissArrived} aria-label="Dismiss">✕</button>
          </div>
        )}

        <div style={S.mainInner} className="study-column">
          {/* Sub-toolbar: session counter and back control */}
          <div style={S.subToolbar} className="chip-row">
            {card && (() => {
              // Where you are in the block. Retries sit inside the block rather
              // than after it, so this is one running count to the checkpoint;
              // a retry says so beside the count.
              const retriesComing = deck.slice(idx + 1).filter((c) => c._retry).length;
              const hasBreakdown =
                sessionCounts.lapse + sessionCounts.review + sessionCounts.new > 0;
              return (
                <>
                <button
                  style={idx > 0 ? S.backBtn : {...S.backBtn, ...S.backBtnOff}}
                  onClick={goBack}
                  disabled={idx === 0}
                  title={idx > 0 ? "Go back to the previous card" : "You're on the first card"}
                >
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3 5 8l5 5"/></svg>
                  Previous card
                </button>
                <div style={S.subToolbarRight}>
                  {/* Where you are in the block. Gone at the checkpoint, where
                      the last card's position means nothing. */}
                  {deckLoadFailed && (
                    <span style={S.unsavedNotice} data-deck-unread role="status">
                      Couldn't read your cards just now — trying again
                    </span>
                  )}
                  {unsavedCount > 0 && (
                    <span style={S.unsavedNotice} data-unsaved role="status">
                      {unsavedCount === 1 ? "1 answer not saved yet" : `${unsavedCount} answers not saved yet`} — retrying
                    </span>
                  )}
                  {!sessionDone && <span style={S.counter}>
                    {`Card ${idx+1} of ${deck.length}`}
                    {card._retry && (
                      <span style={S.counterBreakdown} data-retry>{" · retry"}</span>
                    )}
                    {!card._retry && card._bucket === "practice" && (
                      <span style={S.counterBreakdown} data-practice>{" · practice"}</span>
                    )}
                    {!card._retry && hasBreakdown && (
                      <span style={S.counterBreakdown}>
                        {" · "}
                        {[
                          sessionCounts.lapse > 0 && `${sessionCounts.lapse} relearning`,
                          sessionCounts.review > 0 && `${sessionCounts.review} review`,
                          sessionCounts.new > 0 && `${sessionCounts.new} new`,
                        ].filter(Boolean).join(" · ")}
                      </span>
                    )}
                    {retriesComing > 0 && (
                      <span style={S.counterBreakdown}>
                        {` · ${retriesComing} ${retriesComing === 1 ? "retry" : "retries"} to come`}
                      </span>
                    )}
                  </span>}
                </div>
                </>
              );
            })()}
          </div>

          {sessionDone ? (
            // The queue is worked out. This REPLACES the card rather than
            // sitting under it: leaving the last card on screen with Again /
            // Got It still live let you grade the same card over and over,
            // writing an FSRS review each time.
            <div style={S.cardArea}>
              {/* The last card marked for review ends the set: said here too. */}
              {reviewMark && (
                <div style={S.reviewMarkNotice} data-review-mark role="status">{reviewMark}</div>
              )}
              <div style={S.sessionDone} data-checkpoint>
                <p style={S.checkpointHead}>{blockSummary}</p>
                {checkpoint?.changes.length > 0 && (
                  <div style={S.checkpointAreas}>
                    {checkpoint.changes.map((d) => (
                      <div key={d.area} style={S.checkpointArea}>
                        <div style={S.checkpointAreaName}>{areaLabel(d.area)}</div>
                        <div style={S.checkpointAreaDelta}>
                          {[
                            d.seenDelta !== 0 && `${d.seenDelta} more seen`,
                            d.rememberedDelta !== 0 && moreOrFewer(d.rememberedDelta, "remembered"),
                          ].filter(Boolean).join(" · ")}
                        </div>
                        <div style={S.checkpointAreaTotal}>
                          {d.after.seen.toLocaleString()} of {d.after.total.toLocaleString()} seen · about {aboutRemembered(d.after).toLocaleString()} remembered
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {checkpoint && checkpoint.next.queue.length === 0 && !checkpoint.practiceLeft && (
                  <p style={S.checkpointNote}>
                    <strong>You're all caught up.</strong> Nothing is due, and there are no new cards
                    {lessonFilter !== "all" ? " left in this lesson" : scope === "cahier" ? " left in your cahier" : ""}.
                  </p>
                )}
                {checkpoint && (checkpoint.next.queue.length > 0 || checkpoint.practiceLeft) && (
                  <button style={S.resetSBtn} onClick={startNextBlock}>Continue</button>
                )}
                {/* Every card of the lesson once more, as practice that
                    changes no schedule (practiceSession). */}
                {checkpoint && checkpoint.next.queue.length === 0 && !checkpoint.practiceLeft && lessonFilter !== "all" && (
                  <button style={S.resetSBtn} onClick={goThroughAgain} data-go-again>Go through the lesson again</button>
                )}
              </div>
            </div>
          ) : card ? (
            <div style={S.cardArea}>
              {/* Decorative blur shapes (per Stitch design) */}

              <div style={S.cardTopSpacer} />
              <div style={S.cardWrap} onClick={onCardClick} data-tour="card">
                <div style={{...S.card, transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)", transition: skipFlipAnim.current ? "none" : S.card.transition, cursor: "pointer"}}>
                  <div style={{...S.cardFront, pointerEvents: flipped ? "none" : "auto"}}>
                    {cardLesson && <div className="card-badge" style={S.cardBadge}>{cardLesson.title}</div>}
                    {instruction && <div className="card-instruction" style={S.cardInstruction} data-card-instruction>{instruction}</div>}
                    <div style={S.cardText}>{front}</div>
                    {TTS_AVAILABLE && card.shownDir === "fr" && (
                      <div className="card-audio" style={S.cardAudio}>
                        <button
                          style={S.cardAudioBtn}
                          onClick={(e) => { e.stopPropagation(); speakCard(); }}
                          title={`Play ${course.language} pronunciation`}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></svg>
                        </button>
                        {STT_AVAILABLE && PRONUNCIATION_ENABLED && (
                          <button
                            style={recState === "recording" ? {...S.cardAudioBtn, ...S.cardAudioMicActive} : {...S.cardAudioBtn, ...S.cardAudioMic}}
                            onClick={(e) => { e.stopPropagation(); if (recState === "recording") stopRecording(); else startRecording(); }}
                            title="Record yourself speaking"
                          >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" x2="12" y1="19" y2="22" /></svg>
                          </button>
                        )}
                      </div>
                    )}
                    {noVoice && card.shownDir === "fr" && <div style={S.cardVoiceNote} data-no-voice>This browser has no {course.language} voice, so it can&rsquo;t read the card aloud.</div>}
                    {!effectiveTypeMode && <div className="card-hint" style={S.cardHint}>Tap to reveal the answer</div>}
                    {effectiveTypeMode && !typeResult && <div className="card-hint" style={S.cardHint}>{typedAnswer.trim() ? "Tap to check your answer" : "Tap to show answer"}</div>}
                    {!effectiveTypeMode && <ShortcutsTooltip />}
                    {!showFeedback && <ReportCardButton onReport={reportCard} nextToInfo={!effectiveTypeMode} />}
                    {answerSeen && <TurnCardButton onTurn={flip} toAnswer />}
                  </div>
                  <div style={{...S.cardBack, pointerEvents: flipped ? "auto" : "none"}}>
                    {cardLesson && <div className="card-badge" style={S.cardBadge}>{cardLesson.title}</div>}
                    <div style={S.cardTextB}>{back}</div>
                    {TTS_AVAILABLE && card.shownDir === "en" && (
                      <div className="card-audio" style={S.cardAudio}>
                        <button
                          style={S.cardAudioBtn}
                          onClick={(e) => { e.stopPropagation(); speakCard(); }}
                          title={`Play ${course.language} pronunciation`}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></svg>
                        </button>
                      </div>
                    )}
                    {noVoice && card.shownDir === "en" && <div style={S.cardVoiceNote} data-no-voice>This browser has no {course.language} voice, so it can&rsquo;t read the card aloud.</div>}
                    {/* Spanish cards are edited in the Spanish deck, and the
                        edit logged as Spanish (2026-10-22). */}
                    <div style={S.cardActionsFloat}>
                      <button
                        style={S.cardActionBtn}
                        onClick={(e) => { e.stopPropagation(); setEditingCard(card); }}
                        title="Edit this card"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /><path d="m15 5 4 4" /></svg>
                      </button>
                    </div>
                    {!showFeedback && <ReportCardButton onReport={reportCard} />}
                    {answerSeen && <TurnCardButton onTurn={flip} />}
                  </div>
                </div>
              </div>

              {/* Everything under the card lives in one fixed-height well.
                  The area centres its contents, so when the typed-answer row
                  (one input) was replaced by the result banner plus the
                  "should have been accepted" link plus Continue, the whole
                  column re-centred and the card jumped 45px up the page.
                  Reserving the tallest state's height keeps the card still and
                  lets only the controls change. */}
              <div style={S.belowCard} data-tour="well">
              {/* "Mark for review" moves on to the next card, so what it did
                  is said under the card, where a verdict shows (owner,
                  2026-12-09: "status updates should be at the bottom of the
                  card in the standardized position"). Above the card it was a
                  floating banner; in the top bar's small print it went unseen
                  (feedback #62, 2026-11-18: "just moves to the next card
                  without indicating anything was marked"). It fits the space
                  the well keeps free, so the card doesn't move, and it stays
                  until the next card is checked, when that card's verdict
                  takes its place, so the answer box doesn't move while you
                  type. */}
              {reviewMark && !typeResult && (
                <div style={S.reviewMarkUnder} data-review-mark role="status">{reviewMark}</div>
              )}
              {/* Pronunciation panel — appears below card when recording or showing results */}
              {PRONUNCIATION_ENABLED && (recState !== "idle") && (
                <PronunciationPanel
                  recState={recState}
                  result={pronResult}
                  error={pronError}
                  referenceText={card.f.includes("→") ? card.b : card.f}
                  onCancel={cancelRecording}
                  onRetry={() => { setRecState("idle"); setPronResult(null); setPronError(""); setTimeout(startRecording, 100); }}
                  onSpeakWord={speakText}
                  onDismiss={() => { setRecState("idle"); setPronResult(null); setPronError(""); }}
                />
              )}

              {effectiveTypeMode ? (
                typeResult ? (
                  <div style={S.typeFeedback}>
                    <div style={disputeAccepted || typeResult==="correct" ? S.typeCorrect : typeResult==="close" ? S.typeClose : typeResult==="revealed" ? S.typeRevealed : S.typeWrong}>
                      {/* The card has already flipped to the correct answer, so
                          repeating it here wastes the line. Show what you
                          actually typed instead — that's the useful comparison.
                          "revealed" is the exception: nothing was typed.
                          An answer "My answer should be accepted" got accepted
                          turns green: it stayed a red ✗ and looked like a miss
                          still, though Continue saves it as right. */}
                      {disputeAccepted ? `✓ Accepted — you wrote: ${typedAnswer.trim()}` : (
                        <>
                          {typeResult==="correct" && "✓ Correct!"}
                          {typeResult==="close" && (typedAnswer.trim() ? `✓ Close enough — you wrote: ${typedAnswer.trim()}` : "✓ Close enough")}
                          {typeResult==="wrongArticle" && (typedAnswer.trim() ? `✗ Wrong article — you wrote: ${typedAnswer.trim()}` : `✗ Wrong article — answer: ${back}`)}
                          {typeResult==="wrongAccent" && `✗ The accent changes the tense — you wrote: ${typedAnswer.trim()}`}
                          {typeResult==="wrong" && (typedAnswer.trim() ? `✗ You wrote: ${typedAnswer.trim()}` : `✗ Answer: ${back}`)}
                          {typeResult==="revealed" && `Answer: ${back}`}
                        </>
                      )}
                    </div>
                    {(() => {
                      const gotIt = typedRecalled;
                      const missed = typeResult === "wrong" || typeResult === "close" || typeResult === "wrongArticle" || typeResult === "wrongAccent";
                      return (
                        <>
                          {/* Beside the result, at its own size. Stacked under
                              it, the two took 99px of the well between them. */}
                          <button style={S.continueBtn} onClick={() => answer(gotIt, "typed")} data-tour="continue">
                            Continue →
                          </button>
                          {/* The follow-ups sit BELOW Continue, in one centred
                              row at 12px: Continue is what you press nearly
                              every time, so it comes first after the result.
                              One row for all three rather than a row each,
                              because belowCard is a fixed 110px well and every
                              extra line would push the card off its place.
                              A dispute in progress replaces the row with its
                              status, in the same spot. */}
                          {feedbackState === null ? (
                            (missed || gotIt) && (
                              <div data-graded-links style={S.typeLinksRow}>
                                {missed && (
                                  <button style={S.typeLink} onClick={submitFeedback}>
                                    My answer should be accepted
                                  </button>
                                )}
                                {gotIt && (
                                  <button
                                    style={{ ...S.typeLink, ...S.typeLinkMuted }}
                                    onClick={markForReview}
                                    title="Record as incorrect; it comes back later in this set or when it is next due"
                                  >
                                    Mark for review
                                  </button>
                                )}
                                {/* Why? shows Claude's reason under the
                                    answer (askCardWhy). It used to open the
                                    tutor, which answered nothing until one
                                    of its questions was pressed. Gone while
                                    the reason is coming or showing; back
                                    after a failure, to try again. */}
                                {missed && typedAnswer.trim() && (!cardWhy || cardWhy.step === "error") && (
                                  <button data-card-why style={S.typeLink} onClick={askCardWhy}>
                                    Why?
                                  </button>
                                )}
                              </div>
                            )
                          ) : missed && (
                            <div style={S.feedbackRow}>
                              {feedbackState === "submitting" && <span style={S.feedbackPending}>Reviewing your answer…</span>}
                              {feedbackState === "submitted" && feedbackVerdict?.verdict === "accept" && (
                                <div style={S.feedbackMsg}>{feedbackVerdict.kept === false ? "Accepted this time, but it couldn’t be saved. Try again later." : "This answer will be accepted from now on."}</div>
                              )}
                              {feedbackState === "submitted" && (feedbackVerdict?.verdict === "reject" || feedbackVerdict?.verdict === "uncertain") && (
                                <div style={S.feedbackMsg}>
                                  <div style={S.feedbackReasoning}>{feedbackVerdict.reasoning}</div>
                                  {/* An answer already decided wrong for every student can't be accepted anyway. */}
                                  {!feedbackVerdict.decided && (
                                    <button style={S.feedbackOverrideBtn} onClick={forceAcceptAnswer}>
                                      Accept anyway
                                    </button>
                                  )}
                                </div>
                              )}
                              {feedbackState === "accepted" && (
                                <div style={S.feedbackMsg}>This answer will be accepted from now on.</div>
                              )}
                              {feedbackState === "error" && <span style={S.feedbackErr}>{feedbackErrMsg || "Couldn't send — try again"}</span>}
                            </div>
                          )}
                          {/* The reason, under the links, whether or not
                              "My answer should be accepted" was pressed. */}
                          {missed && cardWhy && (
                            <div style={S.feedbackRow} data-card-why-reason={cardWhy.step}>
                              {cardWhy.step === "asking" && <span style={S.feedbackPending}>Claude is working out why…</span>}
                              {cardWhy.step === "shown" && (
                                <div style={{ ...S.feedbackMsg, ...S.feedbackReasoning, ...S.whyReason }}><b>Why:</b> {cardWhy.reason}</div>
                              )}
                              {cardWhy.step === "error" && <span style={S.feedbackErr}>{cardWhy.message}</span>}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <>
                    <div style={S.typeInputRow} data-tour="answer-row">
                      <input
                        ref={studyInputRef}
                        style={S.typeInput}
                        value={typedAnswer}
                        onChange={e => setTypedAnswer(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Enter") submitTyped();
                          // Escape clears the box. It used to be Show answer,
                          // which threw away what was typed and recorded a
                          // miss — and Escape is the reflex for clearing a field.
                          else if (e.key === "Escape") setTypedAnswer("");
                        }}
                        placeholder={`Type ${answerLang(card)}…`}
                        autoFocus
                        // No help with the answer: Chrome's red underline and
                        // spelling suggestions, its list of earlier entries,
                        // and the phone keyboard turning French into English.
                        autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                      />
                      <button style={S.typeSubmit} onClick={submitTyped}>Check</button>
                    </div>
                    <div style={S.giveUpRow}>
                      <button style={S.giveUpBtn} onClick={giveUpTyped} data-tour="show-answer">
                        Show answer
                      </button>
                    </div>
                  </>
                )
              ) : (
                <>
                  {/* Grading is offered only once the answer has been seen —
                      Got It on an unturned card is a recall FSRS records
                      without one having happened. Before that, one button
                      turns the card, in the same row so nothing moves. */}
                  {answerSeen ? (
                    <>
                      <div style={S.actionRow} data-tour="grade">
                        <button style={S.actionAgainRect} onClick={() => answer(false)}>
                          Again
                        </button>
                        <button style={S.actionGotRect} onClick={() => answer(true)}>
                          Got It
                        </button>
                      </div>
                      <p style={S.flipHint}>Only press Got It if you knew it before turning the card.</p>
                    </>
                  ) : (
                    <div style={S.actionRow}>
                      <button style={S.actionGotRect} onClick={flip} data-show-answer data-tour="show-answer">
                        Show answer
                      </button>
                    </div>
                  )}
                  </>
              )}
              </div>
            </div>
          ) : (
            <div style={S.empty}>
              <p><strong>You're all caught up.</strong> Nothing is due, and there are no new cards here.</p>
              {/* A new student's deck holds only lessons, and only the basic
                  ones are on until they switch another on
                  (lib/lessonChoice.js): say where that is. */}
              {lessonFilter === "all" && scope === "all" && lessonsOff && (
                <p data-lessons-off-note>Lessons come up here once you switch them on, on the Lessons page.</p>
              )}
              <button style={S.resetSBtn} onClick={resetSession}>Check again</button>
            </div>
          )}
        </div>

      </main>
      {modals}
    </div>
  );
}

// ─── FEEDBACK ENTRY ────────────────────────────────────────────────────────
// One entry in the feedback log, the same in the "View feedback" modal and on
// the Feedback Review page. The entry itself is read-only; in View feedback,
// Claude's review and the owner's buttons sit beneath it (`children`, see
// FeedbackReview). Feedback about the app is still fixed by a Claude session,
// which resolves the entry with scripts/resolve-feedback.mjs.
//
// Layout: the message is the headline, then who and when (to the minute), then
// the attached card as two lines beside a screenshot thumbnail stretched to the
// card's height. The thumbnail is the whole affordance — click it for the full
// screenshot.
//
// Entries are numbered 1, 2, 3 down the list as it stands: open feedback only,
// newest first. That is the number the owner quotes to a Claude session ("fix
// feedback 2"), and scripts/resolve-feedback.mjs lists open feedback with the
// same numbers in the same order. They are positions, not ids, so they change
// as entries arrive or are resolved.
const FEEDBACK_THUMB_WIDTH = 120;

const feedbackTime = (iso) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

function ScreenshotLightbox({ src, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  // Portalled, but React events still bubble up the component tree — through
  // the feedback modal's overlay, whose click closes the modal. Stop them here.
  return createPortal(
    <div
      data-feedback-lightbox
      style={S.fbLightbox}
      onClick={(e) => { e.stopPropagation(); onClose(); }}
    >
      <img src={src} alt="Feedback screenshot, full size" style={S.fbLightboxImg} />
    </div>,
    document.body
  );
}

function FeedbackEntry({ item, number, last, children }) {
  const [zoomed, setZoomed] = useState(false);
  const ctx = item.card_context;
  const type = ctx ? classifyCard({ cat: ctx.category, f: ctx.front, b: ctx.back }) : null;
  const meta = [item.user_email || "anonymous", feedbackTime(item.created_at)];
  if (!ctx && !item.screenshot) meta.push("no card attached");

  return (
    <div data-feedback-entry style={{ ...S.fbEntry, ...(last ? { borderBottom: "none" } : null) }}>
      <div data-feedback-number style={S.fbEntryNumber}>{number}</div>
      <div style={{ minWidth: 0 }}>
      <div style={S.fbEntryMsg}>{item.message}</div>
      <div style={S.fbEntryMeta}>{meta.join(" · ")}</div>
      {(ctx || item.screenshot) && (
        <div
          style={{
            ...S.fbEntryRow,
            gridTemplateColumns: ctx && item.screenshot
              ? `minmax(0, 1fr) ${FEEDBACK_THUMB_WIDTH}px`
              : ctx ? "minmax(0, 1fr)" : `${FEEDBACK_THUMB_WIDTH}px`,
          }}
        >
          {ctx && (
            <div data-feedback-card style={S.fbEntryCard}>
              <div style={S.fbEntryCardLabel}>
                {/* A Spanish card says so (sent from the Spanish module). */}
                {ctx.course === "es" && <span>Spanish · </span>}
                <span style={{ color: TYPE_COLOR[type] }}>{TYPE_LABEL[type]}</span>
                {ctx.shown_dir && (
                  <span> · shown {ctx.shown_dir === "fr" ? (ctx.course === "es" ? "Spanish" : "French") : "English"} first</span>
                )}
              </div>
              <div style={S.fbEntryCardText} title={ctx.back ? `${ctx.front} · ${ctx.back}` : ctx.front}>
                {ctx.front}
                {ctx.back && <span style={{ color: T.color.onSurfaceVariant }}> · {ctx.back}</span>}
              </div>
            </div>
          )}
          {item.screenshot && (
            <button
              type="button"
              data-feedback-thumb
              title="View full size"
              onClick={() => setZoomed(true)}
              style={{ ...S.fbEntryThumb, ...(ctx ? null : { height: 72 }) }}
            >
              <img src={item.screenshot} alt="Feedback screenshot" style={S.fbEntryThumbImg} />
            </button>
          )}
        </div>
      )}
      {children}
      </div>
      {zoomed && <ScreenshotLightbox src={item.screenshot} onClose={() => setZoomed(false)} />}
    </div>
  );
}

// ─── OPEN FEEDBACK ─────────────────────────────────────────────────────────
// Feedback that has been dealt with is marked resolved rather than deleted, and
// leaves the list. Both admin views read through this, so they cannot disagree
// about what "open" means. See migration_009.
//
// A database without migration_009 has no resolved_at column. Rather than show
// an empty list — indistinguishable from "nothing waiting", which is exactly how
// the dispute view hid its backlog — the list falls back to every entry and
// says why it cannot be cleared.
async function loadOpenFeedback() {
  const query = () =>
    supabase.from("beta_feedback").select("*").order("created_at", { ascending: false }).limit(50);
  const open = await query().is("resolved_at", null);
  if (open.error && /resolved_at/.test(open.error.message || "")) {
    const all = await query();
    return { data: all.data || [], error: all.error, resolvable: false };
  }
  return { data: open.data || [], error: open.error, resolvable: true };
}

const NEEDS_MIGRATION_014 =
  "Claude can't review feedback yet: this database has no review column. Run migrations/migration_014_feedback_review.sql in the Supabase SQL editor.";

const NEEDS_MIGRATION_009 =
  "Showing resolved feedback too: this database has no resolved_at column yet. Run migrations/migration_009_beta_feedback_resolved.sql in the Supabase SQL editor.";

// ─── CLAUDE'S REVIEW OF FEEDBACK ──────────────────────────────────────────
// Every piece of feedback is reviewed by Claude when it is sent, or here when
// View feedback opens, for anything that has no review yet. Claude says whether
// the sender is right and what it needs (api/_lib/feedbackReview.js):
//   card  a corrected card. Apply writes it over the card, in place, so the
//         card keeps its schedule and history; it works on any student's deck.
//   remove  the card shouldn't be in the deck. "Remove card" archives it, so
//         its answers are kept. Revert undoes either (owner, 2026-10-04).
//   app   a change to the app or a lesson, which only a coding session can
//         make. "Copy for Claude" copies a brief to paste into one; that
//         session resolves the entry when it has fixed it.
//   none  nothing to change.
// Dismiss resolves any entry. Nothing changes until the owner presses a button
// (owner, 2026-10-04).


const REVIEW_LABEL = { card: "Card fix", remove: "Remove card", app: "App problem", none: "No change needed" };
const REVIEW_COLOR = { card: T.color.secondary, remove: T.color.secondary, app: T.color.primary, none: T.color.onSurfaceVariant };

// What "Copy for Claude" puts on the clipboard: enough for a fresh session to
// find the problem, fix it and resolve the entry.
function feedbackBrief(item) {
  const r = item.review || {};
  const ctx = item.card_context;
  return [
    `Fix feedback #${item.id} from ${item.user_email || "a student"}, sent ${feedbackTime(item.created_at)}:`,
    `"${item.message}"`,
    ctx ? `Card: ${ctx.front} · ${ctx.back}` : null,
    "",
    `Claude's review: ${r.reasoning || ""}`,
    r.brief ? `What needs changing: ${r.brief}` : null,
    "",
    `When it is fixed, resolve it: node scripts/resolve-feedback.mjs ${item.id} --note "what was done" --apply`,
  ].filter((l) => l !== null).join("\n");
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    area.remove();
    return ok;
  }
}

function FeedbackReview({ item, state, onApply, onDismiss, onReview, onRevert }) {
  const [copied, setCopied] = useState(false);
  const r = item.review;

  if (state.done) {
    return (
      <div data-feedback-review style={S.fbReview}>
        <div style={S.fbReviewDone}>
          {state.done === "dismissed"
            ? "Dismissed."
            : state.removed
              ? <>Taken out of the deck, answers kept: <b>{state.card.front}</b> · {state.card.back}</>
              : <>Applied. The card now reads <b>{state.card.front}</b> · {state.card.back}</>}
        </div>
        {state.done === "applied" && (
          <div style={S.fbReviewActions}>
            <button type="button" data-feedback-revert style={S.fbReviewBtn} disabled={!!state.busy} onClick={onRevert}>
              {state.busy === "revert" ? "Reverting…" : "Revert"}
            </button>
          </div>
        )}
        {state.error && <div style={S.fbReviewError}>{state.error}</div>}
      </div>
    );
  }
  if (state.reviewing) {
    return (
      <div data-feedback-review style={S.fbReview}>
        <div style={S.fbReviewMuted}>Claude is reviewing this…</div>
      </div>
    );
  }

  const busy = !!state.busy;
  const error = state.error && (
    <div style={S.fbReviewError}>
      {state.error}
      {(state.errorCode === "card_changed" || !r) && (
        <> <button type="button" style={S.fbReviewLink} onClick={onReview}>Review again</button></>
      )}
    </div>
  );

  if (!r) {
    return (
      <div data-feedback-review style={S.fbReview}>
        {error || <div style={S.fbReviewMuted}>Not reviewed yet.</div>}
        <div style={S.fbReviewActions}>
          {!state.error && <button type="button" style={S.fbReviewBtn} onClick={onReview}>Ask Claude</button>}
          <button type="button" style={S.fbReviewBtn} disabled={busy} onClick={onDismiss}>Dismiss</button>
        </div>
      </div>
    );
  }

  return (
    <div data-feedback-review={r.kind} style={S.fbReview}>
      <div style={{ ...S.fbReviewLabel, color: REVIEW_COLOR[r.kind] }}>Claude · {REVIEW_LABEL[r.kind]}</div>
      {r.reasoning && <div style={S.fbReviewText}>{r.reasoning}</div>}
      {r.kind === "card" && r.fix && (
        <div style={S.fbReviewFix}>
          <span style={S.fbReviewFixLabel}>Now</span>
          <span style={S.fbReviewFixText}>{r.card?.front} · {r.card?.back}</span>
          <span style={S.fbReviewFixLabel}>After</span>
          <span style={{ ...S.fbReviewFixText, color: T.color.onSurface, fontWeight: 600 }}>{r.fix.front} · {r.fix.back}</span>
        </div>
      )}
      {r.kind === "remove" && r.card && (
        <div style={S.fbReviewFix}>
          <span style={S.fbReviewFixLabel}>Remove</span>
          <span style={{ ...S.fbReviewFixText, color: T.color.onSurface }}>{r.card.front} · {r.card.back}</span>
        </div>
      )}
      <div style={S.fbReviewActions}>
        {r.kind === "card" && r.fix && (
          <button type="button" data-feedback-apply style={S.fbReviewPrimary} disabled={busy} onClick={onApply}>
            {state.busy === "apply" ? "Applying…" : "Apply"}
          </button>
        )}
        {r.kind === "remove" && r.card && (
          <button type="button" data-feedback-apply style={S.fbReviewPrimary} disabled={busy} onClick={onApply}>
            {state.busy === "apply" ? "Removing…" : "Remove card"}
          </button>
        )}
        {r.kind === "app" && (
          <button
            type="button"
            data-feedback-copy
            style={S.fbReviewPrimary}
            onClick={async () => {
              if (await copyText(feedbackBrief(item))) {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }
            }}
          >
            {copied ? "Copied" : "Copy for Claude"}
          </button>
        )}
        <button type="button" data-feedback-dismiss style={S.fbReviewBtn} disabled={busy} onClick={onDismiss}>
          {state.busy === "dismiss" ? "Dismissing…" : "Dismiss"}
        </button>
      </div>
      {error}
    </div>
  );
}

// ─── FEEDBACK REVIEW MODAL (admin only) ───────────────────────────────────
// Shows open beta_feedback entries in a portal overlay, the owner's own first
// and other students' below. Triggered from the profile dropdown → "View
// feedback". Entries keep the numbers the script uses (newest first across
// the whole list), so the two sections' numbers interleave.
function FeedbackReviewModal({ user, onClose, onOwnCardChanged }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [resolvable, setResolvable] = useState(true);
  // A database without migration_014 has no review column, so nothing can be
  // reviewed or kept.
  const [reviewable, setReviewable] = useState(true);
  // Per entry, by id: { reviewing, busy, error, errorCode, done, card }.
  const [states, setStates] = useState({});
  const patch = (id, next) => setStates((all) => ({ ...all, [id]: { ...all[id], ...next } }));
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  // Development runs effects twice; each review is a paid call to Claude.
  const started = useRef(false);

  // asked: the owner pressed Ask Claude or Review again, which reviews even a
  // sender who has had their reviews for the day (api/_lib/feedbackReview.js).
  // Opening View feedback asks without it, so over the limit the entry keeps
  // what it had and waits as "Not reviewed yet".
  const review = useCallback(async (item, { asked = false } = {}) => {
    patch(item.id, { reviewing: true, error: null, errorCode: null });
    try {
      const { review: r } = await feedbackRequest({ action: "review", id: item.id, ...(asked ? { asked: true } : {}) });
      if (!mounted.current) return;
      setItems((list) => list.map((x) => (x.id === item.id ? { ...x, review: r } : x)));
      patch(item.id, { reviewing: false });
    } catch (e) {
      if (mounted.current) patch(item.id, { reviewing: false, error: `Claude couldn't review this: ${e.message}` });
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const { data, error, resolvable } = await loadOpenFeedback();
      if (error) {
        console.error("Failed to load feedback:", error);
        if (!mounted.current) return;
        setLoadError(error.message || "unknown error");
        setLoading(false);
        return;
      }
      const canReview = resolvable && (data.length === 0 || data.some((x) => "review" in x));
      setItems(data);
      setResolvable(resolvable);
      setReviewable(canReview);
      setLoading(false);
      if (!canReview) return;
      // Three at a time, oldest first: each is a call to Claude. A review from
      // before Claude could suggest what it can now is asked for afresh.
      const queue = data
        .filter((x) => !x.review || (x.review.version ?? 1) < FEEDBACK_REVIEW_VERSION)
        .reverse();
      queue.forEach((x) => patch(x.id, { reviewing: true }));
      const worker = async () => {
        while (queue.length && mounted.current) await review(queue.shift());
      };
      await Promise.all([worker(), worker(), worker()]);
    })();
  }, [review]);

  const act = async (item, action) => {
    patch(item.id, { busy: action, error: null, errorCode: null });
    try {
      const result = await feedbackRequest({ action, id: item.id });
      if (!mounted.current) return;
      if (action === "revert") patch(item.id, { busy: null, done: null, removed: false, card: null });
      else patch(item.id, { busy: null, done: action === "apply" ? "applied" : "dismissed", removed: !!result.removed, card: result.card });
      if (action !== "dismiss" && result.own) onOwnCardChanged?.();
    } catch (e) {
      if (mounted.current) patch(item.id, { busy: null, error: e.message, errorCode: e.code });
    }
  };

  const numbered = items.map((item, i) => ({ item, number: i + 1 }));
  const sections = [
    ["Your feedback", numbered.filter(({ item }) => item.user_id && item.user_id === user?.id)],
    ["Other students", numbered.filter(({ item }) => !(item.user_id && item.user_id === user?.id))],
  ];
  const openCount = items.filter((x) => !states[x.id]?.done).length;

  return createPortal(
    <div style={S.feedbackModalOverlay} onClick={onClose}>
      <div data-feedback-log style={S.feedbackModalBox} onClick={e => e.stopPropagation()}>
        <div style={S.fbLogHeader}>
          <h2 style={S.fbLogTitle}>Feedback</h2>
          {!loading && !loadError && <span style={S.fbLogCount}>{openCount} open</span>}
          <span style={{ flex: 1 }} />
          <button aria-label="Close" style={S.fbLogClose} onClick={onClose}>×</button>
        </div>
        {!resolvable && <div style={S.fbLogNote}>{NEEDS_MIGRATION_009}</div>}
        {resolvable && !reviewable && <div style={S.fbLogNote}>{NEEDS_MIGRATION_014}</div>}
        {loading ? (
          <div style={S.fbLogEmpty}>Loading…</div>
        ) : loadError ? (
          <div style={S.fbLogEmpty} data-feedback-load-error>Couldn't load the feedback: {loadError}</div>
        ) : items.length === 0 ? (
          <div style={S.fbLogEmpty}>No open feedback.</div>
        ) : (
          <div style={S.fbLogList}>
            {sections.map(([title, entries]) => (
              <section key={title} data-feedback-section={title}>
                <h3 style={S.fbLogSection}>{title}</h3>
                {entries.length === 0 && <div style={S.fbLogSectionEmpty}>Nothing open.</div>}
                {entries.map(({ item, number }, i) => (
                  <FeedbackEntry key={item.id} item={item} number={number} last={i === entries.length - 1}>
                    {reviewable && (
                      <FeedbackReview
                        item={item}
                        state={states[item.id] || {}}
                        onApply={() => act(item, "apply")}
                        onDismiss={() => act(item, "dismiss")}
                        onReview={() => review(item, { asked: true })}
                        onRevert={() => act(item, "revert")}
                      />
                    )}
                  </FeedbackEntry>
                ))}
              </section>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

// ─── USERS MODAL (admin only) ─────────────────────────────────────────────
function UsersModal({ onClose }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch("/api/admin-users", {
          headers: { Authorization: `Bearer ${session?.access_token}` },
        });
        // Parse defensively: a truncated or non-JSON response (e.g. a Vercel
        // error page) would otherwise surface the raw V8 parse error string
        // to the user.
        const responseText = await res.text();
        let data = null;
        try { data = JSON.parse(responseText); } catch { /* non-JSON response */ }
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        setUsers(data?.users || []);
      } catch (e) {
        setError(e.message);
      }
      setLoading(false);
    })();
  }, []);

  // French figure first; the Spanish one beside it when there is any.
  const es = (n) => (n ? <span style={{color:T.color.onSurfaceVariant, fontSize:12}}> + {n} Spanish</span> : null);

  const timeAgo = (iso) => {
    if (!iso) return "never";
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  return createPortal(
    <div style={S.feedbackModalOverlay} onClick={onClose}>
      <div style={{...S.feedbackModalBox, maxWidth:700}} onClick={e => e.stopPropagation()}>
        <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20}}>
          <h2 style={{margin:0, fontSize:24, fontFamily:T.font.serif, fontWeight:600, color:T.color.primary}}>Users</h2>
          <button style={{background:"none", border:"none", fontSize:24, cursor:"pointer", color:T.color.onSurfaceVariant, padding:"0 4px"}} onClick={onClose}>×</button>
        </div>
        {loading ? (
          <div style={{textAlign:"center", padding:32, color:T.color.onSurfaceVariant, fontFamily:T.font.sans}}>Loading…</div>
        ) : error ? (
          <div style={{textAlign:"center", padding:32, color:T.color.secondary, fontFamily:T.font.sans}}>{error}</div>
        ) : users.length === 0 ? (
          <div style={{textAlign:"center", padding:32, color:T.color.onSurfaceVariant, fontFamily:T.font.sans}}>No users yet.</div>
        ) : (
          <div style={{overflowX:"auto"}}>
            <table style={S.usersTable}>
              <thead>
                <tr>
                  <th style={S.usersTh}>Email</th>
                  <th style={S.usersTh}>Deck</th>
                  <th style={S.usersTh}>Studied</th>
                  <th style={S.usersTh}>Mastered</th>
                  <th style={S.usersTh}>Last active</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td style={S.usersTd}>{u.email}</td>
                    <td style={S.usersTdNum}>{u.deck_size}{es(u.deck_size_es)}</td>
                    <td style={S.usersTdNum}>{u.studied}{es(u.studied_es)}</td>
                    <td style={S.usersTdNum}>{u.mastered}{es(u.mastered_es)}</td>
                    <td style={S.usersTd}>
                      {u.last_review
                        ? timeAgo(u.last_review)
                        : u.last_sign_in
                          ? <>{timeAgo(u.last_sign_in)} <span style={{color:T.color.onSurfaceVariant, fontSize:12}}>· login only</span></>
                          : "never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

// ─── EDIT CARD MODAL ─────────────────────────────────────────────────────
function EditCardModal({ card, onClose, onSave, onDelete, language = "French" }) {
  const [front, setFront] = useState(card.f);
  const [back, setBack] = useState(card.b);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // A word or phrase card is a translation: French on one side, English on
  // the other, whichever way round it was asked. Any other card (a
  // conjugation drill, a lesson exercise) is a question and its answer, often
  // both in French, so "French / English" mislabelled it.
  const [frontLabel, backLabel] = isTwoWay(card) ? [language, "English"] : ["Question", "Answer"];

  const handleSave = async () => {
    if (!front.trim() || !back.trim()) {
      setError("Both fields are required");
      return;
    }
    setSaving(true);
    setError("");
    const ok = await onSave(front, back);
    if (ok !== true) {
      setError(ok?.error || "Save failed");
      setSaving(false);
    }
  };

  return (
    <div style={EM.overlay} onClick={saving ? null : onClose}>
      <div style={EM.modal} onClick={(e) => e.stopPropagation()}>
        <div style={EM.header}>
          <h2 style={EM.title}>Edit card</h2>
          <button style={EM.closeBtn} onClick={onClose} disabled={saving}>×</button>
        </div>
        <label style={EM.label}>{frontLabel}</label>
        <input
          style={EM.input}
          value={front}
          onChange={(e) => setFront(e.target.value)}
          disabled={saving}
        />
        <label style={EM.label}>{backLabel}</label>
        <textarea
          style={EM.textarea}
          value={back}
          onChange={(e) => setBack(e.target.value)}
          disabled={saving}
        />
        {error && <div style={EM.error}>{error}</div>}
        <div style={EM.footer}>
          <button style={EM.deleteBtn} onClick={onDelete} disabled={saving}>Remove card</button>
          <div style={{flex:1}} />
          <button style={EM.cancelBtn} onClick={onClose} disabled={saving}>Cancel</button>
          <button style={EM.saveBtn} onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

const EM = {
  overlay: { position: "fixed", inset: 0, background: "rgba(3, 22, 50, 0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 16 },
  modal: { background: T.color.surfaceLowest, borderRadius: T.radius.xl, maxWidth: 500, width: "100%", padding: 32, boxShadow: T.shadow.modal, fontFamily: T.font.sans },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  title: { margin: 0, fontSize: 24, color: T.color.primary, fontFamily: T.font.serif, fontWeight: 600, letterSpacing: "-0.015em" },
  closeBtn: { background: "none", border: "none", fontSize: 28, cursor: "pointer", color: T.color.onSurfaceVariant, padding: "0 8px", lineHeight: 1 },
  label: { display: "block", fontSize: 12, fontWeight: 600, color: T.color.primary, marginBottom: 6, marginTop: 14, },
  input: { width: "100%", padding: 12, fontSize: 17, border: "none", background: T.color.surfaceLow, borderRadius: T.radius.lg, boxSizing: "border-box", fontFamily: T.font.serif, color: T.color.onSurface },
  textarea: { width: "100%", minHeight: 80, padding: 12, fontSize: 14, border: "none", background: T.color.surfaceLow, borderRadius: T.radius.lg, boxSizing: "border-box", resize: "vertical", fontFamily: T.font.sans, color: T.color.onSurface, lineHeight: 1.5 },
  error: { padding: 12, background: T.color.errorContainer, color: T.color.onErrorContainer, borderRadius: T.radius.lg, fontSize: 13, marginTop: 14 },
  footer: { display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 20, alignItems: "center" },
  deleteBtn: { padding: "8px 14px", background: "transparent", color: T.color.secondary, border: "none", borderRadius: T.radius.md, cursor: "pointer", fontSize: 13, fontFamily: T.font.sans, fontWeight: 500 },
  cancelBtn: { padding: "12px 20px", background: "transparent", border: "none", borderRadius: T.radius.md, cursor: "pointer", fontSize: 14, color: T.color.onSurfaceVariant, fontFamily: T.font.sans, fontWeight: 500 },
  saveBtn: { padding: "12px 26px", background: T.gradient.ink, color: T.color.onPrimary, border: "none", borderRadius: T.radius.md, cursor: "pointer", fontSize: 14, fontWeight: 600, fontFamily: T.font.sans, letterSpacing: "0.01em" },
};

// ─── THE SIDEBAR'S STAGES (Spanish) ──────────────────────────────────────
// Spanish lessons are listed in the course's four stages, one open at a time,
// on Flashcards and on Exercises alike (data/lessons/es/stages.js).
//
// Which are open is kept in the app rather than in SideStages, so it stays
// put while the list is folded away. The open stage is the one holding the
// lesson you're on, until you open another; going to a lesson opens its
// stage; -1 is none open. A lesson in parts opens to them while you're in one
// of them, and otherwise when pressed: `flipped` holds the ones pressed the
// other way from that.
function useStageFolds(stages, current) {
  const [open, setOpen] = useState(() => Math.max(0, stageOf(stages, current)));
  useEffect(() => {
    const g = stageOf(stages, current);
    if (g >= 0) setOpen(g);
  }, [stages, current]);
  const [flipped, setFlipped] = useState(() => new Set());
  const flip = (key) => setFlipped((prev) => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  useEffect(() => { setFlipped(new Set()); }, [current]);
  return { open, setOpen, flipped, flip };
}

// A closed stage still shows the lesson you're in, under its full title, and
// `folded` (Exercises' fold) shows only that lesson. `data` names the test
// hooks: data-ex-nav, data-lesson-nav and so on.
// `marked(id)`: whether a lesson shows the Mastered badge (lib/lessonTest.js).
function SideStages({ stages, folds, folded = false, current, titleOf, onPick, tooltip, data, marked = null }) {
  const hook = (what, value) => ({ [`data-${data}-${what}`]: value });
  const lessonBtn = (id, title, style) => {
    const on = current === id;
    return (
      <button
        key={id}
        {...hook("nav", id)}
        className="side-btn"
        aria-current={on ? "page" : undefined}
        style={on ? { ...style, ...S.sideSubItemActive } : style}
        onClick={() => onPick(id)}
        title={tooltip?.(id)}
      >
        {title}
        {marked?.(id) && <MasteredBadge small style={{ marginLeft: 6 }} />}
      </button>
    );
  };
  if (folded) return titleOf(current) ? lessonBtn(current, titleOf(current), S.sideSubItem) : null;
  const nested = { ...S.sideSubItem, ...S.sideSubItemNested };
  return stages.map((stage, si) => {
    const open = si === folds.open;
    return (
      <Fragment key={stage.title}>
        <button
          className="side-btn"
          style={S.sideGroup}
          onClick={() => folds.setOpen(open ? -1 : si)}
          aria-expanded={open}
          {...hook("group", si)}
        >
          {stage.title}
          <span style={open ? { ...S.sideChevron, ...S.sideChevronOpen } : S.sideChevron} aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
          </span>
        </button>
        {stage.rows.map((row) => {
          if (!row.parts) return open || current === row.id ? lessonBtn(row.id, row.title, nested) : null;
          const here = row.parts.find((p) => p.id === current);
          if (!open) return here ? lessonBtn(here.id, titleOf(here.id), nested) : null;
          const partsOpen = !!here !== folds.flipped.has(row.key);
          return (
            <Fragment key={row.key}>
              <button
                className="side-btn"
                style={{ ...nested, display: "flex", alignItems: "center" }}
                onClick={() => folds.flip(row.key)}
                aria-expanded={partsOpen}
                {...hook("parts", row.key)}
              >
                {row.title}
                <span style={partsOpen ? { ...S.sideChevron, ...S.sideChevronOpen } : S.sideChevron} aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                </span>
              </button>
              {row.parts
                .filter((p) => partsOpen || p === here)
                .map((p) => lessonBtn(p.id, p.title, { ...nested, ...S.sideSubItemPart }))}
            </Fragment>
          );
        })}
      </Fragment>
    );
  });
}

// The French / Spanish switch (owner, 2026-10-22: option 2 of the mockup,
// ".claude/mockups/language-switch.html", "and use the colombian flag"): a
// round flag in the top-right corner of every page, as Duolingo and Babbel
// have it; a press opens the two languages, and picking the other one opens
// the app in it, where it was left. Drawn, not an emoji, so it looks the
// same on every computer.
const FLAGS = {
  fr: { name: "French", stripes: "v", colours: ["#0055A4", "#FFFFFF", "#EF4135"] },
  es: { name: "Spanish", stripes: "h", colours: ["#FCD116", "#FCD116", "#003893", "#CE1126"] },
};
function FlagIcon({ id, size = 22 }) {
  const f = FLAGS[id];
  const n = f.colours.length;
  // Each drawn flag gets its own crop name: the same flag is on screen twice
  // when the menu is open, and two crops sharing a name is not allowed.
  const clipId = `flag-${id}-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: "block", borderRadius: "50%", boxShadow: "0 0 0 1px rgba(3,22,50,0.12)" }}>
      <defs><clipPath id={clipId}><circle cx="12" cy="12" r="12" /></clipPath></defs>
      <g clipPath={`url(#${clipId})`}>
        {f.colours.map((c, i) => f.stripes === "v"
          ? <rect key={i} x={(24 / n) * i} y="0" width={24 / n + 0.2} height="24" fill={c} />
          : <rect key={i} x="0" y={(24 / n) * i} width="24" height={24 / n + 0.2} fill={c} />)}
      </g>
    </svg>
  );
}
// Closes a menu on an outside click or Escape. Mousedown rather than click so
// the menu is gone before whatever was underneath reacts, and containment
// rather than a target check so clicks on the menu's own items still run
// their handlers.
function useCloseOnOutside(open, ref, close) {
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) closeRef.current(); };
    const onKey = (e) => { if (e.key === "Escape") closeRef.current(); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, ref]);
}
function LanguageFlag({ course, onCourse, style }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useCloseOnOutside(open, ref, () => setOpen(false));
  return (
    <div style={style ? { ...S.flagWrap, ...style } : S.flagWrap} ref={ref}>
      <button
        data-language-flag={course}
        style={open ? { ...S.flagBtn, ...S.flagBtnA } : S.flagBtn}
        onClick={() => setOpen((v) => !v)}
        aria-label={`Learning ${FLAGS[course].name}`}
        aria-expanded={open}
        title={FLAGS[course].name}
      >
        <FlagIcon id={course} />
      </button>
      {open && (
        <div style={S.flagMenu} data-language-menu role="menu">
          {["fr", "es"].map((id) => (
            <button
              key={id}
              data-language={id}
              role="menuitem"
              style={S.flagItem}
              onClick={() => { setOpen(false); if (id !== course) onCourse(id); }}
            >
              <FlagIcon id={id} size={20} />
              <span>{FLAGS[id].name}</span>
              {id === course && <span style={S.flagTick} aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// One on/off row in the settings menu.
function SettingsSwitch({ label, on, onClick, ...rest }) {
  return (
    <button {...rest} role="switch" aria-checked={on} onClick={onClick} style={S.settingsRow}>
      <span style={S.settingsLabel}>{label}</span>
      <span style={on ? {...S.switchTrack, ...S.switchTrackOn} : S.switchTrack}>
        <span style={on ? {...S.switchKnob, ...S.switchKnobOn} : S.switchKnob} />
      </span>
    </button>
  );
}

// ─── REPORT THIS CARD ────────────────────────────────────────────────────
// A faint flag in the card's bottom-right corner, beside the ⓘ. Most feedback
// is about a card, and the only way in used to be a 12px link at the foot of
// the sidebar. Opens the feedback panel with this card attached. Stops the
// click so it never flips, continues or grades the card underneath it.
function ReportCardButton({ onReport, nextToInfo = false }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      data-report-card
      style={{ ...S.reportCardBtn, right: nextToInfo ? 50 : 14, opacity: hover ? 0.7 : 0.25 }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); onReport(); }}
      title="Report a problem with this card"
      aria-label="Report a problem with this card"
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 22V4" /><path d="M4 4h13l-2 4 2 4H4" />
      </svg>
    </button>
  );
}

// ─── TURN THE CARD BACK ──────────────────────────────────────────────────
// A small U-turn arrow in the card's top-left corner, once the answer has
// been seen: on the answer side it turns the card back to its question, and
// on the question side over to the answer again. Turning records nothing; the
// grade is still Got It / Again, or Continue after a typed answer. Never
// shown before the answer, where it would be a way to peek. Stops the click
// so the card underneath doesn't also flip, continue or grade.
function TurnCardButton({ onTurn, toAnswer = false }) {
  const label = toAnswer ? "See the answer again" : "See the question again";
  return (
    <button
      type="button"
      data-turn-card={toAnswer ? "answer" : "question"}
      style={{ ...S.cardActionBtn, ...S.cardTurnBtn }}
      onClick={(e) => { e.stopPropagation(); onTurn(); }}
      title={label}
      aria-label={label}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={toAnswer ? { transform: "scaleX(-1)" } : undefined}>
        <path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
      </svg>
    </button>
  );
}

// ─── SHORTCUTS TOOLTIP ────────────────────────────────────────────────────
// Small ⓘ circle in the bottom-right of the card area. Hover reveals
// keyboard shortcuts in a styled tooltip. Keeps the study view clean
// while remaining discoverable.
function ShortcutsTooltip() {
  const [show, setShow] = useState(false);
  return (
    <div style={S.infoWrap} onClick={(e) => e.stopPropagation()}>
      <div
        style={S.infoBtn}
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow(s => !s)}
      >
        ⓘ
      </div>
      {show && (
        <div style={S.infoTip}>
          <div><b>Space</b> flip card</div>
          <div><b>←</b> again</div>
          <div><b>→</b> or <b>Enter</b> got it</div>
        </div>
      )}
    </div>
  );
}

// ─── PRONUNCIATION PANEL ─────────────────────────────────────────────────
function PronunciationPanel({ recState, result, error, referenceText, onCancel, onRetry, onSpeakWord, onDismiss }) {
  if (recState === "recording") {
    return (
      <div style={S.pronPanel}>
        <div style={S.pronRecordingRow}>
          <div style={S.pronRecordingDot} />
          <span>Listening… speak the French clearly</span>
          <button style={S.pronStopBtn} onClick={onCancel}>Cancel</button>
        </div>
      </div>
    );
  }
  if (recState === "processing") {
    return (
      <div style={S.pronPanel}>
        <div style={S.pronProcessing}>
          <div style={S.spinner} />
          <span>Analyzing your pronunciation…</span>
        </div>
      </div>
    );
  }
  if (recState === "error") {
    return (
      <div style={S.pronPanel}>
        <div style={S.pronError}>
          <span>✗ {error || "Something went wrong"}</span>
          <div style={{display:"flex", gap:8}}>
            <button style={S.pronRetryBtn} onClick={onRetry}>Try again</button>
            <button style={S.pronDismissBtn} onClick={onDismiss}>Dismiss</button>
          </div>
        </div>
      </div>
    );
  }
  if (recState === "result" && result) {
    return (
      <div style={S.pronPanel}>
        <div style={S.pronHeader}>
          <div style={S.pronScoreBlock}>
            <div style={{...S.pronScoreBig, color: scoreColor(result.pronunciation)}}>
              {result.pronunciation ?? "—"}
            </div>
            <div style={S.pronScoreLabel}>Overall</div>
          </div>
          <div style={S.pronSubScores}>
            <ScoreCell label="Accuracy" value={result.accuracy} />
            <ScoreCell label="Fluency" value={result.fluency} />
            <ScoreCell label="Complete" value={result.completeness} />
          </div>
        </div>
        {result.words && result.words.length > 0 && (
          <div style={S.pronWordRow}>
            {result.words.map((w, i) => (
              <button
                key={i}
                style={{
                  ...S.pronWordChip,
                  background: scoreColor(w.accuracy),
                  opacity: w.errorType === "Omission" ? 0.4 : 1,
                }}
                onClick={() => onSpeakWord(w.word)}
                title={`${w.word} — ${w.accuracy ?? "—"}/100 · tap to hear`}
              >
                {w.word}
              </button>
            ))}
          </div>
        )}
        {result.transcribed && result.transcribed !== referenceText && (
          <div style={S.pronTranscribed}>
            Heard: <em>"{result.transcribed}"</em>
          </div>
        )}
        <div style={S.pronBtnRow}>
          <button style={S.pronRetryBtn} onClick={onRetry}>Try again</button>
          <button style={S.pronDismissBtn} onClick={onDismiss}>Done</button>
        </div>
      </div>
    );
  }
  return null;
}

function ScoreCell({ label, value }) {
  return (
    <div style={S.scoreCell}>
      <div style={{...S.scoreCellNum, color: scoreColor(value)}}>{value ?? "—"}</div>
      <div style={S.scoreCellLabel}>{label}</div>
    </div>
  );
}

const S = {
  loading: { textAlign:"center", padding:60, color:T.color.onSurfaceVariant, fontFamily:T.font.sans },

  // ── App shell: sidebar + main ─────────────────────────────────────
  // Fixed viewport height, not min-height: the study view sizes the card to
  // whatever space is left so the card and its buttons are always on screen
  // together. Anything that legitimately runs long (Stats) scrolls inside
  // main via mainInnerScroll rather than scrolling the whole page.
  shell: { display:"flex", height:"100vh", overflow:"hidden", boxSizing:"border-box", background:T.color.background },
  // The height a phone can see: 100vh in Safari runs on under its toolbar.
  shellPhone: { height:"100dvh" },
  phoneBar: { position:"fixed", top:0, left:0, right:0, zIndex:40, display:"flex", alignItems:"center", gap:4, height:`calc(${PHONE_BAR_HEIGHT}px + env(safe-area-inset-top))`, paddingTop:"env(safe-area-inset-top)", paddingLeft:6, paddingRight:16, boxSizing:"border-box", background:T.color.background, borderBottom:"1px solid rgba(3,22,50,0.07)" },
  phoneMenuBtn: { display:"flex", alignItems:"center", justifyContent:"center", width:44, height:44, padding:0, border:"none", background:"transparent", color:T.color.onSurface, cursor:"pointer", borderRadius:T.radius.md },
  phoneBarTitle: { fontFamily:T.font.serif, fontSize:17, fontWeight:600, color:T.color.onSurface },
  drawerScrim: { position:"fixed", top:0, right:0, bottom:0, left:0, zIndex:50, background:"rgba(3,22,50,0.32)", transition:`opacity ${PANEL_ANIM_MS}ms ${PANEL_EASING}` },
  // minHeight:0 is what lets the flex children actually shrink; without it a
  // flex item refuses to go below its content size and the card pushes the
  // buttons off the bottom instead of getting smaller.
  main: { flex:1, display:"flex", flexDirection:"column", minWidth:0, minHeight:0 },
  // Scrolls only on a window too short for the study view at its smallest —
  // the .study-column rule in styles.css. Always scrolling would clip the
  // blur shapes at the column's edges on every window.
  mainInner: { flex:1, minHeight:0, display:"flex", flexDirection:"column", padding:"12px 40px 16px", maxWidth:1100, width:"100%", margin:"0 auto", boxSizing:"border-box" },
  // Stats is genuinely long-form, so it scrolls within main.
  mainInnerScroll: { flex:1, minHeight:0, overflowY:"auto", padding:"32px 40px 60px", maxWidth:1100, width:"100%", margin:"0 auto", boxSizing:"border-box" },

  // ── Sidebar ───────────────────────────────────────────────────────
  // Fixed 256px column on desktop. The sticky positioning + 100vh height
  // means the sidebar stays fixed while the main content scrolls.
  // overflowX stays visible when minimized so the profile menu can open past
  // the 64px rail; the rail is short enough never to need to scroll.
  // Padding as longhands, not the shorthand: React diffs per property, so going
  // back from the rail's paddingTop:8 removed paddingTop without re-applying the
  // shorthand, the top padding fell to 0 and Cards slid up under the button.
  sideBarMin: { width:SIDEBAR_MIN_WIDTH, overflowY:"visible", paddingTop:8 },
  // The phone's drawer: over the page, slid in from the left by `transform`.
  sideBarPhone: { position:"fixed", top:0, left:0, bottom:0, zIndex:60, width:"min(300px, 86vw)", height:"100dvh", paddingTop:"calc(20px + env(safe-area-inset-top))", paddingBottom:"calc(16px + env(safe-area-inset-bottom))", boxShadow:"8px 0 32px rgba(3,22,50,0.16)", transition:`transform ${PANEL_ANIM_MS}ms ${PANEL_EASING}` },
  sideBar: { width:SIDEBAR_WIDTH, background:T.color.surfaceLow, borderRight:"1px solid rgba(3,22,50,0.07)", paddingTop:40, paddingRight:0, paddingBottom:24, paddingLeft:0, display:"flex", flexDirection:"column", flexShrink:0, position:"sticky", top:0, height:"100vh", overflowY:"auto", boxSizing:"border-box", transition:`width ${PANEL_ANIM_MS}ms ${PANEL_EASING}` },
  // Not flex:1 any more — the feedback dock below takes the free height, so the
  // panel can sit in it. The nav looks the same either way.
  // The two navs set the same keys, so going from one to the other leaves
  // nothing of the first behind (the 24b55b7 bug).
  sideNav: { display:"flex", flexDirection:"column", gap:4, flexGrow:0, flexShrink:1, flexBasis:"auto", minHeight:0, overflowY:"auto", overflowX:"hidden" },
  sideNavMin: { display:"flex", flexDirection:"column", gap:4, flexGrow:0, flexShrink:0, flexBasis:"auto", minHeight:"auto", overflowY:"visible", overflowX:"visible" },
  sideFeedbackDock: { flexGrow:1, flexShrink:1, flexBasis:"auto", minHeight:0, display:"flex", flexDirection:"column", justifyContent:"flex-end", padding:"24px 16px 12px", boxSizing:"border-box" },
  // All exercises and the arrow that folds the lessons under it. right:28
  // puts the arrow's middle 42px in, in the column every other arrow uses
  // (see sideChevron).
  sideItemWrap: { position:"relative", display:"flex", flexDirection:"column" },
  sideFoldBtn: { position:"absolute", top:"50%", right:28, transform:"translateY(-50%)", display:"flex", alignItems:"center", justifyContent:"center", width:28, height:28, padding:0, border:"none", background:"transparent", color:"rgba(3,22,50,0.6)", cursor:"pointer", borderRadius:T.radius.md },
  // Indented to sit under its parent nav item, and quieter than one: a lesson
  // is a place inside Lessons, not a peer of Cards and Stats.
  // Every nav style declares all FOUR border sides, even the three it does not
  // use, as longhands: React diffs style objects per property, so a side left
  // undeclared keeps whatever an earlier style set there. Declaring all four
  // means switching always overwrites instead of relying on a property being
  // absent.
  //
  // A lesson sitting under Lessons. Its text starts at 64px, which is exactly
  // where a nav item's LABEL starts — sideItem is padded 32 and its 18px icon
  // is followed by a 14px gap. That makes one clean vertical line down the
  // nav's text, with the lesson visibly a child of the item above it. At the
  // old 52 it aligned to neither the icon nor the label and just looked
  // dropped in the wrong place.
  //
  // Same 13px as the nav labels, deliberately: a glyph's left side bearing
  // scales with font size, so at 12px the L's ink started about a pixel right
  // of the L above it even though both text boxes began at exactly 64. The
  // hierarchy is carried by weight, colour and case instead of size.
  //
  // The active marker is the same right-hand bar the parent items use, rather
  // than a left bar 64px away from the text it was supposed to be marking.
  // Longhands, not the borderRight shorthand: React diffs per property, so a
  // shorthand base plus a longhand override strands the old value when the
  // item deactivates.
  sideSubItem: { display:"block", width:"100%", padding:"8px 32px 8px 64px", border:"none", borderTopWidth:0, borderTopStyle:"solid", borderTopColor:"transparent", borderBottomWidth:0, borderBottomStyle:"solid", borderBottomColor:"transparent", borderLeftWidth:0, borderLeftStyle:"solid", borderLeftColor:"transparent", borderRightWidth:4, borderRightStyle:"solid", borderRightColor:"transparent", background:"transparent", cursor:"pointer", fontFamily:T.font.sans, fontSize:13, fontWeight:500, color:"rgba(3,22,50,0.55)", textAlign:"left", boxSizing:"border-box" },
  // A lesson under a heading (Basic Lessons) sits one step further in.
  sideSubItemNested: { paddingLeft:80 },
  // A part of a lesson, under that lesson's row (Exercises' Lesson 7, 8, 12).
  sideSubItemPart: { paddingLeft:96 },
  // 36px on the right, as a lesson row's 32px plus the 4px kept for its red
  // bar, so the stage arrows sit in the same column as the lesson arrows.
  sideGroup: { display:"flex", alignItems:"center", width:"100%", padding:"8px 36px 4px 64px", border:"none", background:"transparent", cursor:"pointer", fontFamily:T.font.sans, fontSize:13, fontWeight:600, color:"rgba(3,22,50,0.7)", textAlign:"left", boxSizing:"border-box" },
  sideSubItemActive: { color:T.color.secondary, fontWeight:600, borderRightColor:T.color.secondary, background:"rgba(255,255,255,0.5)" },
  sideItem: { display:"flex", alignItems:"center", gap:14, padding:"12px 32px", border:"none", borderTopWidth:0, borderTopStyle:"solid", borderTopColor:"transparent", borderBottomWidth:0, borderBottomStyle:"solid", borderBottomColor:"transparent", borderLeftWidth:0, borderLeftStyle:"solid", borderLeftColor:"transparent", borderRightWidth:4, borderRightStyle:"solid", borderRightColor:"transparent", background:"transparent", cursor:"pointer", fontFamily:T.font.sans, fontSize:14, fontWeight:500, color:"rgba(3,22,50,0.6)", textAlign:"left", transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  // Minimized: the item is just its icon, centred in the rail. The right-edge
  // marker still shows which page you are on.
  sideItemMin: { justifyContent:"center", padding:"14px 0", gap:0 },
  sideItemActive: { color:T.color.secondary, borderRightColor:T.color.secondary, background:"rgba(255,255,255,0.5)" },
  sideIcon: { display:"flex", alignItems:"center", flexShrink:0 },
  // The arrow on Lessons: down while its lessons are folded away, up while they show.
  // Every sidebar arrow is 12px with its middle 42px in from the sidebar's
  // right edge (owner, 2026-11-12: they sat in three columns, 34, 38 and 42px
  // in, and the top one was 14px).
  sideChevron: { display:"flex", marginLeft:"auto", opacity:0.7, transition:"transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)" },
  sideChevronOpen: { transform:"rotate(180deg)" },
  // ── The Flashcards / Podcasts switch (owner only, 2026-10-09) ────────
  // A pill of buttons at the top of the nav, as in the approved mockup:
  // the selected button white and lifted, the others plain. Full width it reads
  // "Flashcards" / "Podcasts"; on the rail it stacks into icons.
  //
  // Every variant declares the SAME keys, all as longhands: React updates a
  // style property by property, so a key only one variant sets is left behind
  // when switching back (the 24b55b7 sidebar bug of 6 October: going from the
  // rail's paddingTop:8 back to the wide sidebar, React removed paddingTop but
  // did not re-apply the unchanged padding shorthand, so the top padding fell
  // to 0 and Cards slid up under the button on expanding). Toggled both ways — the width, and the button that's selected.
  //
  // On the rail the right margin is 4px wider than the left. The nav items
  // carry a 4px marker border on their right, which moves their icons 2px
  // left of the rail's middle; this puts the switch's icons on that same line.
  modSwitch: { display:"flex", flexDirection:"row", gap:2, flex:"none", marginTop:0, marginRight:20, marginBottom:18, marginLeft:20, paddingTop:4, paddingRight:4, paddingBottom:4, paddingLeft:4, background:T.color.surfaceHigh, borderRadius:T.radius.lg, boxSizing:"border-box" },
  modSwitchGrid: { display:"grid", gridTemplateColumns:"1fr 1fr", gap:2, flex:"none", marginTop:0, marginRight:20, marginBottom:18, marginLeft:20, paddingTop:4, paddingRight:4, paddingBottom:4, paddingLeft:4, background:T.color.surfaceHigh, borderRadius:T.radius.lg, boxSizing:"border-box" },
  modSwitchMin: { display:"flex", flexDirection:"column", gap:2, flex:"none", marginTop:6, marginRight:14, marginBottom:12, marginLeft:10, paddingTop:4, paddingRight:4, paddingBottom:4, paddingLeft:4, background:T.color.surfaceHigh, borderRadius:T.radius.lg, boxSizing:"border-box" },
  // A half. Its border is declared side by side and transparent, so nothing
  // that reads the nav's right-hand marker counts it as a marked page.
  modBtn: { display:"flex", alignItems:"center", justifyContent:"center", minWidth:0, marginTop:0, marginRight:0, marginBottom:0, marginLeft:0, borderTopWidth:0, borderTopStyle:"solid", borderTopColor:"transparent", borderRightWidth:0, borderRightStyle:"solid", borderRightColor:"transparent", borderBottomWidth:0, borderBottomStyle:"solid", borderBottomColor:"transparent", borderLeftWidth:0, borderLeftStyle:"solid", borderLeftColor:"transparent", borderRadius:T.radius.md, cursor:"pointer", fontFamily:T.font.sans, fontSize:12, fontWeight:600, lineHeight:"16px", whiteSpace:"nowrap", transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  // Side by side, sharing the width / stacked, each its own height.
  modBtnWide: { flexGrow:1, flexShrink:1, flexBasis:0, paddingTop:8, paddingRight:0, paddingBottom:8, paddingLeft:0 },
  modBtnRail: { flexGrow:0, flexShrink:0, flexBasis:"auto", paddingTop:8, paddingRight:0, paddingBottom:8, paddingLeft:0 },
  // Selected / not.
  modBtnOn: { background:T.color.surfaceLowest, boxShadow:T.shadow.focus, color:T.color.primary },
  modBtnOff: { background:"transparent", boxShadow:"none", color:T.color.onSurfaceVariant },
  // ── Sidebar bottom: avatar + email + feedback in one row ────────────
  sideDivider: { marginTop:"auto", height:1, background:"rgba(3,22,50,0.07)", marginLeft:20, marginRight:20 },
  sideBottom: { padding:"14px 20px 4px" },
  sideBottomMin: { padding:"14px 0 4px", display:"flex", flexDirection:"column", alignItems:"center" },
  sideBottomRowMin: { justifyContent:"center" },
  sideDividerMin: { marginLeft:12, marginRight:12 },
  sideFeedbackRowMin: { marginLeft:0, marginTop:6, display:"flex", justifyContent:"center" },
  sideToggle: { position:"absolute", top:8, right:12, width:32, height:32, display:"flex", alignItems:"center", justifyContent:"center", padding:0, border:"none", borderRadius:T.radius.md, background:"transparent", color:"rgba(3,22,50,0.45)", cursor:"pointer" },
  sideBottomRow: { display:"flex", alignItems:"center", gap:10 },
  sideFeedbackRow: { marginTop:2, marginLeft:42 },
  sideProfileRow: { position:"relative", flexShrink:0 },
  sideBottomEmail: { flex:1, fontSize:11, color:"rgba(3,22,50,0.45)", fontFamily:T.font.sans, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  profileMenuBottom: { position:"absolute", bottom:"100%", left:0, minWidth:200, marginBottom:8, background:T.color.surfaceLowest, borderRadius:T.radius.lg, boxShadow:"0 -8px 32px rgba(3,22,50,0.12)", padding:"8px 0", zIndex:20, fontFamily:T.font.sans },
  // The account button and its avatar.
  profileBtn: { position:"relative", display:"flex", alignItems:"center", justifyContent:"center", padding:0, background:"transparent", border:"none", borderRadius:"50%", cursor:"pointer" },
  profileAvatar: { width:32, height:32, borderRadius:"50%", background:T.color.primary, color:T.color.onPrimary, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:600, fontFamily:T.font.sans, flexShrink:0 },
  profileMenuItem: { display:"block", width:"100%", padding:"10px 16px", background:"transparent", border:"none", borderRadius:0, cursor:"pointer", fontSize:12, fontFamily:T.font.sans, fontWeight:500, color:T.color.onSurface, textAlign:"left", transition:"background 0.1s cubic-bezier(0.22, 1, 0.36, 1)" },

  // ── Sub-toolbar (category filter + counter, below sticky top bar) ─
  // flexWrap is gone; the row scrolls instead (className "chip-row"). Wrapping
  // changed the row's HEIGHT at a threshold width, and a panel reflow crosses
  // that threshold mid-animation — see the .chip-row note in styles.css.
  subToolbar: { display:"flex", alignItems:"center", justifyContent:"space-between", gap:14, marginBottom:0, flexShrink:0, minHeight:30 },
  subToolbarRight: { display:"flex", alignItems:"center", gap:12 },

  // ── Card area: centered with decorative blur shapes ───────────────
  // "safe center" rather than plain center: when the area is shorter than its
  // contents, plain centring overflows in BOTH directions and the top of the
  // card rides up over the counter and the back button. Safe centring falls
  // back to start-alignment instead of spilling into what's above.
  // The CARD is centred on the window, not the card-plus-well stack.
  //
  // cardArea centres its children as a group, and everything below the card —
  // cardWrap's 20px margin and the 110px belowCard well — is part of that
  // group. Centring the group therefore pushes the card itself up by half of
  // whatever sits under it. With a 130px bottom padding on top of that, the
  // card measured a consistent 118px above the middle of the window at every
  // viewport height. The fix is `cardTopSpacer` below; the bottom padding is
  // gone because it was the larger half of the same error, and the well
  // already leaves plenty of space beneath the card.
  //
  // The `padding-bottom` transition that used to ride along with it is gone
  // too. With the value pinned at 0 it could never fire, and the motion suite
  // was pointed at it — checking a declaration rather than a movement, and
  // passing whatever the declaration said.
  //
  // minHeight 300 is the view at its smallest: the card at its 170 floor, its
  // 20px margin and the 110px well. At 0 the area could get shorter than
  // that, and what didn't fit was cut off with no way to reach it — the
  // container type turns overflow into paint that nothing can scroll to. At
  // 300 the area stops there and mainInner scrolls instead.
  cardArea: { position:"relative", flex:1, minHeight:300, containerType:"inline-size", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"safe center" },
  // Mirrors what sits below the card, less the chrome that already sits above
  // cardArea, so the card's own midpoint lands on the window's midpoint:
  //
  //   below the card   110 (belowCard) + 20 (cardWrap marginBottom) = 130
  //   above cardArea   100 (top bar + sub-toolbar + mainInner padTop)
  //   below cardArea    16 (mainInner padBottom)
  //   spacer = 130 + 16 - 100 = 46
  //
  // (It was 106 while the well was 170. The notes below were measured then;
  // at 46 the spacer takes a smaller share of a squeeze, so it bottoms out
  // later, not sooner.)
  //
  // `0 2 46px` and not a fixed height: it must give its space up first when
  // the window is short or a panel opens, so the card keeps its size rather
  // than crushing. That is the job the old paddingBottom toggle was doing.
  //
  // The shrink factor is 2, and the number is load-bearing: it is the largest
  // one that does not make this spacer BOTTOM OUT mid-animation.
  //
  // Flex shrinks weighted by factor x basis, so the factor sets the spacer's
  // share of a squeeze against cardWrap's 375 basis. Push it too high and the
  // spacer's share exceeds the 106px it actually has, so it pins at 0 while
  // the deficit is large and only un-pins as the deficit shrinks. That pinning
  // is a HANDOVER, and it is what "jerky" finally turned out to be: closing
  // the sheet on a 700px-tall window, the card grew at 1.00px per px of page
  // movement for four frames with the spacer stuck at 0, then dropped to
  // 0.31 the moment it came off the floor. A rate change of 3.2x in one frame,
  // in the middle of a single 420ms move.
  //
  // Measured across window heights 640-900, worst-case ratio of fastest to
  // slowest frame: factor 1 gives 6.5x, factor 8 gives 3.2x, factor 4 gives
  // 2.9x, factor 2 gives 2.0x — and 1.1x at the short heights where the card
  // has real resizing to do. Worst single frame falls from 26px to 10px.
  //
  // It only changes behaviour under pressure: with free space to spare the
  // spacer stays 46 and cardArea's `safe center` places the card, so resting
  // geometry at every window height is untouched.
  cardTopSpacer: { flex:"0 2 46px", minHeight:0, width:"100%", pointerEvents:"none" },

  // ── Card content (eyebrow, hint, audio circles, hover actions) ────
  cardHint: { position:"absolute", bottom:14, left:"50%", transform:"translateX(-50%)", fontSize:12, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, opacity:0.75 },
  cardAudio: { display:"flex", gap:14, marginTop:20, justifyContent:"center" },
  cardVoiceNote: { marginTop:10, fontSize:13, opacity:0.75, textAlign:"center" },
  cardAudioBtn: { width:52, height:52, display:"flex", alignItems:"center", justifyContent:"center", border:"none", borderRadius:"50%", background:T.color.surfaceLow, cursor:"pointer", fontSize:20, color:T.color.primary, transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  cardAudioMic: { background:T.color.surfaceLow, color:T.color.secondary },
  cardAudioMicActive: { background:T.color.secondary, color:T.color.onSecondary, animation:"pulse 1.2s infinite" },
  // The pencil, the flag and the ⓘ are matching 30px circles 14px in from the
  // card's edges, so the pencil and the flag share a centre line.
  cardActionsFloat: { position:"absolute", top:14, right:14, display:"flex", gap:6 },
  // The turn-back arrow mirrors the pencil, in the top-left corner.
  cardTurnBtn: { position:"absolute", top:14, left:14, zIndex:5 },

  // ── Big icon-button actions: AGAIN / GOT IT ───────────────────────
  // The button itself is a borderless flex column. The colored 80×80
  // box wraps the SVG, and the uppercase label sits below it.
  // ── Rectangular action buttons: AGAIN / GOT IT ─────────────────────
  unsavedNotice: { fontSize:11, fontFamily:T.font.sans, fontWeight:600, color:T.color.secondary, whiteSpace:"nowrap", marginRight:12 },
  // In the error red: the answer was right but now counts as a miss.
  // Where a verdict shows under the card, in its colours, and no taller than
  // the 29px the well keeps free under the answer box, so the card stays put.
  reviewMarkUnder: { width:"fit-content", maxWidth:"100%", boxSizing:"border-box", alignSelf:"center", textAlign:"center", padding:"3px 10px", marginBottom:2, lineHeight:"17px", background:T.color.errorContainer, color:T.color.onErrorContainer, borderRadius:T.radius.md, fontSize:"clamp(11px, 3vw, 14px)", fontWeight:600, fontFamily:T.font.sans },
  reviewMarkNotice: { position:"absolute", top:8, left:"50%", transform:"translateX(-50%)", zIndex:5, maxWidth:"calc(100% - 32px)", padding:"8px 16px", borderRadius:T.radius.lg, background:T.color.errorContainer, color:T.color.onErrorContainer, fontSize:14, fontFamily:T.font.sans, fontWeight:600, textAlign:"center", boxShadow:"0 2px 8px rgba(0,0,0,0.12)" },
  flipHint: { fontSize:12, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, margin:"10px 0 0", textAlign:"center" },
  actionRow: { display:"flex", gap:12, justifyContent:"center", marginTop:0, marginBottom:0, width:"100%", maxWidth:420, alignSelf:"center", flexShrink:0 },
  actionAgainRect: { flex:1, display:"flex", alignItems:"center", justifyContent:"center", gap:8, padding:"12px 24px", border:"1px solid rgba(3,22,50,0.1)", borderRadius:T.radius.md, background:"transparent", color:T.color.onSurfaceVariant, fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:T.font.sans, transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  actionGotRect: { flex:1, display:"flex", alignItems:"center", justifyContent:"center", gap:8, padding:"12px 24px", border:"none", borderRadius:T.radius.md, background:T.color.primary, color:T.color.onPrimary, fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:T.font.sans, transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },

  // ── Info tooltip (ⓘ keyboard shortcuts) ───────────────────────────
  infoWrap: { position:"absolute", bottom:14, right:14, zIndex:5 },
  reportCardBtn: { position:"absolute", bottom:14, width:30, height:30, padding:0, border:"none", borderRadius:"50%", background:"transparent", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:T.color.onSurfaceVariant, transition:"opacity 0.15s cubic-bezier(0.22, 1, 0.36, 1)", zIndex:5 },
  infoBtn: { width:30, height:30, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", fontSize:12, color:T.color.onSurfaceVariant, opacity:0.25, transition:"opacity 0.15s cubic-bezier(0.22, 1, 0.36, 1)", userSelect:"none" },
  infoTip: { position:"absolute", bottom:36, right:0, background:T.color.surfaceLow, color:T.color.onSurfaceVariant, padding:"12px 16px", borderRadius:T.radius.lg, fontSize:11, fontFamily:T.font.sans, lineHeight:1.8, whiteSpace:"nowrap", boxShadow:"0 4px 16px rgba(3,22,50,0.08)", zIndex:10 },


  // Sticky glass-blur top app bar — direction toggle, type/auto-speak chips
  topBar: { position:"sticky", top:0, zIndex:20, padding:"0 40px", background:T.color.background, flexShrink:0 },
  // Same as subToolbar: one line, always, scrolling if the chips outgrow the
  // column. This row growing a second line is what made the card jump 39px in
  // a single frame partway through every horizontal reflow.
  topBarInner: { display:"flex", alignItems:"center", gap:12, padding:"14px 0", maxWidth:1100, width:"100%", margin:"0 auto", borderBottom:"1px solid rgba(3,22,50,0.07)" },
  topBarLeft: { display:"flex", alignItems:"center", gap:12, flex:1, minWidth:0 },
  // Chip-style toggle button — used in the study filter row in place of
  // raw checkboxes. Same pill shape as catBtn but with an active state.
  chipToggle: { padding:"6px 12px", borderWidth:1, borderStyle:"solid", borderColor:T.color.outlineGhost, borderRadius:T.radius.full, background:"transparent", cursor:"pointer", fontSize:11, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, fontWeight:500, letterSpacing:"0.02em", transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  chipToggleA: { background:T.color.primary, color:T.color.onPrimary, borderColor:T.color.primary, fontWeight:600 },
  // Sits inside the scrolling chip row, so it must not wrap on its own either.
  typeGroup: { display:"flex", gap:2, padding:4, background:T.color.surfaceLow, borderRadius:T.radius.md, flexShrink:0 },
  settingsWrap: { position:"relative", flexShrink:0 },
  // The French / Spanish flag (LanguageFlag): the gear's size and ring.
  flagWrap: { position:"relative", flexShrink:0 },
  flagBtn: { width:34, height:34, display:"flex", alignItems:"center", justifyContent:"center", padding:0, border:"1px solid rgba(3,22,50,0.08)", borderRadius:T.radius.full, background:T.color.surfaceLowest, cursor:"pointer", transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  flagBtnA: { boxShadow:"0 0 0 3px rgba(3,22,50,0.1)" },
  flagMenu: { position:"absolute", top:"calc(100% + 8px)", right:0, minWidth:170, background:T.color.surfaceLowest, borderRadius:T.radius.lg, border:"1px solid rgba(3,22,50,0.08)", boxShadow:"0 12px 36px rgba(3,22,50,0.15)", padding:6, zIndex:45 },
  flagItem: { display:"flex", alignItems:"center", gap:10, width:"100%", padding:"8px 10px", border:"none", borderRadius:T.radius.md, background:"transparent", cursor:"pointer", fontFamily:T.font.sans, fontSize:13, fontWeight:600, color:T.color.primary, textAlign:"left" },
  flagTick: { marginLeft:"auto", color:T.color.secondary },
  // Lessons and Stats: the heading, and the flag in the corner beside it.
  pageHead: { display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:16 },
  pageHeadFlag: { marginTop:12 },
  // Podcasts: the flag in the page's top-right corner.
  cornerFlag: { position:"absolute", top:14, right:24, zIndex:25 },
  gearBtn: { width:34, height:34, display:"flex", alignItems:"center", justifyContent:"center", padding:0, borderWidth:1, borderStyle:"solid", borderColor:"rgba(3,22,50,0.08)", borderRadius:T.radius.full, background:"transparent", color:T.color.onSurfaceVariant, cursor:"pointer", transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  gearBtnA: { background:T.color.surfaceLowest, color:T.color.primary, borderColor:"rgba(3,22,50,0.22)", boxShadow:T.shadow.focus },
  settingsMenu: { position:"absolute", top:"calc(100% + 10px)", right:0, width:344, background:T.color.surfaceLowest, borderRadius:T.radius.xl, border:"1px solid rgba(3,22,50,0.08)", boxShadow:T.shadow.modal, padding:"6px 0", zIndex:40, fontFamily:T.font.sans },
  settingsSec: { padding:"14px 18px" },
  settingsSecRule: { borderTop:"1px solid rgba(3,22,50,0.07)" },
  settingsSeg: { display:"flex", gap:2, padding:4, background:T.color.surfaceLow, borderRadius:T.radius.md },
  settingsSegBtn: { flex:"1 1 auto", whiteSpace:"nowrap" },
  settingsCap: { fontSize:12, fontWeight:600, color:"rgba(68,71,77,0.78)", marginBottom:8 },
  settingsRow: { display:"flex", alignItems:"center", justifyContent:"space-between", gap:16, width:"100%", padding:"8px 0", border:"none", background:"transparent", cursor:"pointer", fontFamily:T.font.sans, textAlign:"left" },
  settingsLabel: { fontSize:13, fontWeight:600, color:T.color.primary },
  dirBtn: { padding:"4px 12px", border:"none", borderRadius:T.radius.sm, background:"transparent", cursor:"pointer", fontSize:11, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, fontWeight:500 },
  dirBtnA: { background:T.color.surfaceLowest, color:T.color.primary, fontWeight:600, boxShadow:T.shadow.focus },
  counter: { textAlign:"center", fontSize:12, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, fontWeight:400, fontVariantNumeric:"tabular-nums" },
  counterBreakdown: { opacity:0.7 },
  // Unavailable keeps the shape and drops the fill, so the row never shifts
  // and the control still reads as a control rather than a ghost of one.
  backBtnOff: { background:"transparent", color:T.color.onSurfaceVariant, borderColor:"rgba(3,22,50,0.07)", boxShadow:"none", cursor:"default" },
  backBtn: { display:"flex", alignItems:"center", gap:6, padding:"6px 12px", background:T.color.surfaceLowest, borderWidth:1, borderStyle:"solid", borderColor:"rgba(3,22,50,0.22)", borderRadius:T.radius.full, cursor:"pointer", fontSize:12, color:T.color.onSurface, fontFamily:T.font.sans, fontWeight:500, letterSpacing:"0.01em", boxShadow:"0 1px 3px rgba(3,22,50,0.07)", transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  // flex:0 1 auto — the card shrinks on short windows but never grows to fill
  // the page. Letting it grow is what pushed the buttons down to the bottom
  // edge and left a gulf in the middle; cardArea now centres the card and its
  // buttons together, so spare height sits above and below the pair.
  // Sized to the TALLEST common thing that goes here. That was a wrong graded
  // answer at 170 — result banner, Continue and the links row stacked — and
  // the 170 was taken from the card on every short window. With the result
  // and Continue on one line the tallest is the typed-answer box plus Show
  // answer, about 82, and a links row that wraps to two lines, about 107.
  // Anything less and the card shifts when that state appears.
  belowCard: { width:"100%", maxWidth:600, minHeight:110, flexShrink:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"flex-start" },
  // `0 1 375px`, not `1 1 auto`. The basis is the card's own maxHeight, so the
  // wrapper is exactly as tall as the card wants to be and no taller.
  //
  // It used to GROW to swallow every spare pixel in cardArea, and that slack
  // is what split a reflow into two separate motions. Squeeze the page and the
  // wrapper's slack went first: the card kept its size and only slid upward.
  // Once the slack ran out the card stopped sliding and started shrinking
  // instead. One 420ms animation, two different behaviours, with a hard
  // switchover about 80% of the way through — and on the way back the card
  // recovered 62% of its size in a single frame.
  //
  // With a definite basis there is no slack to spend first. The spacer above
  // (basis 106) and this (basis 375) shrink together, weighted by those bases,
  // from the first pixel of the squeeze: the card moves and resizes at the
  // same time, over one curve, instead of doing one and then the other.
  //
  // Grow stays 0 so a tall window still leaves the card at 375 rather than
  // stretching it; the spare height goes to cardArea's `safe center` instead.
  // The basis must stay DEFINITE — `auto` reintroduces the circularity with
  // the card's `height: 100%` below and collapses it to its 170px floor.
  //
  // The SAME maxHeight as the card, and that matters more than it looks.
  //
  // This wrapper used to be allowed to stand taller than the card could ever
  // be — 309px against a 290px cap at an 800px window. That 19px of slack is
  // an absorber, and absorbers are what make a reflow lurch: opening the sheet,
  // the card sat perfectly still for three frames while the slack was eaten,
  // then started shrinking at 0.64px per px of page movement the moment the
  // wrapper dropped to the card's size. Still, then moving, in one frame.
  //
  // Capping both at the same value leaves nothing to eat first, so the card
  // starts moving on frame one and keeps one rate throughout. The query
  // container is cardArea (see there) because an element cannot query itself,
  // and 62.5cqw resolves the same against it: this wrapper is
  // min(600, cardArea width) wide, and above 600 the 375px cap wins anyway.
  cardWrap: { perspective:1200, marginBottom:20, width:"100%", maxWidth:600, position:"relative", zIndex:1, flex:"0 1 min(375px, 62.5cqw)", minHeight:170, maxHeight:"min(375px, 62.5cqw)", display:"flex", alignItems:"safe center", justifyContent:"center" },
  // maxHeight caps it on tall screens and lets it give up height on short
  // ones; the old minHeight:340 floor is what made it overflow instead.
  // Height-driven so a short window shrinks the card instead of overflowing
  // it, but with a floor: making it height-driven with no minimum meant it
  // absorbed the entire squeeze when a panel opened, collapsing to nothing
  // while 130px of padding sat unused below it.
  //
  // maxHeight caps the card on BOTH axes, which took a container query.
  //
  // The container is cardArea, not cardWrap: INLINE-size, not size — size
  // containment on an ancestor of the rotating card is the hazard the note
  // below warns about. Verified by sampling the card's transform mid-rotation
  // rather than trusting its computed style: still a real matrix3d.
  //
  // `aspect-ratio` only holds while one axis is free to follow the other. The
  // height came from the flex column and the width was capped by
  // `max-width: 100%`, so once the COLUMN was the tight axis both were pinned
  // and the ratio simply lost: at an 800px window the card was 464x375, near
  // enough a square, and at 900 it was 1.5:1. Long-standing, and invisible to
  // a suite that varied only the window height.
  //
  // 62.5cqw is 100/1.6 percent of cardWrap's width, so this reads "never
  // taller than the width can support", and whichever of the two caps binds
  // first, the card stays 1.6:1.
  //
  // NO containerType here. container-type: size applies containment, which
  // makes the element a grouping element and so FLATTENS transform-style:
  // preserve-3d — the computed style still reads preserve-3d, but the card
  // stopped rotating and just swapped faces mid-flip. The query container is
  // each face instead; they are inset:0 so their size is the card's, and they
  // hold no 3D children of their own.
  card: { position:"relative", height:"100%", minHeight:170, maxHeight:"min(375px, 62.5cqw)", maxWidth:"100%", transformStyle:"preserve-3d", transition:"transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)", aspectRatio:"1.6 / 1" },
  cardFront: { containerType:"size", backfaceVisibility:"hidden", position:"absolute", inset:0, background:T.color.surfaceLowest, border:"none", borderRadius:T.radius.xl, padding:"28px 30px", display:"flex", flexDirection:"column", justifyContent:"safe center", alignItems:"center", boxShadow:"0 8px 32px rgba(3,22,50,0.08)", overflow:"hidden" },
  cardBack: { containerType:"size", backfaceVisibility:"hidden", position:"absolute", inset:0, transform:"rotateY(180deg)", background:T.color.surfaceLowest, border:"none", borderRadius:T.radius.xl, padding:"28px 30px", display:"flex", flexDirection:"column", justifyContent:"center", alignItems:"center", boxShadow:"0 8px 32px rgba(3,22,50,0.08)", overflow:"hidden", borderTop:`3px solid ${T.color.secondary}` },
  // Names the lesson a card belongs to, so the prompt itself does not have to.
  // Absolute rather than in flow: cardFront centres its children, and a badge
  // in the column would shove the prompt off the middle of the card.
  // Outlined pill naming the card's lesson.
  //
  // right:70 rather than tucked into the corner because the back face floats
  // the edit button at top:18/right:18 and it is about 40px wide — at right:16
  // the two sat on top of each other. Same offset on both faces so the badge
  // does not jump sideways mid-flip, and top:19 centres it against that
  // button so the two read as one row rather than two near-misses. The pencil
  // is 25px tall against the badge's 20, so their tops differ by design —
  // top:23 is what puts the two centre lines together.
  // Set as written, not uppercased: a lesson title is a name ("L'impératif"),
  // and forcing caps on it both loses that and mangles the accented capital.
  // Sentence case needs a little more size and a lot less tracking than the
  // 9px micro-caps it replaces.
  cardBadge: { position:"absolute", top:23, right:70, padding:"4px 10px", borderRadius:999, border:`1px solid ${T.color.outline}`, fontSize:11, fontWeight:600, letterSpacing:"0.01em", color:T.color.onSurfaceVariant, fontFamily:T.font.sans, background:"transparent", pointerEvents:"none", maxWidth:"48%", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" },
  cardInstruction: { fontSize:"clamp(12px, 4.6cqh, 15px)", textAlign:"center", fontWeight:500, fontStyle: "normal", color:T.color.onSurfaceVariant, fontFamily:T.font.sans, lineHeight:1.35, maxWidth:"34em", margin:"0 auto 14px", padding:"0 12px" },
  cardText: { fontSize:"clamp(19px, 10.7cqh, 40px)", whiteSpace:"pre-line", textAlign:"center", fontWeight:600, color:T.color.primary, lineHeight:1.15, padding:"0 12px", fontFamily:T.font.serif, letterSpacing:"-0.025em" },
  cardTextB: { fontSize:"clamp(16px, 8.3cqh, 31px)", whiteSpace:"pre-line", textAlign:"center", fontWeight:600, color:T.color.primary, lineHeight:1.25, padding:"0 12px", fontFamily:T.font.serif, letterSpacing:"-0.015em" },
  // The lesson you are in, set as a title rather than a pill: it names where
  // you are, and the only pill-shaped things in this row are controls.
  lessonName: { fontFamily:T.font.serif, fontSize:15, fontWeight:600, color:T.color.primary, whiteSpace:"nowrap", flexShrink:0 },
  lessonGroupHeading: { fontSize:20, fontWeight:600, color:T.color.primary, fontFamily:T.font.serif, margin:"32px 0 14px" },
  lessonGroupToggle: { display:"flex", alignItems:"center", gap:10, padding:0, border:"none", background:"transparent", cursor:"pointer", fontSize:20, fontWeight:600, color:T.color.primary, fontFamily:T.font.serif, margin:"32px 0 14px", textAlign:"left" },
  lessonGroupChevron: { display:"flex", opacity:0.6, transition:"transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)" },
  lessonList: { background:T.color.surfaceLowest, borderRadius:T.radius.xl, boxShadow:T.shadow.card, maxWidth:720, overflow:"hidden", marginBottom:12 },
  lessonRow: { display:"grid", gridTemplateColumns:"1fr auto auto auto", alignItems:"center", columnGap:18, padding:"12px 18px 12px 22px" },
  lessonRowNext: { borderTop:"1px solid rgba(3,22,50,0.07)" },
  // 15px, as the Exercises and Dialogues lists' rows (owner, 2026-11-28: "reduce font size of lesson X: title inside each white row").
  lessonRowTitle: { fontSize:15, fontFamily:T.font.serif, color:T.color.onSurface },
  lessonCardName: { minWidth:0, display:"flex", flexDirection:"column", gap:2 },
  lessonCount: { fontSize:12, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, fontVariantNumeric:"tabular-nums", whiteSpace:"nowrap", textAlign:"right" },
  lessonLink: { padding:"4px 2px", border:"none", background:"transparent", cursor:"pointer", fontSize:13, fontWeight:600, fontFamily:T.font.sans, color:T.color.primary, textDecoration:"underline", textDecorationColor:"rgba(3,22,50,0.25)", textUnderlineOffset:3, whiteSpace:"nowrap" },
  lessonActs: { display:"flex", alignItems:"center", justifyContent:"flex-end", gap:14 },
  lessonSub: { fontSize:12, color:T.color.onSurfaceVariant, fontFamily:T.font.sans },
  lessonSwitch: { display:"inline-flex", alignItems:"center", gap:7, padding:0, border:"none", background:"transparent", cursor:"pointer", fontSize:12, fontWeight:500, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, whiteSpace:"nowrap" },
  switchTrack: { position:"relative", width:30, height:18, borderRadius:T.radius.full, background:T.color.surfaceHighest, transition:"background 0.15s cubic-bezier(0.22, 1, 0.36, 1)", flexShrink:0 },
  switchTrackOn: { background:T.color.primary },
  switchKnob: { display:"block", position:"absolute", top:2, left:2, width:14, height:14, borderRadius:"50%", background:T.color.surfaceLowest, boxShadow:"0 1px 2px rgba(3,22,50,0.2)", transition:"transform 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  switchKnobOn: { transform:"translateX(12px)" },
  lessonSwitchFailed: { color:T.color.error },
  empty: { textAlign:"center", padding:60, color:T.color.onSurfaceVariant, fontFamily:T.font.sans },
  sessionDone: { textAlign:"center", padding:24, background:T.color.surfaceLow, borderRadius:T.radius.xl, marginTop:12 },
  lessonProgress: { fontSize:12, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, fontWeight:600, whiteSpace:"nowrap", fontVariantNumeric:"tabular-nums", flexShrink:0 },
  checkpointHead: { fontSize:22, color:T.color.primary, fontFamily:T.font.serif, fontWeight:600, margin:"0 0 16px" },
  checkpointAreas: { display:"flex", flexDirection:"column", gap:10, margin:"0 auto 16px", maxWidth:420, textAlign:"left" },
  checkpointArea: { background:T.color.surfaceLowest, borderRadius:T.radius.md, padding:"10px 14px" },
  checkpointAreaName: { fontSize:13, fontWeight:600, color:T.color.primary, fontFamily:T.font.sans },
  checkpointAreaDelta: { fontSize:13, color:T.color.secondary, fontFamily:T.font.sans, fontWeight:600, marginTop:2 },
  checkpointAreaTotal: { fontSize:12, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, marginTop:2, fontVariantNumeric:"tabular-nums" },
  checkpointNote: { fontSize:14, color:T.color.onSurface, fontFamily:T.font.sans, margin:"0 auto 14px", maxWidth:420, lineHeight:1.5 },
  resetSBtn: { padding:"12px 26px", border:"none", borderRadius:T.radius.md, background:T.color.surfaceLowest, color:T.color.primary, fontSize:13, cursor:"pointer", fontFamily:T.font.sans, fontWeight:600, boxShadow:T.shadow.focus },
  // Stats — bento dashboard
  statsHeading: { fontSize:36, fontWeight:600, color:T.color.primary, fontFamily:T.font.serif, letterSpacing:"-0.02em", margin:"8px 0 28px" },
  // ── Stats layout: metric cards, then the all-cards bar ─────────────
  statsRow3: { display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12, marginBottom:12 },
  metricCard: { background:T.color.surfaceLow, borderRadius:T.radius.xl, padding:"22px 24px" },
  metricLabel: { fontSize:12, fontFamily:T.font.sans, fontWeight:600, color:T.color.onSurfaceVariant, marginBottom:6 },
  metricVal: { fontVariantNumeric:"tabular-nums", fontSize:32, fontFamily:T.font.serif, fontWeight:600, color:T.color.primary, lineHeight:1.1 },
  metricUnit: { fontSize:18, fontFamily:T.font.serif, fontWeight:600, color:T.color.primary },
  metricSub: { fontSize:12, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, marginTop:4 },
  streakCard: { background:T.color.primaryContainer, borderRadius:T.radius.xl, padding:"22px 24px", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", textAlign:"center" },
  streakNum: { fontVariantNumeric:"tabular-nums", fontSize:32, fontFamily:T.font.serif, fontWeight:600, color:T.color.background, lineHeight:1.1, margin:"4px 0 4px" },
  streakSub: { fontSize:12, fontFamily:T.font.sans, fontWeight:500, color:"rgba(253,248,246,0.75)", },
  // Pipeline
  pipelineCard: { background:T.color.surfaceLowest, border:`0.5px solid ${T.color.outlineGhost}`, borderRadius:T.radius.xl, padding:"22px 24px", marginBottom:12 },
  pipeTitle: { fontSize:14, fontFamily:T.font.sans, fontWeight:600, color:T.color.primary, marginBottom:14 },
  pipeLegend: { display:"flex", flexWrap:"wrap", gap:"6px 20px" },
  pipeLegItem: { display:"flex", alignItems:"center", gap:6, fontSize:12, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, whiteSpace:"nowrap" },
  pipeDot: { width:8, height:8, borderRadius:"50%", flexShrink:0 },
  // Section titles
  cahierNotice: { display:"flex", alignItems:"center", gap:12, margin:"0 24px 4px", padding:"10px 14px", borderRadius:10,
    background:T.color.surfaceHigh, color:T.color.onSurface, fontFamily:T.font.sans, fontSize:13, lineHeight:1.4 },
  cahierDismiss: { marginLeft:"auto", border:"none", background:"transparent", cursor:"pointer", color:T.color.onSurfaceVariant, fontSize:13, padding:4 },
  finishLine: { marginTop:14, paddingTop:14, borderTop:"1px solid rgba(3,22,50,0.06)", fontSize:14, fontFamily:T.font.sans, color:T.color.primary },
  statsFootnote: { fontSize:12, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, margin:"12px 0 0", lineHeight:1.5 },
  resetBtn: { display:"block", width:"100%", padding:"12px", border:"none", borderRadius:T.radius.md, background:"transparent", color:T.color.secondary, fontSize:13, cursor:"pointer", fontFamily:T.font.sans, fontWeight:600, marginTop:24 },
  // Legacy stats styles (kept to avoid crashes if any references remain)
  // ── Onboarding (empty deck state) ─────────────────────────────────
  // Full-bleed page (no sidebar) with hero on top and import method
  // bento below. Sign-out lives in a small top-right cluster.
  onbPage: { minHeight:"100vh", background:T.color.background, position:"relative", overflow:"hidden" },
  onbTopBar: { position:"absolute", top:24, right:32, display:"flex", alignItems:"center", gap:14, zIndex:10 },
  onbTopEmail: { fontSize:11, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, opacity:0.7 },
  onbTopSignOut: { padding:"6px 14px", background:"transparent", border:"none", borderRadius:T.radius.md, cursor:"pointer", fontSize:11, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, fontWeight:600, letterSpacing:"0.02em" },
  onbInner: { maxWidth:1100, margin:"0 auto", padding:"96px 40px 80px", boxSizing:"border-box" },
  onbHero: { display:"grid", gridTemplateColumns:"1fr 1fr", gap:64, alignItems:"center", marginBottom:88 },
  onbHeroLeft: { display:"flex", flexDirection:"column", gap:24 },
  onbHeroTitle: { fontSize:64, fontWeight:600, color:T.color.primary, fontFamily:T.font.serif, letterSpacing:"-0.03em", lineHeight:1.05, margin:0 },
  onbHeroText: { fontSize:17, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, lineHeight:1.6, maxWidth:440, margin:0 },
  onbHeroCta: { display:"inline-flex", alignItems:"center", gap:10, padding:"16px 28px", background:T.gradient.ink, color:T.color.onPrimary, border:"none", borderRadius:T.radius.lg, fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:T.font.sans, letterSpacing:"0.02em", alignSelf:"flex-start", marginTop:8 },
  // Right side: stack of 3 typographic sample card previews (no photos)
  onbHeroRight: { position:"relative", height:420 },
  onbSample: { position:"absolute", width:300, padding:"24px 28px", background:T.color.surfaceLowest, borderRadius:T.radius.xl, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", textAlign:"center", minHeight:140 },
  onbSample1: { top:0, left:20, transform:"rotate(-3deg)", borderTop:`3px solid ${T.color.secondary}` },
  onbSample2: { top:130, left:90, transform:"rotate(2deg)", borderTop:"3px solid #76261b", zIndex:2 },
  onbSample3: { top:260, left:30, transform:"rotate(-1deg)", borderTop:"3px solid #1a2b48" },
  onbSampleEyebrow: { fontSize:9, fontFamily:T.font.sans, fontWeight:600, color:T.color.onSurfaceVariant, marginBottom:10 },
  onbSampleWord: { fontSize:24, fontFamily:T.font.serif, fontWeight:600, color:T.color.primary, letterSpacing:"-0.015em", lineHeight:1.2 },
  onbSampleEn: { fontSize:12, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, marginTop:8, fontStyle: "normal" },

  // ── Import methods bento (3 cards) ────────────────────────────────
  onbBento: { display:"grid", gridTemplateColumns:"repeat(2, 1fr)", gap:20, marginBottom:32 },
  onbCard: { display:"flex", flexDirection:"column", gap:16, padding:"32px 28px", background:T.color.surfaceLowest, border:"none", borderRadius:T.radius.xl, boxShadow:T.shadow.card, textAlign:"left", cursor:"pointer", fontFamily:T.font.sans, transition:"background-color 0.2s cubic-bezier(0.22, 1, 0.36, 1), color 0.2s cubic-bezier(0.22, 1, 0.36, 1), transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)", color:T.color.onSurface, position:"relative" },
  onbCardFeatured: { background:T.color.surfaceHigh },
  onbCardIcon: { width:48, height:48, borderRadius:T.radius.lg, background:T.color.surfaceHigh, display:"flex", alignItems:"center", justifyContent:"center", color:T.color.secondary },
  onbCardIconFeatured: { background:T.color.primary, color:T.color.onPrimary },
  onbCardTitle: { fontSize:22, fontFamily:T.font.serif, fontWeight:600, color:T.color.primary, margin:"4px 0 0", letterSpacing:"-0.015em" },
  onbCardDesc: { fontSize:13, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, lineHeight:1.55, margin:0 },
  onbCardArrow: { marginTop:"auto", alignSelf:"flex-end", fontSize:18, color:T.color.onSurfaceVariant, fontWeight:600 },

  // Admin seed deck button — small text link below the bento
  onbAdmin: { marginTop:24, textAlign:"center" },
  onbAdminBtn: { padding:"10px 20px", background:"transparent", border:"none", color:T.color.onSurfaceVariant, fontSize:11, cursor:"pointer", fontFamily:T.font.sans, fontWeight:600, textDecoration:"underline" },

  // Legacy onboarding styles kept as fallbacks
  onboarding: { maxWidth:520, margin:"60px auto", padding:"48px 36px", background:T.color.surfaceLowest, border:"none", borderRadius:T.radius.xl, textAlign:"center", boxShadow:T.shadow.card },
  onbError: { marginTop:14, padding:12, background:T.color.errorContainer, color:T.color.onErrorContainer, borderRadius:T.radius.lg, fontSize:13 },
  // Header buttons (Upload + Feedback above email)
  // Per-card action buttons (edit / flag)
  cardActionBtn: { width:30, height:30, display:"flex", alignItems:"center", justifyContent:"center", background:T.color.surfaceLow, border:"none", borderRadius:"50%", padding:0, fontSize:13, cursor:"pointer", color:T.color.onSurfaceVariant, fontFamily:T.font.sans, fontWeight:600, letterSpacing:"0.02em" },
  // Type mode (study input)
  typeInputRow: { display:"flex", gap:10, justifyContent:"center", marginBottom:10 },
  giveUpRow: { display:"flex", justifyContent:"center", marginBottom:4, flexShrink:0 },
  giveUpBtn: { padding:"6px 14px", background:"transparent", border:"none", cursor:"pointer", fontSize:11, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, fontWeight:600, letterSpacing:"0.02em", textDecoration:"underline" },
  typeInput: { flex:1, maxWidth:280, padding:"11px 15px", border:"none", background:T.color.surfaceLowest, borderRadius:T.radius.lg, fontSize:16, fontFamily:T.font.serif, outline:"none", color:T.color.primary, boxShadow:T.shadow.focus },
  typeSubmit: { padding:"11px 22px", border:"none", borderRadius:T.radius.md, background:T.gradient.ink, color:T.color.onPrimary, fontSize:14, fontWeight:600, cursor:"pointer", fontFamily:T.font.sans, letterSpacing:"0.01em" },
  // Audio: speak/mic toolbar inside the card
  // Pronunciation result panel below the card
  pronPanel: { marginTop:16, marginBottom:16, padding:"20px 22px", background:T.color.surfaceLowest, border:"none", borderRadius:T.radius.xl, fontFamily:T.font.sans, boxShadow:T.shadow.card },
  pronRecordingRow: { display:"flex", alignItems:"center", gap:14, fontSize:14, color:T.color.secondary, fontWeight:500 },
  pronRecordingDot: { width:14, height:14, borderRadius:"50%", background:T.color.secondary, animation:"pulse 1s infinite", flexShrink:0 },
  pronStopBtn: { marginLeft:"auto", background:T.color.secondary, color:T.color.onSecondary, border:"none", borderRadius:T.radius.md, padding:"8px 16px", fontSize:12, cursor:"pointer", fontFamily:T.font.sans, fontWeight:600 },
  pronProcessing: { display:"flex", alignItems:"center", gap:14, color:T.color.onSurfaceVariant, fontSize:14 },
  spinner: { width:18, height:18, border:`2px solid ${T.color.surfaceHigh}`, borderTopColor:T.color.secondary, borderRadius:"50%", animation:"spin 0.8s linear infinite" },
  pronError: { display:"flex", flexDirection:"column", gap:14, color:T.color.secondary, fontSize:13 },
  pronHeader: { display:"flex", alignItems:"center", gap:24, marginBottom:18 },
  pronScoreBlock: { display:"flex", flexDirection:"column", alignItems:"center", minWidth:72 },
  pronScoreBig: { fontVariantNumeric:"tabular-nums", fontSize:48, fontWeight:600, lineHeight:1, fontFamily:T.font.serif, letterSpacing:"-0.03em" },
  pronScoreLabel: { fontSize:9, color:T.color.onSurfaceVariant, marginTop:4, fontWeight:600 },
  pronSubScores: { display:"flex", gap:18, flex:1, flexWrap:"wrap" },
  scoreCell: { display:"flex", flexDirection:"column", alignItems:"center", minWidth:56 },
  scoreCellNum: { fontVariantNumeric:"tabular-nums", fontSize:24, fontWeight:600, fontFamily:T.font.serif, lineHeight:1, letterSpacing:"-0.02em" },
  scoreCellLabel: { fontSize:9, color:T.color.onSurfaceVariant, marginTop:4, fontWeight:600 },
  pronWordRow: { display:"flex", gap:8, flexWrap:"wrap", marginBottom:14 },
  pronWordChip: { color:T.color.onPrimary, border:"none", borderRadius:T.radius.md, padding:"8px 14px", fontSize:14, cursor:"pointer", fontFamily:T.font.serif },
  pronTranscribed: { fontSize:12, color:T.color.onSurfaceVariant, marginBottom:14, fontStyle: "normal" },
  pronBtnRow: { display:"flex", gap:10 },
  pronRetryBtn: { padding:"8px 20px", background:T.color.surfaceHigh, border:"none", color:T.color.primary, borderRadius:T.radius.md, cursor:"pointer", fontSize:13, fontFamily:T.font.sans, fontWeight:600 },
  pronDismissBtn: { padding:"8px 20px", background:"transparent", border:"none", color:T.color.onSurfaceVariant, borderRadius:T.radius.md, cursor:"pointer", fontSize:13, fontFamily:T.font.sans, fontWeight:500 },
  // Typing feedback
  // One 420px column under the card in type mode — the width of Again and Got
  // It — so the result banner and the link rows share both edges, and Continue
  // sits beside the result on its first row. It used to be four widths
  // stacked: card 600, banner 520, links as centred text, Continue pushed
  // right in a 480 row. The links, or a dispute's status, span the row below.
  typeFeedback: { width:"100%", maxWidth:420, alignSelf:"center", display:"grid", gridTemplateColumns:"1fr auto", alignItems:"center", gap:10 },
  typeCorrect: { textAlign:"center", padding:"13px 14px", background:"#dcece5", color:"#1f5446", borderRadius:T.radius.md, fontSize:14, fontWeight:600, fontFamily:T.font.sans },
  typeClose: { textAlign:"center", padding:"13px 14px", background:T.color.surfaceHigh, color:T.color.primary, borderRadius:T.radius.md, fontSize:14, fontWeight:600, fontFamily:T.font.sans },
  typeRevealed: { textAlign:"center", padding:"13px 14px", background:T.color.surfaceHigh, color:T.color.primary, borderRadius:T.radius.md, fontSize:14, fontWeight:600, fontFamily:T.font.sans },
  typeWrong: { textAlign:"center", padding:"13px 14px", background:T.color.errorContainer, color:T.color.onErrorContainer, borderRadius:T.radius.md, fontSize:14, fontWeight:600, fontFamily:T.font.sans },
  // Links at either end of the column, their text on its edges.
  typeLinksRow: { gridColumn:"1 / -1", display:"flex", alignItems:"center", justifyContent:"center", flexWrap:"wrap", columnGap:32, rowGap:4, minHeight:24, fontFamily:T.font.sans },
  typeLink: { padding:"4px 0", background:"transparent", border:"none", color:T.color.secondary, fontSize:12, cursor:"pointer", fontFamily:T.font.sans, fontWeight:600, textDecoration:"underline", textUnderlineOffset:3 },
  typeLinkMuted: { color:T.color.onSurfaceVariant, fontWeight:500, opacity:0.8 },
  feedbackRow: { gridColumn:"1 / -1", textAlign:"center", fontFamily:T.font.sans, fontSize:12 },
  feedbackPending: { color:T.color.onSurfaceVariant },
  feedbackMsg: { textAlign:"center", fontSize:12, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, lineHeight:1.5, maxWidth:480, margin:"0 auto" },
  feedbackReasoning: { padding:"10px 16px", background:T.color.surfaceLow, borderRadius:T.radius.lg, marginBottom:8, fontSize:12, lineHeight:1.5 },
  // Claude's reason for a miss, under the answer: the dispute's box, without
  // its gap below, as it is the last thing in the well.
  whyReason: { marginTop:4, marginBottom:0, textAlign:"left" },
  feedbackOverrideBtn: { padding:"6px 14px", background:"transparent", border:"1px solid rgba(3,22,50,0.15)", borderRadius:T.radius.md, cursor:"pointer", fontSize:11, fontWeight:600, fontFamily:T.font.sans, color:T.color.primary, letterSpacing:"0.02em" },
  feedbackErr: { color:T.color.secondary, fontWeight:500 },
  // Type-mode advance row (replaces Again/Got It). The matcher's verdict
  // auto-commits; this row just holds the Continue button plus an optional
  // "mark for review" override link when the matcher accepted the answer.
  continueBtn: { alignSelf:"center", display:"flex", alignItems:"center", justifyContent:"center", gap:8, padding:"12px 26px", border:"none", borderRadius:T.radius.md, background:T.gradient.ink, color:T.color.onPrimary, fontSize:15, fontWeight:600, cursor:"pointer", fontFamily:T.font.sans, transition:"background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s cubic-bezier(0.22, 1, 0.36, 1), transform 0.15s cubic-bezier(0.22, 1, 0.36, 1)" },
  // Feedback admin view
  // Beta feedback (general user feedback)
  // Feedback log (shared by the modal and the Feedback Review page)
  fbLogHeader: { display:"flex", alignItems:"center", gap:10, paddingBottom:14, borderBottom:"1px solid rgba(3,22,50,0.08)" },
  fbLogTitle: { margin:0, fontSize:24, fontFamily:T.font.serif, fontWeight:600, color:T.color.primary },
  fbLogCount: { fontSize:12, fontFamily:T.font.sans, fontWeight:500, color:T.color.onSurfaceVariant, background:T.color.surfaceLow, padding:"4px 10px", borderRadius:T.radius.md },
  fbLogClose: { background:"none", border:"none", fontSize:24, lineHeight:1, cursor:"pointer", color:T.color.onSurfaceVariant, padding:"0 4px" },
  fbLogNote: { fontSize:13, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, padding:"12px 0 0" },
  fbLogEmpty: { textAlign:"center", padding:32, color:T.color.onSurfaceVariant, fontFamily:T.font.sans, fontSize:14 },
  // A scroll container clips to its padding box, and the thumbnail sits flush
  // against the list's right edge — so the focus ring it gets back after Escape
  // closes the lightbox (2px, offset 2px) was cut off down its right side and
  // read as a stray white bar through the thumbnail. 4px of padding, cancelled
  // by the margin, gives the ring room without moving anything.
  fbLogList: { overflowY:"auto", minHeight:0, padding:"0 4px", margin:"0 -4px" },
  fbLogSection: { margin:0, padding:"18px 0 2px", fontSize:13, fontWeight:600, fontFamily:T.font.sans, color:T.color.onSurfaceVariant, letterSpacing:"0.02em" },
  fbLogSectionEmpty: { fontSize:14, color:T.color.onSurfaceVariant, padding:"10px 0 14px", borderBottom:"1px solid rgba(3,22,50,0.08)" },
  fbReview: { marginTop:12, padding:"12px 14px", borderRadius:T.radius.md, border:"1px solid rgba(3,22,50,0.08)", fontFamily:T.font.sans },
  fbReviewLabel: { fontSize:13, fontWeight:600 },
  fbReviewText: { fontSize:15, lineHeight:1.5, color:T.color.onSurface, marginTop:4 },
  fbReviewMuted: { fontSize:14, color:T.color.onSurfaceVariant },
  fbReviewDone: { fontSize:14, color:T.color.onSurfaceVariant, overflowWrap:"anywhere" },
  fbReviewFix: { display:"grid", gridTemplateColumns:"auto minmax(0, 1fr)", columnGap:10, rowGap:4, marginTop:10, padding:"8px 10px", background:T.color.surfaceLow, borderRadius:T.radius.md, fontSize:15, lineHeight:1.5 },
  fbReviewFixLabel: { fontSize:13, color:T.color.onSurfaceVariant, lineHeight:"22.5px" },
  fbReviewFixText: { color:T.color.onSurfaceVariant, overflowWrap:"anywhere" },
  fbReviewActions: { display:"flex", gap:8, marginTop:12 },
  fbReviewPrimary: { padding:"8px 16px", background:T.gradient.ink, color:T.color.onPrimary, border:"none", borderRadius:T.radius.md, cursor:"pointer", fontSize:13, fontWeight:600, fontFamily:T.font.sans },
  fbReviewBtn: { padding:"8px 14px", background:"transparent", color:T.color.onSurfaceVariant, border:"1px solid rgba(3,22,50,0.15)", borderRadius:T.radius.md, cursor:"pointer", fontSize:13, fontWeight:500, fontFamily:T.font.sans },
  fbReviewLink: { padding:0, background:"none", border:"none", color:T.color.primary, textDecoration:"underline", cursor:"pointer", fontSize:13, fontFamily:T.font.sans },
  fbReviewError: { fontSize:13, color:T.color.error, marginTop:8 },
  fbEntry: { display:"grid", gridTemplateColumns:"32px minmax(0, 1fr)", columnGap:12, padding:"16px 0", borderBottom:"1px solid rgba(3,22,50,0.08)", fontFamily:T.font.sans },
  // Same line height as the message, so the number sits on its first line.
  fbEntryNumber: { fontSize:15, fontWeight:600, lineHeight:"25.5px", color:T.color.onSurfaceVariant, fontVariantNumeric:"tabular-nums" },
  fbEntryMsg: { fontSize:17, lineHeight:1.5, color:T.color.onSurface, whiteSpace:"pre-wrap", overflowWrap:"anywhere" },
  fbEntryMeta: { fontSize:13, color:T.color.onSurfaceVariant, marginTop:2 },
  fbEntryRow: { display:"grid", gap:12, alignItems:"stretch", marginTop:12 },
  fbEntryCard: { background:T.color.surfaceLow, borderRadius:T.radius.md, padding:"10px 12px", minWidth:0 },
  fbEntryCardLabel: { fontSize:13, color:T.color.onSurfaceVariant, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" },
  fbEntryCardText: { fontSize:16, lineHeight:1.5, color:T.color.onSurface, marginTop:2, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" },
  fbEntryThumb: { display:"block", position:"relative", padding:0, border:"1px solid rgba(3,22,50,0.08)", borderRadius:T.radius.md, background:T.color.surfaceLow, overflow:"hidden", cursor:"zoom-in", minHeight:64 },
  // Absolute, so the image never sets the row height: the thumbnail follows the card beside it.
  fbEntryThumbImg: { position:"absolute", inset:0, display:"block", width:"100%", height:"100%", objectFit:"cover", objectPosition:"center top" },
  fbLightbox: { position:"fixed", inset:0, background:"rgba(3,22,50,0.72)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1100, padding:24, cursor:"zoom-out" },
  // Capped well below the window, not fitted to it. Screenshots come off
  // retina screens at twice their on-screen size: fitted, a screenshot of the
  // app filled the screen like the app itself, and a first cap of 820px only
  // took it from ~925px to 820 on a laptop, which read as no change.
  fbLightboxImg: { width:"auto", height:"auto", maxWidth:"min(560px, 100%)", maxHeight:"min(420px, 100%)", objectFit:"contain", borderRadius:T.radius.lg, boxShadow:"0 32px 96px rgba(0,0,0,0.35)" },
  // Feedback review modal
  feedbackModalOverlay: { position:"fixed", inset:0, background:"rgba(3,22,50,0.4)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:1000, padding:16 },
  feedbackModalBox: { background:T.color.surfaceLowest, borderRadius:T.radius.xl, maxWidth:600, width:"100%", padding:"24px 28px 8px", boxShadow:"0 32px 96px rgba(3,22,50,0.18)", fontFamily:T.font.sans, maxHeight:"80vh", overflow:"hidden", display:"flex", flexDirection:"column" },
  // Users table
  usersTable: { width:"100%", borderCollapse:"collapse", fontFamily:T.font.sans, fontSize:13 },
  usersTh: { textAlign:"left", padding:"10px 12px", fontSize:12, fontWeight:600, color:T.color.onSurfaceVariant, borderBottom:`1px solid ${T.color.outlineGhost}` },
  usersTd: { padding:"10px 12px", borderBottom:`1px solid ${T.color.outlineGhost}`, color:T.color.onSurface },
  usersTdNum: { fontVariantNumeric:"tabular-nums", padding:"10px 12px", borderBottom:`1px solid ${T.color.outlineGhost}`, color:T.color.primary, fontWeight:600, textAlign:"center" },
};

