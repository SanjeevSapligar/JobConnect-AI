-- Permit approved employer accounts to create and update their own vacancies.
-- Existing Row Level Security policies restrict writes to the employer's own jobs
-- and require an ACTIVE employer profile.
grant insert, update on public.jobs to authenticated;
