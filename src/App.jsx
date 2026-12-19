import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "./supabase";
import Auth from "./Auth";
import FlashcardApp, { clearPodcastsPlace, hasLanguageChoice } from "./FlashcardApp";
import { COURSES, readCourse, writeCourse, clearCourse } from "./lib/course";
import { clearDeckCache } from "./useUserDeck";
import { clearTutorThread } from "./lib/tutorThreads";
import { clearStudyPlace } from "./lib/studyPlace";
import { T } from "./theme";
import { clearPodcastDrafts } from "./usePodcasts";
import { clearKey } from "./lib/anthropicKey";
import { clearAnswersCopies } from "./lib/answersCopy";
import { clearHistoryCopies } from "./lib/historyCopy";
import { clearLessonPdfs } from "./lib/lessonPdfs";

// How long to wait for getSession() before giving up on it.
//
// getSession() reads local storage first, so on a healthy project it settles
// in milliseconds. It hangs only when it has to reach Supabase and Supabase
// isn't there — which on the free tier means the project auto-paused after
// ~7 days idle. Without this timeout the promise never settles, `loading`
// stays true, and the app sits on "Loading…" forever with nothing on screen
// to say why. Ten seconds is far longer than the healthy path ever needs and
// short enough that the failure is still obviously a failure.
const SESSION_TIMEOUT_MS = 10000;

// How long to wait before admitting we are waiting. Long enough that a session
// read from local storage never trips it, short enough that a real stall does
// not look like a hung page.
const SLOW_AFTER_MS = 450;

// The old score tally's copy, which nothing reads since 2026-12-19.
const clearProgressCache = (id) => { try { localStorage.removeItem("progress-cache:" + id); } catch { /* storage blocked */ } };

// Everything this browser keeps for one person: the copies of their deck and
// scores, their places, their tutor thread, their language choice and their
// Anthropic key. Both caches key on the user id, so they survive a sign-out
// otherwise, leaving one person's deck, scores and paid key in localStorage
// for whoever uses the browser next. Run only once the sign-out has gone
// through (or been seen from another tab), never before: a sign-out that
// fails must leave the student's language and place as they were.
function wipeLocalCopies(userId) {
  clearDeckCache(userId);
  clearProgressCache(userId);
  clearTutorThread(userId);
  clearStudyPlace(userId);
  // Podcasts (the owner alone, since 2026-11-25): the page the owner was on,
  // kept in this browser, and the unsent answers and lists kept in memory.
  clearPodcastsPlace(userId);
  clearPodcastDrafts(userId);
  // The Spanish deck's copies, kept under their own name (lib/course.js).
  const es = COURSES.es.store(userId);
  if (es) { clearDeckCache(es); clearProgressCache(es); clearStudyPlace(es); }
  clearCourse(userId);
  // The copies of their exercise and dialogue answers, both courses'.
  clearAnswersCopies(userId);
  // The copies of their record of card answers, both courses'.
  clearHistoryCopies(userId);
  // Laura's lesson PDFs, which are for people signed in.
  clearLessonPdfs();
  // The student's own Anthropic key spends real money on their account.
  clearKey(userId);
}

// The sign-in this browser kept from the last visit, read at once.
//
// getSession() waits for the sign-in software to start, and when the kept
// pass has run out (it lasts an hour) starting means asking the server for a
// new one. So the first visit of a day showed nothing, then "Loading…", for
// as long as that took: 1.0 s when measured on 2026-12-04, with the deck
// sitting in this browser all the while (owner, 2026-12-03: "it still has the
// loading screens that take several seconds"). The app now opens on the kept
// sign-in, so the kept deck is on screen at once, and the pass is renewed
// meanwhile: everything sent to the server waits for the new pass by itself.
// If the server says the sign-in has ended, the sign-in page takes over, as
// it did before.
//
// Not when the address carries a sign-in (an emailed link): that one is for
// the sign-in software to read first.
function keptSession() {
  try {
    if (/[#?&](access_token|code|error|error_description)=/.test(window.location.href)) return null;
    const kept = JSON.parse(localStorage.getItem(supabase.auth.storageKey) || "null");
    return kept && kept.refresh_token && kept.user?.id ? kept : null;
  } catch {
    // No storage, or nothing readable in it: wait for getSession(), as before.
    return null;
  }
}

export default function App() {
  const [session, setSession] = useState(keptSession);
  const [loading, setLoading] = useState(() => !session);
  // Whether the sign-in software has itself handed over a sign-in on this
  // page. Until it has, the one on screen is only what the browser kept.
  const confirmed = useRef(false);
  const [authError, setAuthError] = useState("");
  const [retry, setRetry] = useState(0);
  // French or Spanish, for someone who has the Spanish module, chosen with the
  // flag in the top-right corner (owner, 2026-10-22). Null until chosen on
  // this page: the app then opens on the one used last in this browser.
  const [course, setCourse] = useState(null);
  // Set when Sign out fails (offline, or Supabase's sign-in service down).
  const [signOutError, setSignOutError] = useState("");
  // Who is signed in, for the listener below, which outlives each render.
  const userIdRef = useRef(null);
  // The stored language, read once per sign-in: a tab keeps its own language
  // until its own flag is used, whatever another tab chooses meanwhile.
  const signInCourse = useRef({ userId: null, course: null });
  // Whether the wait has gone on long enough to be worth saying so.
  //
  // getSession() reads local storage first, so on the normal path it settles
  // within a frame or two — but it is async, so SOMETHING has to be painted
  // meanwhile, and painting the word "Loading…" is what flashes every time you
  // come back to a tab Chrome discarded. Hold the message back a beat and the
  // fast path never shows it at all; a genuinely slow or paused backend still
  // explains itself, just after the moment where an explanation is useful
  // rather than noise.
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(t);
  }, [loading]);

  useEffect(() => {
    // `settled` guards against the timeout and the response racing: whichever
    // lands first wins and the other becomes a no-op.
    let settled = false;
    const finish = (fn) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };
    const timer = setTimeout(
      () =>
        finish(() => {
          // The app opened on the sign-in the browser kept, and the server
          // still hasn't answered: nothing can be read or saved, so say so.
          // It comes back by itself once the server answers (below).
          if (!confirmed.current) setSession(null);
          setAuthError("timeout");
          setLoading(false);
        }),
      SESSION_TIMEOUT_MS
    );

    // Grab the existing session on mount
    supabase.auth
      .getSession()
      .then(({ data: { session } }) =>
        finish(() => {
          if (session) confirmed.current = true;
          setSession(session);
          setAuthError("");
          setLoading(false);
        })
      )
      .catch((e) =>
        finish(() => {
          console.error("getSession failed:", e);
          setAuthError(e?.message || "unknown error");
          setLoading(false);
        })
      );

    // Subscribe to auth state changes (login, logout, token refresh). If the
    // backend comes back on its own, this clears the error screen without a
    // reload.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Only an actual sign-out clears the session.
      //
      // Coming back to a backgrounded tab makes supabase-js re-check the
      // token, and that can report a null session for a moment before the
      // refreshed one lands. Taking it at face value swapped the app for the
      // sign-in screen and back, and because that UNMOUNTS FlashcardApp it
      // came back with its deck unloaded — which is the "Loading…" flash you
      // get on returning to the tab. The app is already on screen; a token
      // refresh is not a reason to tear it down.
      if (event === "SIGNED_OUT") {
        // Also when the sign-out came from another tab: this tab's copies
        // go too, before the app unmounts.
        // Not when the sign-in the browser kept turns out to have ended as
        // the page opens: the copies stayed then, before the app opened on
        // the kept sign-in, and they stay now.
        if (userIdRef.current && confirmed.current) wipeLocalCopies(userIdRef.current);
        confirmed.current = false;
        setSignOutError("");
        setSession(null);
        return;
      }
      if (!session) return;
      confirmed.current = true;
      setSession(session);
      setAuthError("");
    });
    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, [retry]);

  const handleSignOut = async () => {
    const userId = session?.user?.id;
    setSignOutError("");
    let failure = null;
    try {
      const { error } = await supabase.auth.signOut();
      failure = error || null;
    } catch (e) {
      failure = e || new Error("sign out failed");
    }
    if (failure) {
      // Still signed in: leave the language, the place and the caches alone.
      setSignOutError("Couldn't sign out. Check your connection and try again.");
      return;
    }
    wipeLocalCopies(userId);
    setCourse(null);
  };

  const tryAgain = useCallback(() => {
    setAuthError("");
    setLoading(true);
    setRetry((n) => n + 1);
  }, []);

  if (loading) {
    // Painted in the app's own background either way, so the fast path is a
    // held frame rather than a white flash followed by text.
    return <div style={centred}>{slow ? <span>Loading…</span> : null}</div>;
  }

  // Reaching Supabase failed. Say so, rather than sitting on "Loading…" —
  // the cause is almost always a paused free-tier project, which is fixable
  // in about ten seconds once you know that's what happened.
  if (authError && !session) {
    return (
      <div style={{ ...centred, flexDirection: "column", gap: 14, padding: 24, textAlign: "center" }}>
        <p style={{ margin: 0, fontSize: 17, color: "#444" }}>
          Couldn't reach the server.
        </p>
        <p style={{ margin: 0, fontSize: 14, maxWidth: 420, lineHeight: 1.5 }}>
          {authError === "timeout"
            ? "Check your internet connection, then try again. (If you run this app and the connection is fine: a database idle for a week or so may have been paused — resume the project in the Supabase dashboard.)"
            : authError}
        </p>
        <button
          onClick={tryAgain}
          style={{
            marginTop: 6,
            padding: "8px 20px",
            fontSize: 14,
            fontFamily: "inherit",
            color: "#fff",
            background: T.color.secondary,
            border: "none",
            borderRadius: 8,
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  userIdRef.current = session?.user?.id || null;
  const signOutBanner = signOutError ? (
    <div role="alert" onClick={() => setSignOutError("")} style={{ position: "fixed", top: 12, left: "50%", transform: "translateX(-50%)", zIndex: 5000, background: T.color.secondary, color: "#fff", padding: "10px 18px", borderRadius: 8, fontSize: 14, fontFamily: "sans-serif", cursor: "pointer", boxShadow: "0 4px 16px rgba(0,0,0,0.25)" }}>
      {signOutError}
    </div>
  ) : null;
  if (!session) { signInCourse.current = { userId: null, course: null }; return <Auth />; }

  // Someone with the Spanish module has French and Spanish, switched with the
  // flag in the top-right corner. Each is the app mounted afresh (the key),
  // with its own deck, lessons and place.
  if (hasLanguageChoice(session.user)) {
    const userId = session.user.id;
    if (signInCourse.current.userId !== userId) signInCourse.current = { userId, course: readCourse(userId) };
    const current = course || signInCourse.current.course;
    const choose = (c) => { writeCourse(userId, c); setCourse(c); };
    return <>{signOutBanner}<FlashcardApp key={current} course={current} onCourse={choose} user={session.user} onSignOut={handleSignOut} /></>;
  }

  return <>{signOutBanner}<FlashcardApp user={session.user} onSignOut={handleSignOut} /></>;
}

const centred = {
  background: T.color.background,
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontFamily: "'Georgia', serif",
  color: "#888",
};
