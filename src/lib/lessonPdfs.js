// Laura Caufour's own lesson PDFs, which the "Lesson notes" panel shows in
// place of the notes rewritten for the app (owner, 2026-11-29: "the rewrites
// aren't very good and need alot of work ... just pull up the pdf in the app
// when someone needs to review a lesson"). The rewritten notes stay in the
// lesson files, unshown, for when they have been reworked.
//
// WHERE THE FILES ARE. The private Supabase storage bucket "lesson-pdfs",
// never this repository: the code is public on GitHub. migration_038 lets
// anyone signed in read the bucket; nobody else can. Paths are
// <course>/<lesson id>.pdf, and a lesson Laura split into parts has
// <lesson id>-1.pdf, -2.pdf and so on, shown as one tab each.
//
// The files came from her Drive folders (French: "Français", then "Leçons 1
// à 20" and one folder per topic lesson; Spanish: .claude/spanish-lessons),
// copied 2026-11-29. "Adjectif ou adverbe ?" was written for the app and has
// no PDF of hers, so it keeps its notes.

import { supabase } from "../supabase";

export const LESSON_PDF_BUCKET = "lesson-pdfs";

// How many parts each lesson's PDF comes in. A lesson not listed has none.
const FRENCH = {
  lecon1: 1, lecon2: 1, lecon3: 1, lecon4: 1, lecon5: 1, lecon6: 3, lecon7: 1,
  lecon8: 1, lecon9: 1, lecon10: 1, lecon11: 2, lecon12: 1, lecon13: 1,
  lecon14: 1, lecon15: 1, lecon16: 1, lecon17: 1, lecon18: 1, lecon19: 1,
  lecon20: 1,
  imperatif: 1, gerondif: 1, plusqueparfait: 1, voiepassive: 1,
  pronomsrelatifs: 1, subjonctif: 1, subjonctifpasse: 1, condition: 1,
  communication: 1, demonstratifs: 1, negation: 1, pronomen: 1, pronoms: 1,
};

// Every Spanish lesson has one (Laura's Lección 7 and 12 are separate
// lessons per part in the app, so each part is its own lesson here).
const SPANISH = [
  "leccion1", "leccion2", "leccion3", "leccion4", "leccion5", "leccion6",
  "leccion7-1", "leccion7-2", "leccion7-3", "leccion8", "leccion9", "leccion10",
  "leccion11", "leccion12-1", "leccion12-2", "leccion13", "leccion14",
  "leccion15", "leccion16", "leccion17", "leccion18", "leccion19", "leccion20",
  "leccion21", "leccion22", "leccion23",
];

// The lesson's PDFs, in order: [{ label, path }]. Empty when it has none.
export function lessonPdfs(lesson) {
  const id = lesson?.id;
  if (!id) return [];
  if (SPANISH.includes(id)) return [{ label: "Lesson", path: `es/${id}.pdf` }];
  const parts = FRENCH[id];
  if (!parts) return [];
  if (parts === 1) return [{ label: "Lesson", path: `fr/${id}.pdf` }];
  return Array.from({ length: parts }, (_, i) => ({ label: `Part ${i + 1}`, path: `fr/${id}-${i + 1}.pdf` }));
}

// Whether the panel has anything to show for this lesson.
export function hasLessonNotes(lesson) {
  return lessonPdfs(lesson).length > 0 || !!lesson?.notes?.length;
}

// The PDF's bytes, kept for the visit so reopening the panel doesn't download
// it again. A failed download isn't kept, so the next open tries again.
const bytesCache = new Map();
export function loadLessonPdf(path) {
  if (!bytesCache.has(path)) {
    const p = (async () => {
      const { data, error } = await supabase.storage.from(LESSON_PDF_BUCKET).download(path);
      if (error || !data) throw new Error(error?.message || "no file");
      return new Uint8Array(await data.arrayBuffer());
    })();
    bytesCache.set(path, p);
    p.catch(() => bytesCache.delete(path));
  }
  return bytesCache.get(path);
}
