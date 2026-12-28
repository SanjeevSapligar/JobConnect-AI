-- Candidate profile fields used for transparent job matching and resume extraction.
alter table public.candidates
  add column if not exists resume_text text,
  add column if not exists parsed_skills jsonb not null default '[]'::jsonb,
  add column if not exists resume_parsed_at timestamptz;
