// dejareview: audio module
//
// Speech is the browser's own speechSynthesis. There is no backend and no
// key: the Azure TTS and pronunciation-assessment endpoints (api/tts.js,
// api/pronounce.js) were unauthenticated proxies to the deploy owner's Azure
// subscription — anyone who found the URLs could bill them — and have been
// removed rather than secured. Browser speech was already the fallback and
// costs nothing.
//
// speakFrench(text) is the whole of it. The microphone recorder and the
// pronunciation scores it fed were removed on 2026-12-19: nothing had shown
// them since their server was.
//
// The IndexedDB audio cache went with the MP3s it existed to cache.

// Clean text for cleaner TTS output: strip parentheticals, replace slashes
// with commas (so "le vendeur / la vendeuse" reads naturally), collapse spaces
function cleanForTts(text) {
  return text
    .replace(/\([^)]*\)/g, "")
    .replace(/\s*\/\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

// The language the browser voice speaks: French, or Spanish in the Spanish
// module (2026-10-22), which sets it when it opens (src/lib/course.js).
// Mexican Spanish first, the course's own; then any Latin American voice;
// then any Spanish one, which still reads Spanish with a Spanish mouth.
const VOICES = {
  fr: { lang: "fr-FR", prefer: ["fr"], name: "French" },
  es: { lang: "es-MX", prefer: ["es-mx", "es-us", "es-419", "es"], name: "Spanish" },
};
let speechLanguage = "fr";
export function setSpeechLanguage(code) {
  speechLanguage = VOICES[code] ? code : "fr";
}
// For Spanish, a full voice before the novelty ones macOS lists first:
// "Eddy (Spanish (Mexico))", "Grandma (Spanish (Mexico))" and the rest are
// named with brackets, Paulina isn't. French keeps the first it finds, as it
// always has.
function pickVoice(voices, v, code) {
  for (const p of v.prefer) {
    const all = voices.filter((x) => x.lang && x.lang.toLowerCase().replace("_", "-").startsWith(p));
    const hit = (code === "es" && all.find((x) => !/\(/.test(x.name || ""))) || all[0];
    if (hit) return hit;
  }
  return null;
}

export function stopSpeaking() {
  try {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  } catch {}
}

// The browser's own speech synthesis — the only speech path there is now.
//
// This was written as the FALLBACK for Azure: without AZURE_SPEECH_KEY and
// AZURE_SPEECH_REGION, /api/tts answered 500 and the speaker button did
// nothing at all — no sound, no message, nothing to distinguish
// "misconfigured" from "broken" — so falling back meant the button always did
// something and a missing key cost only voice quality. That endpoint no longer
// exists (see the note at the top of this file), so there is nothing to fall
// back FROM. The reasoning is kept because it is still the argument for
// restoring Azure behind a fallback rather than in place of one.
//
// Resolves true if it actually spoke, false if the reading was cut short or
// failed, and null when the browser has no voice for the language.
function speakWithBrowser(text) {
  return new Promise((resolve) => {
    const synth = typeof window !== "undefined" && window.speechSynthesis;
    if (!synth) return resolve(null);

    const speak = () => {
      try {
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const want = VOICES[speechLanguage];
        utter.lang = want.lang;
        utter.rate = 0.95;
        const voice = pickVoice(synth.getVoices() || [], want, speechLanguage);
        // Without a French voice the platform reads French with an English
        // mouth, which is worse than useless for pronunciation practice.
        if (!voice) {
          console.warn(`No ${want.name} voice installed for browser speech.`);
          return resolve(null);
        }
        utter.voice = voice;
        utter.onend = () => resolve(true);
        utter.onerror = () => resolve(false);
        synth.speak(utter);
      } catch {
        resolve(false);
      }
    };

    // getVoices() is empty until the list loads, on first call in most
    // browsers — wait for it once rather than deciding there are no voices.
    if ((synth.getVoices() || []).length > 0) return speak();
    let done = false;
    const onVoices = () => {
      if (done) return;
      done = true;
      synth.removeEventListener("voiceschanged", onVoices);
      speak();
    };
    synth.addEventListener("voiceschanged", onVoices);
    setTimeout(onVoices, 1200);
  });
}

// Speak French text. Resolves when playback ends: true if it spoke, null if
// the browser has no voice for the language (the caller says so).
//
// This used to call /api/tts, which proxied Azure Speech on the deploy
// owner's subscription — with no authentication, so anyone who found the URL
// could bill it. The endpoint is gone. The browser's own speech synthesis was
// already the fallback path and costs nothing, so it is now the only path.
//
// Bringing Azure back means restoring api/tts.js behind requireUser (and,
// if it should not be the owner paying, a per-user credential like the
// Anthropic one).
export async function speakFrench(text) {
  if (!text || typeof window === "undefined") return false;
  const clean = cleanForTts(text);
  if (!clean) return false;
  stopSpeaking();
  return speakWithBrowser(clean);
}

// ═══════════════════════════════════════════════════════════════════════════
// FEATURE DETECTION
// ═══════════════════════════════════════════════════════════════════════════

// Was `typeof Audio !== "undefined"`, which described playing an MP3 blob
// from Azure. What speaks now is speechSynthesis, so that is what to test —
// otherwise the speaker button renders on a browser that cannot use it.
export const TTS_AVAILABLE =
  typeof window !== "undefined" && "speechSynthesis" in window;
