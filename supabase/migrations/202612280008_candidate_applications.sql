-- Candidate applications and employer-side application review.
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'APPLIED'
    check (status in ('APPLIED','SHORTLISTED','INTERVIEW_SCHEDULED','REJECTED','HIRED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, candidate_id)
);

alter table public.applications enable row level security;

drop policy if exists "Candidates can view own applications" on public.applications;
create policy "Candidates can view own applications"
  on public.applications for select to authenticated
  using (candidate_id = auth.uid());

drop policy if exists "Candidates can apply to active jobs" on public.applications;
create policy "Candidates can apply to active jobs"
  on public.applications for insert to authenticated
  with check (
    candidate_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'CANDIDATE' and p.status = 'ACTIVE'
    )
    and exists (
      select 1 from public.jobs j
      join public.profiles e on e.id = j.employer_id
      where j.id = job_id and j.status = 'ACTIVE'
        and e.role = 'EMPLOYER' and e.status = 'ACTIVE'
    )
  );

drop policy if exists "Employers can view applications for own jobs" on public.applications;
create policy "Employers can view applications for own jobs"
  on public.applications for select to authenticated
  using (
    exists (
      select 1 from public.jobs j
      where j.id = applications.job_id and j.employer_id = auth.uid()
    )
  );

drop policy if exists "Employers can update applications for own jobs" on public.applications;
create policy "Employers can update applications for own jobs"
  on public.applications for update to authenticated
  using (
    exists (
      select 1 from public.jobs j
      where j.id = applications.job_id and j.employer_id = auth.uid()
    )
  )
  with check (
    status in ('APPLIED','SHORTLISTED','INTERVIEW_SCHEDULED','REJECTED','HIRED')
    and exists (
      select 1 from public.jobs j
      where j.id = applications.job_id and j.employer_id = auth.uid()
    )
  );

drop policy if exists "Employers can view profiles of applicants to own jobs" on public.profiles;
create policy "Employers can view profiles of applicants to own jobs"
  on public.profiles for select to authenticated
  using (
    exists (
      select 1
      from public.applications a
      join public.jobs j on j.id = a.job_id
      where a.candidate_id = profiles.id and j.employer_id = auth.uid()
    )
  );

create index if not exists applications_job_id_idx on public.applications(job_id);
create index if not exists applications_candidate_id_idx on public.applications(candidate_id);
