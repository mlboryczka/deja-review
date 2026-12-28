// Opens one Instagram post the way anybody without an account sees it, and
// saves pictures of its video for the weekly run to read
// (scripts/instagram-saves.mjs; the plan is in instagramSaves.mjs).
//
// What it does, and what it never does:
//   - It asks for the post's public embed page, the page Instagram gives
//     other websites to show a post, in a browser profile made for that one
//     page and thrown away after it. No account is signed in, no cookie is
//     carried from one video to the next, and it refuses to go on if a
//     signed-in session cookie is ever there.
//   - It is the installed Chrome, saying what it is. Nothing is done to look
//     like a person or to get past a check.
//   - If Instagram answers with a block, a sign-in page or a robot check, it
//     says "blocked" and does nothing else. The caller opens nothing more
//     that day (instagramSaves.mjs, noteResult).
//
// The pictures: the video is paused and stepped through, one picture every
// two seconds, and the pictures are laid side by side on sheets of 30, so
// the words on screen can be read from a few files.

import { execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

export const STEP_SECONDS = 2;
export const MAX_SECONDS = 180;
export const PER_SHEET = 30;
const WIDTH = 360, HEIGHT = 640;
// The whole reading of one post may take this long; then the browser is shut.
const WHOLE_MS = 4 * 60 * 1000;
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const BLOCK_WORDS = /captcha|confirm (that )?you.?re (a )?human|unusual activity|suspicious activity|try again later|wait a few minutes|automated/i;
const LOGIN_WORDS = /\blog in\b|\bsign up\b|se connecter|iniciar sesi[oó]n/i;
const GONE_WORDS = /post isn.t available|page isn.t available|content isn.t available|may be broken|may have been removed|no longer available/i;
// Chrome's names for an answer it shows no page for: an error status with an
// empty body, and a page that keeps sending the browser somewhere else.
const REFUSED = /ERR_HTTP_RESPONSE_CODE_FAILURE|ERR_TOO_MANY_REDIRECTS/;

// What Instagram's answer means. Kept apart from the browser so it can be
// tested.
//   http, url  the status and the address the browser ended on
//   loadError  why the page didn't load at all, if it didn't
//   text       the words on the page
//   hasVideo   the page plays a video
//   isPost     the page shows a post (who posted it, or its caption)
//   wantsVideo the link says it is a reel
// A page that shows no post is never taken for one: it is a block when it
// says so or asks to sign in, a post that is gone when it says that, and
// otherwise a failure, which the caller counts (two in a row end the day).
// The words of a caption are never searched: a post whose caption says "try
// again later" is still a post.
export function readAnswer({ http, url, loadError, text, hasVideo, isPost, wantsVideo }) {
  const where = String(url || ""), words = String(text || "");
  if (http === 429) return { status: "blocked", why: "it answered 429, too many requests" };
  if (/\/accounts\/login|\/challenge\//.test(where)) return { status: "blocked", why: "it sent the reader to a sign-in or check page" };
  if (http === 401 || http === 403) return { status: "blocked", why: `it answered ${http}` };
  if (loadError && REFUSED.test(loadError)) return { status: "blocked", why: "it refused the page" };
  if (loadError) return { status: "failed", why: `the page didn't load: ${String(loadError).split("\n")[0].slice(0, 160)}` };
  if (http === 404 || http === 410) return { status: "unavailable" };
  if (http && http >= 400) return { status: "failed", why: `it answered ${http}` };
  if (hasVideo) return { status: "ok" };
  if (!isPost) {
    if (BLOCK_WORDS.test(words)) return { status: "blocked", why: "the page showed a robot check or asked to wait" };
    if (GONE_WORDS.test(words)) return { status: "unavailable" };
    if (LOGIN_WORDS.test(words)) return { status: "blocked", why: "the page asked to sign in" };
    return { status: "failed", why: "the page showed no post" };
  }
  return wantsVideo ? { status: "failed", why: "the post's video didn't appear" } : { status: "no-video" };
}

// What must be on this computer before a page is asked for: null, or what is
// missing. Asked first, so a missing tool never uses up the day's videos.
export function missingTool({ chromePath } = {}) {
  const chrome = chromePath || process.env.CHROME_PATH || CHROME;
  if (!fs.existsSync(chrome)) return `Chrome isn't at ${chrome}.`;
  try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); } catch { return "ffmpeg isn't installed, and the pictures are laid out with it."; }
  return null;
}

// Reads one post. `dir` is where its pictures go (made if missing); `kind` is
// the post's kind from its link ("reel" must show a video).
// Resolves to { status, why?, http, owner, caption, seconds, frames, sheets,
// cut }: status is ok, no-video (a photo: one picture of the page), blocked,
// unavailable or failed.
// A post that is blocked, unavailable or failed also gives `kept`: a picture
// of the page and its text, saved in `dir` as failed-page.jpg and .txt.
export async function readPost(code, { dir, kind = "reel", chromePath, log = () => {} } = {}) {
  const { chromium } = await import("playwright-core");
  const executablePath = chromePath || process.env.CHROME_PATH || CHROME;
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ executablePath, headless: true });
  const watchdog = setTimeout(() => { browser.close().catch(() => {}); }, WHOLE_MS);
  const empty = { http: null, owner: null, caption: null, seconds: 0, frames: 0, sheets: [], cut: false };
  try {
    // A profile for this one page: nothing signed in, nothing kept.
    const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT } });
    const page = await context.newPage();
    // The last answer to the page's own address, kept in case Chrome shows no
    // page for it.
    let last = null;
    page.on("response", (r) => {
      try { if (r.request().isNavigationRequest() && r.frame() === page.mainFrame()) last = { http: r.status(), url: r.url() }; } catch { /* a closed page */ }
    });
    let response = null, loadError = null;
    try {
      response = await page.goto(`https://www.instagram.com/p/${code}/embed/captioned/`, { waitUntil: "domcontentloaded", timeout: 45000 });
    } catch (e) {
      loadError = String(e?.message || e);
    }
    const http = response ? response.status() : last?.http ?? null;
    if (loadError) return { ...empty, ...readAnswer({ http, url: last?.url || page.url(), loadError }), http };

    // A reel's player can take a moment to appear.
    await page.waitForSelector("video", { state: "attached", timeout: 12000 }).catch(() => null);
    await page.waitForTimeout(1500);
    const cookies = await context.cookies();
    if (cookies.some((c) => c.name === "sessionid" && c.value)) {
      return { ...empty, http, status: "failed", why: "a signed-in session was found, and the reader never uses one" };
    }
    const seen = await page.evaluate(() => {
      const say = (sel) => (document.querySelector(sel)?.innerText || "").replace(/\s+/g, " ").trim();
      return {
        text: (document.body?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 3000),
        owner: say(".UsernameText") || say(".HeaderText .Username") || say(".CaptionUsername"),
        caption: say(".Caption").slice(0, 1500),
        hasVideo: !!document.querySelector("video"),
      };
    });
    const answer = readAnswer({
      http, url: page.url(), text: seen.text, hasVideo: seen.hasVideo, isPost: !!(seen.owner || seen.caption), wantsVideo: kind === "reel",
    });
    const base = { ...empty, ...answer, http, owner: seen.owner || null, caption: seen.caption || null };
    if (answer.status !== "ok" && answer.status !== "no-video") {
      // Keep what the page showed, so the cause can be seen without opening
      // the post a second time. A help only: it never changes the answer.
      const kept = [];
      try {
        const shot = path.join(dir, "failed-page.jpg");
        await page.screenshot({ path: shot, type: "jpeg", quality: 70 });
        kept.push(shot);
        const note = path.join(dir, "failed-page.txt");
        fs.writeFileSync(note, `${page.url()}\nhttp ${http}\n${answer.status}: ${answer.why || ""}\n\n${seen.text}\n`);
        kept.push(note);
      } catch { /* the page closed first */ }
      return { ...base, kept };
    }

    if (answer.status === "no-video") {
      const file = path.join(dir, "page.jpg");
      await page.setViewportSize({ width: 540, height: 1100 });
      await page.screenshot({ path: file, type: "jpeg", quality: 80 });
      return { ...base, sheets: [file] };
    }

    // The video, paused, filling the window, with nothing drawn over it. It
    // is marked, so the same one is stepped through if the page has two.
    const video = await page.evaluate(async ({ w, h }) => {
      const v = document.querySelector("video");
      v.setAttribute("data-reader", "1");
      v.muted = true;
      const played = await Promise.race([
        v.play().then(() => "", (e) => String(e).slice(0, 160)),
        new Promise((r) => setTimeout(() => r("it didn't start within 15 seconds"), 15000)),
      ]);
      if (played) return { error: played };
      for (let i = 0; i < 60 && !(v.readyState >= 2 && v.duration); i++) await new Promise((r) => setTimeout(r, 250));
      v.pause();
      for (let e = v.parentElement; e; e = e.parentElement) {
        e.style.transform = "none"; e.style.overflow = "visible"; e.style.filter = "none"; e.style.contain = "none";
      }
      v.controls = false;
      v.style.cssText = `position:fixed!important;top:0;left:0;width:${w}px;height:${h}px;object-fit:contain;z-index:2147483647;background:#000`;
      document.documentElement.appendChild(v);
      return { seconds: Number.isFinite(v.duration) ? v.duration : 0 };
    }, { w: WIDTH, h: HEIGHT });
    if (!video || video.error || !video.seconds) {
      return { ...base, status: "failed", why: `the video didn't play${video?.error ? `: ${video.error}` : ""}` };
    }

    const last2 = Math.min(video.seconds, MAX_SECONDS);
    let frames = 0;
    for (let t = 1; t < last2; t += STEP_SECONDS) {
      await page.evaluate((at) => new Promise((done) => {
        const v = document.querySelector("video[data-reader]");
        v.onseeked = done; v.currentTime = at; setTimeout(done, 4000);
      }), t);
      await page.waitForTimeout(80);
      const sheet = Math.floor(frames / PER_SHEET), place = frames % PER_SHEET;
      await page.screenshot({ path: path.join(dir, `s${sheet}_${String(place).padStart(3, "0")}.jpg`), type: "jpeg", quality: 80 });
      frames++;
    }
    log(`${frames} pictures of ${Math.round(video.seconds)} seconds`);
    if (!frames) return { ...base, status: "failed", why: "the video was too short to take a picture of" };

    const sheets = [];
    for (let s = 0; s * PER_SHEET < frames; s++) {
      const out = path.join(dir, `sheet-${s + 1}.jpg`);
      await run("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "1", "-i", path.join(dir, `s${s}_%03d.jpg`),
        "-vf", "scale=216:384,tile=10x3", "-frames:v", "1", out]);
      sheets.push(out);
    }
    return { ...base, seconds: Math.round(video.seconds), frames, sheets, cut: video.seconds > MAX_SECONDS };
  } catch (e) {
    return { ...empty, status: "failed", why: `the reading stopped: ${String(e?.message || e).split("\n")[0].slice(0, 160)}` };
  } finally {
    clearTimeout(watchdog);
    await browser.close().catch(() => {});
  }
}
