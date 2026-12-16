// The browser's copy of a student's record of answers (card_reviews), for the
// graph on Stats (2026-12-15).
//
// The graph, the days studied and each lesson's last 7 days are worked out
// from every answer ever given (lib/progressHistory.js). The record was asked
// for when Stats opened, 1,000 answers per request, one request after
// another, and the graph wasn't there until the last had come: 1.2 to 1.4 s
// for the owner's 2,373 Spanish answers, and longer with every answer given
// (owner, 2026-12-15: "why does this graph always take a second to load").
// So the record is kept in this browser: Stats draws from it at once, then
// asks only for the answers saved since.
//
// Kept in IndexedDB, not localStorage as the deck and the exercise answers
// are. localStorage gives a site about 5 million characters, which the decks
// already use much of, and this record only ever grows.
//
// What a copy holds:
//   - every answer the server has sent, and each answer given in this browser
//     as it is given (keepAnswer), so today's figures are right at once even
//     when Stats wasn't opened after studying;
//   - syncedTo, the moment of the last answer the server sent. The next read
//     starts there, not at the last answer in the copy: one given here may be
//     later than one given on another device that hasn't been read yet;
//   - wholeAt, when the whole record was last read. Reading only newer
//     answers never sees an older one saved late (a phone that was offline),
//     nor an answer kept here whose save never reached the server, so the
//     whole record is read again once a day, behind the graph (isOld).
//
// Every function here settles whatever happens: storage is refused in some
// private windows. Without a copy Stats waits for the server, as it did.

import { HISTORY_COLUMNS } from "./progressHistory.js";

const NAME = "deja-review";
const ANSWERS = "answers"; // [user, course, answer id] -> the answer
const READS = "answer-reads"; // [user, course] -> { syncedTo, wholeAt }
const COLUMNS = HISTORY_COLUMNS.split(", ");
const DAY = 24 * 60 * 60 * 1000;
// Longer than this and Stats goes on without the copy.
const READ_LIMIT_MS = 500;

let opening = null;
function open() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(ANSWERS);
      req.result.createObjectStore(READS);
    };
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

// Runs `work` in one transaction, so a copy is never half written. Resolves
// with what `work` returned once the transaction is complete.
async function within(mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([ANSWERS, READS], mode);
    let out;
    tx.oncomplete = () => resolve(out);
    tx.onerror = tx.onabort = () => reject(tx.error);
    out = work(tx.objectStore(ANSWERS), tx.objectStore(READS));
  });
}

// Every key that starts with these parts: an array sorts after any text.
const under = (...parts) => IDBKeyRange.bound(parts, [...parts, []]);
const slim = (row) => Object.fromEntries(COLUMNS.map((k) => [k, row[k] ?? null]));

export const isOld = (kept, now = Date.now()) => !(now - kept.wholeAt < DAY);

// { rows, syncedTo, wholeAt } as kept, or null when there is no copy to show.
export async function readHistoryCopy(userId, course) {
  if (!userId) return null;
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), READ_LIMIT_MS); });
  const read = within("readonly", (answers, reads) => ({
    rows: answers.getAll(under(userId, course)),
    read: reads.get([userId, course]),
  })).then(({ rows, read }) => (read.result ? { rows: rows.result, ...read.result } : null));
  try {
    return await Promise.race([read, late]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// What the server has just sent. `whole`: the rows are the whole record, and
// take the place of everything kept; otherwise they are added to it.
export async function writeHistoryCopy(userId, course, { rows, syncedTo, wholeAt, whole }) {
  if (!userId) return;
  try {
    await within("readwrite", (answers, reads) => {
      if (whole) answers.delete(under(userId, course));
      for (const r of rows) answers.put(slim(r), [userId, course, r.id]);
      reads.put({ syncedTo, wholeAt }, [userId, course]);
    });
  } catch {
    // Full, or no storage: the next visit waits for the server.
  }
}

// An answer just given here, or corrected (the same id again). Only added to
// a copy that exists: on its own it would be no record at all.
export async function keepAnswer(userId, course, row) {
  if (!userId) return;
  try {
    await within("readwrite", (answers, reads) => {
      const read = reads.get([userId, course]);
      read.onsuccess = () => { if (read.result) answers.put(slim(row), [userId, course, row.id]); };
    });
  } catch {
    // The next read from the server brings it.
  }
}

// Signing out: one person's answers have no business staying in a browser
// that may not be theirs alone. Both courses', for that person.
export async function clearHistoryCopies(userId) {
  if (!userId) return;
  try {
    await within("readwrite", (answers, reads) => {
      answers.delete(under(userId));
      reads.delete(under(userId));
    });
  } catch {
    // Storage unavailable. Nothing to clear that we can reach.
  }
}
