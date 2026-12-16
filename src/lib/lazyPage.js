// A page in a file of its own (React's lazy), which survives an update to the
// app.
//
// Each page is a file whose name changes with every release. A tab opened
// before a release still asks for the old name, which the server no longer
// has, and the whole app went blank (owner, 2026-11-26: "test isn't even
// loading properly"; the console said "Failed to fetch dynamically imported
// module .../LessonTestPage-PWZlo5l3.js"). So a page that can't be fetched
// reloads the app, which fetches the new release. Once a minute at most, so a
// page that is really missing shows its error instead of reloading for ever.

import { lazy } from "react";

const KEY = "reloaded-for-update";

export function lazyPage(load) {
  const page = lazy(() => load().catch((err) => {
    let last = 0;
    try { last = Number(sessionStorage.getItem(KEY)) || 0; } catch { /* no storage: reload anyway */ }
    if (Date.now() - last > 60000) {
      try { sessionStorage.setItem(KEY, String(Date.now())); } catch { /* as above */ }
      window.location.reload();
      return new Promise(() => {});
    }
    throw err;
  }));
  page.download = load;
  return page;
}

// Downloads pages before they are opened, once the browser has nothing more
// pressing to do. Every release gives each page a new file, so the first time
// a page was opened after one, it showed nothing for the 0.4 to 1 s its file
// took (measured 2026-12-16; owner: "Yes, build all three"). One that can't be
// fetched here is left alone: opening it asks again, as above.
// Gives back what calls it off.
export function downloadPages(pages) {
  const start = () => { for (const page of pages) page.download().catch(() => {}); };
  // Safari has no requestIdleCallback.
  if (typeof requestIdleCallback !== "function") {
    const t = setTimeout(start, 1500);
    return () => clearTimeout(t);
  }
  const id = requestIdleCallback(start, { timeout: 4000 });
  return () => cancelIdleCallback(id);
}
