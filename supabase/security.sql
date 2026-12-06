-- StudyHub – zabezpečení admin panelu
--
-- Spusť v Supabase → SQL Editor → New query → Run. Je bezpečné ho pustit opakovaně.
--
-- 1) Realtime kanál "studyhub-live-*" je privátní: zprávu (prank) smí poslat jen
--    admin, takže soundboard nejde obejít z DevTools. Presence (kdo je online)
--    smí posílat každý přihlášený student.
-- 2) Profil (přezdívku, odznaky) smí měnit jen jeho vlastník nebo admin.

-- 1) Realtime: čtení pro všechny studenty, zápis do broadcastu jen pro admina
drop policy if exists "StudyHub prijem zprav" on realtime.messages;
create policy "StudyHub prijem zprav" on realtime.messages
  for select to authenticated
  using (
    realtime.topic() like 'studyhub-live-%'
    and realtime.messages.extension in ('broadcast', 'presence')
  );

drop policy if exists "StudyHub presence" on realtime.messages;
create policy "StudyHub presence" on realtime.messages
  for insert to authenticated
  with check (
    realtime.topic() like 'studyhub-live-%'
    and realtime.messages.extension = 'presence'
  );

drop policy if exists "StudyHub admin broadcast" on realtime.messages;
create policy "StudyHub admin broadcast" on realtime.messages
  for insert to authenticated
  with check (
    realtime.topic() like 'studyhub-live-%'
    and realtime.messages.extension = 'broadcast'
    and lower(auth.jwt() ->> 'email') in ('admin@spselit.cz', 'palickr1@spselit.cz')
  );

-- 2) Profily: měnit smí jen vlastník nebo admin
drop policy if exists "Profily uprava" on public.profiles;
drop policy if exists "Profily uprava vlastniho" on public.profiles;
create policy "Profily uprava vlastniho" on public.profiles
  for update to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email') or public.is_admin())
  with check (lower(email) = lower(auth.jwt() ->> 'email') or public.is_admin());

-- ============================================================================
-- 3) ÚZKÉ PROFILY PRO ZBYTEK TABULEK (druhá dávka)
-- ============================================================================

-- 3a) NOTES: řádek __CONFIG__ (sdílený GEMINI klíč) nevidí a nezapíše nikdo
--     kromě admina. Restriktivní politiky se AND-ují s existujícími, takže
--     běžné zápisy studentů fungují dál.
drop policy if exists "Konfigurace jen pro admina" on public.notes;
create policy "Konfigurace jen pro admina" on public.notes
  as restrictive for select to authenticated
  using (subject <> '__CONFIG__' or public.is_admin());

drop policy if exists "Konfiguraci zapisuje jen admin" on public.notes;
create policy "Konfiguraci zapisuje jen admin" on public.notes
  as restrictive for insert to authenticated
  with check (subject <> '__CONFIG__' or public.is_admin());

-- 3b) NOTE_LIKES: smazat jde jen vlastní lajk.
drop policy if exists "Lajky mazani" on public.note_likes;
create policy "Lajky mazani" on public.note_likes
  for delete to authenticated
  using (lower(user_email) = lower(auth.jwt() ->> 'email') or public.is_admin());

-- 3c) SUGGESTIONS: hlasování přes funkci, přímý UPDATE jen admin.
drop policy if exists "Navrhy hlasovani" on public.suggestions;
create policy "Navrhy hlasovani" on public.suggestions
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.toggle_suggestion_vote(p_suggestion_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_votes jsonb;
  v_next jsonb;
  v_has boolean;
begin
  if auth.role() <> 'authenticated' or v_email = '' then
    raise exception 'Hlasovat může jen přihlášený student.' using errcode = '42501';
  end if;

  select coalesce(s.votes, '[]'::jsonb) into v_votes
  from public.suggestions s where s.id = p_suggestion_id;

  if not found then
    raise exception 'Návrh neexistuje.' using errcode = 'P0002';
  end if;

  if jsonb_typeof(v_votes) <> 'array' then
    v_votes := '[]'::jsonb;
  end if;

  select coalesce(bool_or(lower(v) = v_email), false) into v_has
  from jsonb_array_elements_text(v_votes) as t(v);

  if v_has then
    select coalesce(jsonb_agg(v), '[]'::jsonb) into v_next
    from jsonb_array_elements_text(v_votes) as t(v)
    where lower(v) <> v_email;
  else
    v_next := v_votes || to_jsonb(v_email);
  end if;

  update public.suggestions set votes = v_next where id = p_suggestion_id;
  return v_next;
end;
$$;

revoke all on function public.toggle_suggestion_vote(bigint) from public;
revoke all on function public.toggle_suggestion_vote(bigint) from anon;
grant execute on function public.toggle_suggestion_vote(bigint) to authenticated;

-- 3d) SCHEDULE_ALERTS: vkládat a mazat jen svoje (nebo admin).
drop policy if exists "Alerty vkladani" on public.schedule_alerts;
create policy "Alerty vkladani" on public.schedule_alerts
  for insert to authenticated
  with check (lower(author_email) = lower(auth.jwt() ->> 'email') or public.is_admin());

drop policy if exists "Alerty mazani" on public.schedule_alerts;
create policy "Alerty mazani" on public.schedule_alerts
  for delete to authenticated
  using (lower(author_email) = lower(auth.jwt() ->> 'email') or public.is_admin());

-- 3e) PROFILES: vložit smí jen vlastní profil (nebo admin).
drop policy if exists "Profily vkladani" on public.profiles;
create policy "Profily vkladani" on public.profiles
  for insert to authenticated
  with check (lower(email) = lower(auth.jwt() ->> 'email') or public.is_admin());
