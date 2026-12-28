-- Fix recursive RLS dependency: applications INSERT must not query profiles,
-- because the applicant-profile visibility policy itself references applications.
drop policy if exists "Candidates can apply to active jobs" on public.applications;

create policy "Candidates can apply to active jobs"
  on public.applications
  for insert
  to authenticated
  with check (
    candidate_id = auth.uid()
    and exists (
      select 1
      from public.jobs j
      where j.id = job_id
        and j.status = 'ACTIVE'
    )
  );
