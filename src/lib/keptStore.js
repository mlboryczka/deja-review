// A small store in this browser for what a page shows first, so the page
// opens on it while the server is asked again (2026-12-16; owner: "are there
// any other similar loading optimizations we can do?"). It holds:
//   - Podcasts: the podcasts followed, the episode lists and the answers
//     (src/usePodcasts.js);
//   - Laura's lesson PDFs, once opened (lib/lessonPdfs.js).
//
// In IndexedDB, for its room: localStorage gives a site about 5 million
// characters, and the decks use much of them (lib/historyCopy.js, which keeps
// the record of answers for Stats in a database of its own).
//
// A key is a list: whose it is first, then what it is. Clearing the first
// part, at sign-out, clears everything under it, and nothing more is kept
// under it until it is read again: a request still on its way when the
// student signs out must not put back what was just cleared.
//
// Every function settles whatever happens: storage is refused in some private
// windows, and then the page waits for the server, as it did.

const NAME = "deja-review-kept";
const STORE = "kept";
// Longer than this and the page goes on without the copy.
const READ_LIMIT_MS = 500;

let opening = null;
function open() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
    req.onsuccess = () => {
      const db = req.result;
      // The browser can close it by itself (its storage cleared): open again.
      db.onclose = () => { opening = null; };
      db.onversionchange = () => { db.close(); opening = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  }).catch((e) => { opening = null; throw e; });
  return opening;
}

async function within(mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    let req;
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
    req = work(tx.objectStore(STORE));
  });
}

// The first parts cleared since they were last read.
const cleared = new Set();

// What is kept under `key`, or null.
export async function readKept(key) {
  cleared.delete(key[0]);
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), READ_LIMIT_MS); });
  try {
    return (await Promise.race([within("readonly", (store) => store.get(key)), late])) ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function writeKept(key, value) {
  if (cleared.has(key[0])) return;
  try {
    await within("readwrite", (store) => store.put(value, key));
  } catch {
    // Full, or no storage: the next visit waits for the server.
  }
}

// Everything whose key starts with `first`. An array sorts after any text.
export async function clearKept(first) {
  if (!first) return;
  cleared.add(first);
  try {
    await within("readwrite", (store) => store.delete(IDBKeyRange.bound([first], [first, []])));
  } catch {
    // Storage unavailable. Nothing to clear that we can reach.
  }
}
