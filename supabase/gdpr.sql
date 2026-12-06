-- StudyHub – GDPR: smazání účtu se 30denní lhůtou.
--
-- Student požádá o smazání účtu. Jeho obsah se hned skryje, účet samotný
-- (a všechny jeho řádky) se nevratně smaže až po 30 dnech – do té doby jde
-- žádost zrušit a obsah vrátit. Účet správce smazat nejde, StudyHub musí mít
-- pořád alespoň jednoho správce.
--
-- Spusť v Supabase → SQL Editor → New query → Run. Je bezpečné ho pustit opakovaně.

create table if not exists public.account_deletions (
  email text primary key,
  requested_at timestamptz not null default now(),
  due_at timestamptz not null default (now() + interval '30 days'),
  requested_by text not null default '',
  status text not null default 'pending' check (status in ('pending', 'cancelled', 'completed')),
  completed_at timestamptz
);

comment on table public.account_deletions is
  'Žádosti o smazání účtu. Po due_at je účet nevratně smazán funkcí purge_due_account_deletions().';

alter table public.account_deletions enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'account_deletions' and policyname = 'Zadosti o smazani vidi admin'
  ) then
    create policy "Zadosti o smazani vidi admin" on public.account_deletions
      for select to authenticated
      using (public.is_admin());
  end if;
end $$;

create index if not exists account_deletions_due_idx
  on public.account_deletions (due_at)
  where status = 'pending';

-- Nevratné smazání propadlých žádostí. Volá ho denně cron a může ho spustit i admin.
create or replace function public.purge_due_account_deletions()
returns table (deleted_email text)
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  request_row record;
begin
  if auth.role() = 'authenticated' and not public.is_admin() then
    raise exception 'Účty může mazat jen správce.' using errcode = '42501';
  end if;

  for request_row in
    select email from public.account_deletions
    where status = 'pending' and due_at <= now()
  loop
    -- Hlasy v návrzích: e-mail zmizí z pole votes, návrh samotný zůstává.
    update public.suggestions s
       set votes = coalesce((
         select jsonb_agg(v)
         from jsonb_array_elements_text(case when jsonb_typeof(coalesce(s.votes, '[]'::jsonb)) = 'array' then coalesce(s.votes, '[]'::jsonb) else '[]'::jsonb end) as t(v)
         where lower(v) <> lower(request_row.email)
       ), '[]'::jsonb)
     where coalesce(s.votes, '[]'::jsonb)::text ilike '%' || request_row.email || '%';

    delete from public.notes            where lower(author_email) = lower(request_row.email);
    delete from public.exams            where lower(author_email) = lower(request_row.email);
    delete from public.qa               where lower(author_email) = lower(request_row.email);
    delete from public.note_likes       where lower(user_email)   = lower(request_row.email);
    delete from public.schedule_alerts  where lower(author_email) = lower(request_row.email);
    delete from public.suggestions      where lower(author_email) = lower(request_row.email);
    delete from public.reports          where lower(reporter_email) = lower(request_row.email);
    delete from public.profiles         where lower(email)        = lower(request_row.email);
    delete from public.account_deletions where email = request_row.email;
    delete from auth.users              where lower(email)        = lower(request_row.email);

    deleted_email := request_row.email;
    return next;
  end loop;
end;
$$;

revoke all on function public.purge_due_account_deletions() from public;
revoke all on function public.purge_due_account_deletions() from anon;
grant execute on function public.purge_due_account_deletions() to authenticated, service_role;

-- Denní úklid ve 3:30. Když pg_cron v projektu není, migrace pokračuje dál
-- a žádosti smaže Edge Function při nejbližší kontrole.
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron nejde zapnout: %', sqlerrm;
  end;

  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if not exists (select 1 from cron.job where jobname = 'studyhub-purge-accounts') then
      perform cron.schedule(
        'studyhub-purge-accounts',
        '30 3 * * *',
        'select public.purge_due_account_deletions();'
      );
    end if;
  end if;
end $$;
