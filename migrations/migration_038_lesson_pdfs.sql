-- migration_038: signed-in users may open Laura's lesson PDFs (2026-11-29)
--
-- WHAT THIS IS FOR
--
-- The "Lesson notes" panel now shows the lesson's own PDF from Laura Caufour
-- (owner, 2026-11-29: "just pull up the pdf in the app when someone needs to
-- review a lesson"). The PDFs are in the private storage bucket "lesson-pdfs"
-- (fr/<lesson id>.pdf, es/<lesson id>.pdf; a lesson in parts has
-- <lesson id>-1.pdf, -2.pdf ...). The bucket is private because the app's code
-- is public on GitHub, so the files can't be in the code: without this rule
-- nobody but the server can open them.
--
-- WHAT THIS CHANGES
--
-- One rule on storage.objects: anyone signed in to the app may read the files
-- in "lesson-pdfs". Nobody may add, change or delete them from the app; that
-- stays with the service key. Anyone not signed in still gets nothing. The
-- bucket itself is made here too, in case it isn't there yet. Nothing else
-- changes, and nothing is deleted. Safe to run more than once.

-- The bucket only where storage keeps its buckets: the tests' stand-in
-- Postgres has storage.objects but no storage.buckets.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, allowed_mime_types)
    values ('lesson-pdfs', 'lesson-pdfs', false, array['application/pdf'])
    on conflict (id) do nothing;
  end if;
end $$;

drop policy if exists "Signed-in users read lesson PDFs" on storage.objects;
create policy "Signed-in users read lesson PDFs"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'lesson-pdfs');
