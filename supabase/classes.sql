-- StudyHub – rozdělení dat podle tříd
--
-- Spusť tento skript v Supabase → SQL Editor → New query → Run.
-- Je bezpečné ho pustit opakovaně (IF NOT EXISTS).
--
-- Každý zápis, test, dotaz, změna rozvrhu i chat tak patří jedné třídě.
-- Stará data se automaticky přiřadí třídě T2A, takže se nic neztratí.

alter table notes            add column if not exists class_code text not null default 'T2A';
alter table exams            add column if not exists class_code text not null default 'T2A';
alter table qa               add column if not exists class_code text not null default 'T2A';
alter table schedule_alerts  add column if not exists class_code text not null default 'T2A';

-- Profil studenta – jeho domovská třída (T1A, T2A, T3A, S1E, S2E, S3E…)
alter table profiles         add column if not exists class_code text;

-- Rychlé filtrování podle třídy
create index if not exists notes_class_code_idx           on notes (class_code);
create index if not exists exams_class_code_idx           on exams (class_code);
create index if not exists qa_class_code_idx              on qa (class_code);
create index if not exists schedule_alerts_class_code_idx on schedule_alerts (class_code);

-- Kontrola: kolik záznamů má jakou třídu
-- select class_code, count(*) from notes group by class_code;
