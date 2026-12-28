-- StudyHub – database rules that the browser cannot enforce.
--
-- Run once in Supabase → SQL Editor, AFTER security.sql, gdpr.sql, classes.sql,
-- notes-ocr.sql and search.sql. Safe to run again. Test on a branch database first:
-- restrictive policies apply on top of whatever policies already exist.
--
-- Run it together with publishing the site version that calls add_reply(). Older
-- versions write answers straight into qa.replies, which rule 7 refuses.

begin;

-- 1) One admin list for the app, the policies and the Edge Function.
create table if not exists public.admins (email text primary key);
insert into public.admins (email) values
  ('palickr1@spselit.cz'), ('siftaja1@spselit.cz')
on conflict do nothing;
-- An address nobody uses must not be an admin: whoever registers it first would take over.
delete from public.admins where email = 'admin@spselit.cz';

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

-- 6) Likes, schedule alerts and profiles belong to the signed-in student. Restrictive,
--    so an older, looser policy on the same table cannot open them again.
do $$
declare
  r record;
  own text;
begin
  for r in select * from (values ('note_likes','user_email'), ('schedule_alerts','author_email'), ('profiles','email')) as v(t, col) loop
    own := format('lower(%I) = lower(auth.jwt() ->> ''email'') or public.is_admin()', r.col);
    execute format('drop policy if exists "Own rows insert" on public.%I', r.t);
    execute format('create policy "Own rows insert" on public.%I as restrictive for insert to authenticated with check (%s)', r.t, own);
    execute format('drop policy if exists "Own rows update" on public.%I', r.t);
    execute format('create policy "Own rows update" on public.%I as restrictive for update to authenticated using (%s) with check (%s)', r.t, own, own);
    execute format('drop policy if exists "Own rows delete" on public.%I', r.t);
    execute format('create policy "Own rows delete" on public.%I as restrictive for delete to authenticated using (%s)', r.t, own);
  end loop;
end $$;

-- Nickname and tag are set by admins only. A student gets a time badge only at that time.
-- jsonb_populate_record keeps this independent of the column types.
create or replace function public.guard_profile()
returns trigger language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_old jsonb := '{}'::jsonb;
  v_now timestamp := now() at time zone 'Europe/Prague';
  v_had jsonb;
  v_badges jsonb;
begin
  if coalesce(auth.role(), 'service_role') = 'service_role' or public.is_admin() then return new; end if;
  if tg_op = 'UPDATE' then v_old := to_jsonb(old); end if;
  v_had := case when jsonb_typeof(v_old -> 'special_badges') = 'array' then v_old -> 'special_badges' else '[]'::jsonb end;
  select coalesce(jsonb_agg(distinct b), '[]'::jsonb) into v_badges
  from jsonb_array_elements_text(
    case when jsonb_typeof(to_jsonb(new) -> 'special_badges') = 'array' then to_jsonb(new) -> 'special_badges' else '[]'::jsonb end
  ) as t(b)
  where v_had ? b
     or (b = 'night_owl' and extract(hour from v_now) between 2 and 4)
     or (b = 'first_blood' and extract(isodow from v_now) = 1 and extract(hour from v_now) < 12);
  return jsonb_populate_record(new, jsonb_build_object(
    'custom_nickname', coalesce(v_old -> 'custom_nickname', '""'::jsonb),
    'custom_tag', coalesce(v_old -> 'custom_tag', '""'::jsonb),
    'special_badges', v_badges
  ));
end $$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before insert or update on public.profiles
  for each row execute function public.guard_profile();

-- 7) Answers go only through add_reply(), which signs them with the name from the profile.
--    The function appends in one statement, so two answers cannot overwrite each other.
--    qa.replies is jsonb in the live schema (search.sql reads it as JSON).
--    shortcut: a new question may still arrive with answers in it, because "Vrátit" puts
--    a deleted question back that way. Close it when undo gets its own function.
create or replace function public.guard_replies()
returns trigger language plpgsql set search_path = public, pg_temp
as $$
begin
  if current_user in ('authenticated', 'anon') and new.replies is distinct from old.replies and not public.is_admin() then
    raise exception 'Odpovědi jde přidávat jen přes add_reply().' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists guard_replies on public.qa;
create trigger guard_replies before update on public.qa
  for each row execute function public.guard_replies();

create or replace function public.add_reply(p_qa_id bigint, p_reply text)
returns void language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_email text := lower(auth.jwt() ->> 'email');
  v_text text := trim(coalesce(p_reply, ''));
  v_sign text;
begin
  if not public.is_school_user() then
    raise exception 'Odpovídat může jen přihlášený student.' using errcode = '42501';
  end if;
  select coalesce(nullif(p.custom_nickname, ''), nullif(p.display_name, '')) into v_sign
  from public.profiles p where lower(p.email) = v_email limit 1;
  v_sign := ' (' || coalesce(v_sign, split_part(v_email, '@', 1)) || ')';
  -- The page adds the name too, so it is not repeated. Any other name stays part of the text.
  if right(' ' || v_text, length(v_sign)) = v_sign then v_text := trim(left(' ' || v_text, -length(v_sign))); end if;
  if length(v_text) not between 1 and 400 then
    raise exception 'Odpověď musí mít 1 až 400 znaků.' using errcode = '22023';
  end if;
  update public.qa
     set replies = coalesce(replies, '[]'::jsonb) || to_jsonb(v_text || v_sign)
   where id = p_qa_id and deleted_at is null;
  if not found then
    raise exception 'Dotaz neexistuje.' using errcode = 'P0002';
  end if;
end $$;

revoke all on function public.add_reply(bigint, text) from public, anon;
grant execute on function public.add_reply(bigint, text) to authenticated;

-- 8) Private bucket for note photos. A photo is readable while a note the reader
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
