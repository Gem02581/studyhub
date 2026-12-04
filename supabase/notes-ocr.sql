-- Text přečtený z fotek zápisu (OCR).
-- Spusť v Supabase → SQL Editor. Bez sloupce web funguje dál, jen se text
-- z fotek neukládá do databáze a hledá se pouze z cache v prohlížeči.

alter table public.notes add column if not exists ocr_text text;

comment on column public.notes.ocr_text is
  'Text přečtený z fotek zápisu (OCR) – hledání ho používá místo načítání obrázků.';

-- Autor (nebo admin) smí doplnit OCR text ke svému zápisu.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'notes' and policyname = 'Autor doplní OCR text'
  ) then
    create policy "Autor doplní OCR text" on public.notes
      for update
      using (lower(author_email) = lower(auth.jwt() ->> 'email') or public.is_admin())
      with check (lower(author_email) = lower(auth.jwt() ->> 'email') or public.is_admin());
  end if;
end $$;
