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
