-- StudyHub – database rules that the browser cannot enforce.
--
-- Run once in Supabase → SQL Editor, AFTER security.sql, gdpr.sql, classes.sql,
-- notes-ocr.sql and search.sql. Safe to run again. Test on a branch database first:
-- restrictive policies apply on top of whatever policies already exist.

begin;

-- 1) One admin list for the app, the policies and the Edge Function.
create table if not exists public.admins (email text primary key);
insert into public.admins (email) values
  ('palickr1@spselit.cz'), ('siftaja1@spselit.cz'), ('admin@spselit.cz')
on conflict do nothing;

alter table public.admins enable row level security;
drop policy if exists "Admins read" on public.admins;
create policy "Admins read" on public.admins for select to authenticated using (true);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (select 1 from public.admins where email = lower(auth.jwt() ->> 'email'));
$$;

drop policy if exists "StudyHub admin broadcast" on realtime.messages;
create policy "StudyHub admin broadcast" on realtime.messages
  for insert to authenticated
  with check (
    realtime.topic() like 'studyhub-live-%'
    and realtime.messages.extension = 'broadcast'
    and public.is_admin()
  );

-- 2) Only school accounts may touch data, whatever the sign-up form allowed.
create or replace function public.is_school_user()
returns boolean language sql stable as $$
  select coalesce(lower(auth.jwt() ->> 'email') like '%@spselit.cz', false);
$$;

do $$
declare t text;
begin
  foreach t in array array['notes','exams','qa','profiles','note_likes','suggestions','schedule_alerts','reports'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "School accounts only" on public.%I', t);
    execute format('create policy "School accounts only" on public.%I as restrictive for all to authenticated using (public.is_school_user()) with check (public.is_school_user())', t);
  end loop;

  -- 3) Hidden / soft-deleted rows are readable by admins only.
  foreach t in array array['notes','exams','qa'] loop
    execute format('drop policy if exists "Hidden rows admin only" on public.%I', t);
    execute format('create policy "Hidden rows admin only" on public.%I as restrictive for select to authenticated using (deleted_at is null or public.is_admin())', t);
  end loop;

  -- 4) Nobody writes under somebody else''s name.
  foreach t in array array['notes','exams','qa','suggestions'] loop
    execute format('drop policy if exists "Own author only" on public.%I', t);
    execute format('create policy "Own author only" on public.%I as restrictive for insert to authenticated with check (lower(author_email) = lower(auth.jwt() ->> ''email'') or public.is_admin())', t);
  end loop;

  -- 5) Only the author or an admin edits or deletes.
  foreach t in array array['notes','exams','qa'] loop
    execute format('drop policy if exists "Author edits" on public.%I', t);
    execute format('create policy "Author edits" on public.%I as restrictive for update to authenticated using (lower(author_email) = lower(auth.jwt() ->> ''email'') or public.is_admin())', t);
    execute format('drop policy if exists "Author deletes" on public.%I', t);
    execute format('create policy "Author deletes" on public.%I as restrictive for delete to authenticated using (lower(author_email) = lower(auth.jwt() ->> ''email'') or public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "Own reporter only" on public.reports;
create policy "Own reporter only" on public.reports as restrictive for insert to authenticated
  with check (lower(reporter_email) = lower(auth.jwt() ->> 'email') and target_kind in ('note','exam','qa'));

-- 6) Replies are appended in one statement, so two answers cannot overwrite each other.
--    qa.replies is jsonb in the live schema (search.sql reads it as JSON).
create or replace function public.add_reply(p_qa_id bigint, p_reply text)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  if not public.is_school_user() then
    raise exception 'Odpovídat může jen přihlášený student.' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_reply, ''))) not between 1 and 400 then
    raise exception 'Odpověď musí mít 1 až 400 znaků.' using errcode = '22023';
  end if;
  update public.qa
     set replies = coalesce(replies, '[]'::jsonb) || to_jsonb(p_reply)
   where id = p_qa_id and deleted_at is null;
  if not found then
    raise exception 'Dotaz neexistuje.' using errcode = 'P0002';
  end if;
end $$;

revoke all on function public.add_reply(bigint, text) from public, anon;
grant execute on function public.add_reply(bigint, text) to authenticated;

-- 7) Private bucket for note photos. A photo is readable while a note the reader
--    may see still points at it (the subquery obeys RLS on notes).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('note-photos', 'note-photos', false, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = false;

drop policy if exists "Note photos upload" on storage.objects;
create policy "Note photos upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'note-photos' and public.is_school_user() and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Note photos read" on storage.objects;
create policy "Note photos read" on storage.objects for select to authenticated
  using (
    bucket_id = 'note-photos' and public.is_school_user() and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
      or exists (select 1 from public.notes n where position(storage.objects.name in n.image_data) > 0)
    )
  );

drop policy if exists "Note photos delete" on storage.objects;
create policy "Note photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'note-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

commit;
