-- =========================================================================
-- StudyHub — knihovna materiálů
-- Spusť v Supabase → SQL Editor (jednou). Nic nemaže, jen přidává.
-- =========================================================================

-- 1) Normalizace textu pro hledání bez diakritiky -------------------------
-- Čistě SQL (translate + regexp), takže žádné rozšíření není potřeba.
create or replace function public.sh_norm(t text)
returns text
language sql
immutable
parallel safe
as $$
  select regexp_replace(
           regexp_replace(
             lower(translate(
               coalesce(t, ''),
               'áäčďéěíľĺňóôöřŕšťúůüýžÁÄČĎÉĚÍĽĹŇÓÔÖŘŔŠŤÚŮÜÝŽ',
               'aacdeeiillnooorrstuuyzaacdeeiillnooorrstuuyz'
             )),
             '[^a-z0-9]+', ' ', 'g'
           ),
           '^ +| +$', '', 'g'
         );
$$;

-- 2) Tabulka materiálů ----------------------------------------------------
create table if not exists public.materials (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_name   text not null default 'Uživatel',
  title         text not null check (char_length(btrim(title)) between 3 and 160),
  description   text not null default '' check (char_length(description) <= 600),
  subject       text not null,
  material_type text not null default 'jine'
                check (material_type in ('pracovni-list', 'zapis', 'reseni', 'test', 'jine')),
  grade         text not null default 'jine',
  tags          text[] not null default '{}',
  file_path     text,
  file_name     text,
  file_type     text,
  file_size     bigint,
  link_url      text,
  downloads     integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint materials_has_content check (file_path is not null or link_url is not null),
  constraint materials_tags_len check (array_length(tags, 1) is null or array_length(tags, 1) <= 6)
);

-- 3) Vyhledávací klíč (bez diakritiky) ------------------------------------
alter table public.materials
  add column if not exists search_key text
  generated always as (
    public.sh_norm(title || ' ' || description || ' ' || subject || ' ' || array_to_string(tags, ' '))
  ) stored;

-- 4) Indexy ---------------------------------------------------------------
create index if not exists materials_created_idx on public.materials (created_at desc);
create index if not exists materials_subject_idx on public.materials (subject);
create index if not exists materials_type_idx    on public.materials (material_type);
create index if not exists materials_grade_idx   on public.materials (grade);
create index if not exists materials_owner_idx   on public.materials (owner_id);

-- 5) updated_at -----------------------------------------------------------
create or replace function public.materials_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists materials_touch_trg on public.materials;
create trigger materials_touch_trg
  before update on public.materials
  for each row execute function public.materials_touch();

-- 6) RLS: číst smí kdokoli, zapisovat jen přihlášený a jen svoje ----------
alter table public.materials enable row level security;

drop policy if exists "Materiály čte kdokoli" on public.materials;
create policy "Materiály čte kdokoli"
  on public.materials for select
  using (true);

drop policy if exists "Přihlášený nahrává svůj materiál" on public.materials;
create policy "Přihlášený nahrává svůj materiál"
  on public.materials for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "Autor upraví svůj materiál" on public.materials;
create policy "Autor upraví svůj materiál"
  on public.materials for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "Autor smaže svůj materiál" on public.materials;
create policy "Autor smaže svůj materiál"
  on public.materials for delete
  to authenticated
  using (owner_id = auth.uid());

grant select on public.materials to anon, authenticated;
grant insert, update, delete on public.materials to authenticated;

-- 7) Statistiky pro hlavní stránku ---------------------------------------
create or replace function public.library_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'materials', (select count(*) from public.materials),
    'subjects',  (select count(distinct subject) from public.materials),
    'authors',   (select count(distinct author_name) from public.materials)
  );
$$;

create or replace function public.subject_stats()
returns table (subject text, total bigint)
language sql
stable
security definer
set search_path = public
as $$
  select m.subject, count(*)::bigint as total
  from public.materials m
  group by m.subject
  order by total desc, m.subject asc;
$$;

grant execute on function public.library_stats() to anon, authenticated;
grant execute on function public.subject_stats() to anon, authenticated;

-- 8) Počítadlo otevření (může zvyšovat kdokoli, i nepřihlášený) ----------
create or replace function public.bump_download(mid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.materials
     set downloads = downloads + 1
   where id = mid;
end;
$$;

grant execute on function public.bump_download(uuid) to anon, authenticated;

-- 9) Úložiště souborů -----------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'materials',
  'materials',
  true,
  26214400,
  array[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.oasis.opendocument.text',
    'text/plain',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Soubory materiálů čte kdokoli" on storage.objects;
create policy "Soubory materiálů čte kdokoli"
  on storage.objects for select
  using (bucket_id = 'materials');

drop policy if exists "Přihlášený nahrává do svého adresáře" on storage.objects;
create policy "Přihlášený nahrává do svého adresáře"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'materials'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Autor smaže svůj soubor" on storage.objects;
create policy "Autor smaže svůj soubor"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'materials'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
