-- StudyHub – serverové hledání napříč všemi třídami.
--
-- Proč: web drží všechny zápisy, testy a dotazy v paměti. Jakmile jich jsou
-- tisíce, je to pomalé. Tahle funkce hledá přímo v databázi (pg_trgm),
-- najde shodu i bez diakritiky a vrací jen to, co se opravdu hodí.
--
-- Spusť v Supabase → SQL Editor → New query → Run. Je bezpečné ho pustit opakovaně.

-- 1) Rozšíření pro podobnost textu a hledání bez diakritiky.
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- 2) Text z fotek (OCR) se musí mít kam uložit, jinak se ztrácí při obnovení.
alter table public.notes add column if not exists ocr_text text;

comment on column public.notes.ocr_text is
  'Text přečtený z fotek zápisu (OCR) – hledání ho používá místo načítání obrázků.';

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

-- 3) Indexy pro časté hledání (trigramy zvládnou i „%část slova%“).
create index if not exists notes_title_trgm_idx    on public.notes using gin (title extensions.gin_trgm_ops);
create index if not exists notes_content_trgm_idx  on public.notes using gin (content extensions.gin_trgm_ops);
create index if not exists notes_ocr_trgm_idx      on public.notes using gin (ocr_text extensions.gin_trgm_ops);
create index if not exists exams_topic_trgm_idx    on public.exams using gin (topic extensions.gin_trgm_ops);
create index if not exists qa_question_trgm_idx    on public.qa   using gin (question extensions.gin_trgm_ops);

-- 4) Jedno hledání pro zápisy, testy i poradnu.
--    Bezpečnost: security invoker + RLS, takže každý vidí jen to, co smí.
create or replace function public.search_studyhub(
  p_query text,
  p_class text default null,
  p_limit int default 60
)
returns table (kind text, id bigint, payload jsonb, rank real)
language sql
stable
security invoker
set search_path = public, extensions, pg_temp
as $$
  with params as (
    select lower(unaccent(trim(coalesce(p_query, '')))) as needle,
           greatest(1, least(coalesce(p_limit, 60), 200)) as lim
  ),
  needle as (
    select params.needle, params.lim, '%' || params.needle || '%' as pattern
    from params
    where params.needle <> ''
  )
  select hits.kind, hits.id, hits.payload, hits.rank
  from (
    select 'note'::text as kind,
           n.id,
           jsonb_build_object(
             'id', n.id, 'class_code', n.class_code, 'subject', n.subject, 'type', n.type,
             'title', n.title, 'content', left(coalesce(n.content, ''), 600),
             'author_email', n.author_email, 'created_at', n.created_at,
             'ocr_text', left(coalesce(n.ocr_text, ''), 4000)
           ) as payload,
           greatest(
             similarity(lower(unaccent(n.title)), needle.needle),
             similarity(lower(unaccent(coalesce(n.content, ''))), needle.needle),
             similarity(lower(unaccent(coalesce(n.ocr_text, ''))), needle.needle)
           )::real as rank
    from public.notes n cross join needle
    where n.subject <> '__CONFIG__'
      and (p_class is null or n.class_code = p_class)
      and (
        n.title ilike needle.pattern
        or coalesce(n.content, '') ilike needle.pattern
        or coalesce(n.ocr_text, '') ilike needle.pattern
        or lower(unaccent(n.title)) like needle.pattern
        or lower(unaccent(coalesce(n.content, ''))) like needle.pattern
        or lower(unaccent(coalesce(n.ocr_text, ''))) like needle.pattern
      )
    union all
    select 'exam'::text,
           e.id,
           jsonb_build_object(
             'id', e.id, 'class_code', e.class_code, 'subject', e.subject,
             'topic', e.topic, 'exam_date', e.exam_date, 'author_email', e.author_email
           ),
           similarity(lower(unaccent(e.topic)), needle.needle)::real
    from public.exams e cross join needle
    where (p_class is null or e.class_code = p_class)
      and (
        e.topic ilike needle.pattern
        or e.subject ilike needle.pattern
        or lower(unaccent(e.topic)) like needle.pattern
      )
    union all
    select 'qa'::text,
           a.id,
           jsonb_build_object(
             'id', a.id, 'class_code', a.class_code, 'subject', a.subject,
             'question', a.question, 'replies', a.replies, 'author_email', a.author_email
           ),
           similarity(lower(unaccent(a.question)), needle.needle)::real
    from public.qa a cross join needle
    where a.subject <> '__GLOBAL_CHAT__'
      and (p_class is null or a.class_code = p_class)
      and (
        a.question ilike needle.pattern
        or lower(unaccent(a.question)) like needle.pattern
        or lower(unaccent(a.replies::text)) like needle.pattern
      )
  ) hits
  order by hits.rank desc, hits.id desc
  limit (select lim from params);
$$;

revoke all on function public.search_studyhub(text, text, int) from public;
revoke all on function public.search_studyhub(text, text, int) from anon;
grant execute on function public.search_studyhub(text, text, int) to authenticated;
