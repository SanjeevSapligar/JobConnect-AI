create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  expertise text not null,
  location text not null,
  employment_type text,
  min_experience_years numeric(4,1) not null default 0,
  max_experience_years numeric(4,1),
  salary_min numeric(12,2),
  salary_max numeric(12,2),
  description text not null,
  required_skills jsonb not null default '[]'::jsonb,
  status text not null default 'DRAFT' check (status in ('DRAFT', 'ACTIVE', 'CLOSED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists jobs_matching_idx
  on public.jobs (status, expertise, location);

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  candidate_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'APPLIED'
    check (status in ('APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'INTERVIEW', 'HIRED', 'WITHDRAWN')),
  applied_at timestamptz not null default now(),
  unique (job_id, candidate_id)
);

create index if not exists job_applications_candidate_idx
  on public.job_applications (candidate_id, applied_at desc);

alter table public.jobs enable row level security;
alter table public.job_applications enable row level security;

drop policy if exists "Authenticated users can view active jobs" on public.jobs;
create policy "Authenticated users can view active jobs"
  on public.jobs for select to authenticated
  using (status = 'ACTIVE');

drop policy if exists "Employers can view their own jobs" on public.jobs;
create policy "Employers can view their own jobs"
  on public.jobs for select to authenticated
  using (employer_id = auth.uid());

drop policy if exists "Employers can create their own jobs" on public.jobs;
create policy "Employers can create their own jobs"
  on public.jobs for insert to authenticated
  with check (
    employer_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'EMPLOYER'
        and p.status = 'ACTIVE'
    )
  );

drop policy if exists "Employers can update their own jobs" on public.jobs;
create policy "Employers can update their own jobs"
  on public.jobs for update to authenticated
  using (
    employer_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'EMPLOYER'
        and p.status = 'ACTIVE'
    )
  )
  with check (
    employer_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'EMPLOYER'
        and p.status = 'ACTIVE'
    )
  );

drop policy if exists "Candidates can view their applications" on public.job_applications;
create policy "Candidates can view their applications"
  on public.job_applications for select to authenticated
  using (candidate_id = auth.uid());

drop policy if exists "Candidates can apply to active jobs" on public.job_applications;
create policy "Candidates can apply to active jobs"
  on public.job_applications for insert to authenticated
  with check (
    candidate_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'CANDIDATE'
    )
    and exists (
      select 1 from public.jobs j
      where j.id = job_id
        and j.status = 'ACTIVE'
    )
  );

drop policy if exists "Employers can view applications to their jobs" on public.job_applications;
create policy "Employers can view applications to their jobs"
  on public.job_applications for select to authenticated
  using (
    exists (
      select 1 from public.jobs j
      where j.id = job_id
        and j.employer_id = auth.uid()
    )
  );
