-- Allow authenticated candidates and employers to use the job marketplace tables.
-- Row Level Security policies continue to control which records each role can access.
grant select on public.jobs to authenticated;
grant select, insert on public.job_applications to authenticated;
