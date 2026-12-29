-- JobConnect AI — Employer Team Data Access (Phase 2)
-- Depends on 202612290001_employer_team_foundation.sql.
-- Target ONLY: JobConnect-Staging. Review before execution.
--
-- Scope:
--   HR_MANAGER: employer-wide vacancy/application/applicant access.
--   RECRUITER: assigned vacancy/application/applicant access only.
--   EMPLOYER Admin: retains own employer access.
--   Candidate-owned and Super Admin policies remain intact.
--
-- Deliberately unchanged:
--   job_applications (legacy/unused workflow),
--   candidate_profiles (candidate self-service only),
--   candidate_employment_history (candidate self-service only),
--   candidate_interview_recordings (candidate self-service only),
--   employer_branding (Employer Admin only).
--
-- Note: "Authenticated users can view active jobs" is an existing general
-- candidate-facing/public-to-authenticated policy. This migration preserves it.
-- Recruiter assignment restrictions apply to employer workspace/private job access
-- and to applicant records; assigned-only UI filtering is still required.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Applications: replace only employer SELECT and UPDATE policies.
-- Candidate INSERT and candidate-own SELECT policies remain unchanged.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employers can view applications for own jobs"
  ON public.applications;
DROP POLICY IF EXISTS "Employers can update applications for own jobs"
  ON public.applications;

CREATE POLICY "Employer workspace can view scoped applications"
ON public.applications
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = applications.job_id
      AND (
        public.is_employer_workspace_member(
          j.employer_id, ARRAY['HR_MANAGER']::text[]
        )
        OR public.is_assigned_employer_recruiter_for_job(j.id)
      )
  )
);

CREATE POLICY "Employer workspace can update scoped applications"
ON public.applications
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = applications.job_id
      AND (
        public.is_employer_workspace_member(
          j.employer_id, ARRAY['HR_MANAGER']::text[]
        )
        OR public.is_assigned_employer_recruiter_for_job(j.id)
      )
  )
)
WITH CHECK (
  status = ANY (
    ARRAY[
      'APPLIED'::text,
      'SHORTLISTED'::text,
      'INTERVIEW_SCHEDULED'::text,
      'REJECTED'::text,
      'HIRED'::text
    ]
  )
  AND EXISTS (
    SELECT 1
    FROM public.jobs j
    WHERE j.id = applications.job_id
      AND (
        public.is_employer_workspace_member(
          j.employer_id, ARRAY['HR_MANAGER']::text[]
        )
        OR public.is_assigned_employer_recruiter_for_job(j.id)
      )
  )
);

-- ---------------------------------------------------------------------------
-- 2. Jobs: replace employer-owned SELECT/INSERT/UPDATE policies.
-- HR_MANAGER can manage employer vacancies. Recruiter can read assigned jobs.
-- Employer Admin retains full own-job read/create/update.
-- No DELETE policy is added.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employers can view their own jobs" ON public.jobs;
DROP POLICY IF EXISTS "Employers can create their own jobs" ON public.jobs;
DROP POLICY IF EXISTS "Employers can update their own jobs" ON public.jobs;

CREATE POLICY "Employer workspace can view scoped jobs"
ON public.jobs
FOR SELECT TO authenticated
USING (
  public.is_employer_workspace_member(
    jobs.employer_id, ARRAY['HR_MANAGER']::text[]
  )
  OR public.is_assigned_employer_recruiter_for_job(jobs.id)
);

CREATE POLICY "Employer workspace can create jobs"
ON public.jobs
FOR INSERT TO authenticated
WITH CHECK (
  public.is_employer_workspace_member(
    jobs.employer_id, ARRAY['HR_MANAGER']::text[]
  )
);

CREATE POLICY "Employer workspace can update jobs"
ON public.jobs
FOR UPDATE TO authenticated
USING (
  public.is_employer_workspace_member(
    jobs.employer_id, ARRAY['HR_MANAGER']::text[]
  )
)
WITH CHECK (
  public.is_employer_workspace_member(
    jobs.employer_id, ARRAY['HR_MANAGER']::text[]
  )
);

-- ---------------------------------------------------------------------------
-- 3. Applicant profile rows: extend only the existing employer applicant policy.
-- The candidate's own profile and Super Admin policies are untouched.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employers can view profiles of applicants to own jobs"
  ON public.profiles;

CREATE POLICY "Employer workspace can view applicant profiles"
ON public.profiles
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
    WHERE a.candidate_id = profiles.id
      AND (
        public.is_employer_workspace_member(
          j.employer_id, ARRAY['HR_MANAGER']::text[]
        )
        OR public.is_assigned_employer_recruiter_for_job(j.id)
      )
  )
);

-- ---------------------------------------------------------------------------
-- 4. Candidate record / CTC: replace the employer applicant CTC policy.
-- Other candidate-own and Super Admin policies are preserved.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employers view CTC of own job applicants"
  ON public.candidates;

CREATE POLICY "Employer workspace can view CTC of scoped applicants"
ON public.candidates
FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
    WHERE a.candidate_id = candidates.user_id
      AND (
        public.is_employer_workspace_member(
          j.employer_id, ARRAY['HR_MANAGER']::text[]
        )
        OR public.is_assigned_employer_recruiter_for_job(j.id)
      )
  )
);

-- ---------------------------------------------------------------------------
-- 5. Languages: replace employer applicant-language policy.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employers view languages of own applicants"
  ON public.candidate_languages;

CREATE POLICY "Employer workspace can view languages of scoped applicants"
ON public.candidate_languages
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
    WHERE a.candidate_id = candidate_languages.candidate_id
      AND (
        public.is_employer_workspace_member(
          j.employer_id, ARRAY['HR_MANAGER']::text[]
        )
        OR public.is_assigned_employer_recruiter_for_job(j.id)
      )
  )
);

-- ---------------------------------------------------------------------------
-- 6. Interview sessions and assessment reports: scoped applicant access only.
-- Candidate own-session and Super Admin report policies remain intact.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employers view interview sessions of own applicants"
  ON public.interview_sessions;

CREATE POLICY "Employer workspace can view scoped interview sessions"
ON public.interview_sessions
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
    WHERE a.candidate_id = interview_sessions.candidate_id
      AND (
        public.is_employer_workspace_member(
          j.employer_id, ARRAY['HR_MANAGER']::text[]
        )
        OR public.is_assigned_employer_recruiter_for_job(j.id)
      )
  )
);

DROP POLICY IF EXISTS "Employers view reports for own applicants"
  ON public.interview_assessment_reports;

CREATE POLICY "Employer workspace can view scoped assessment reports"
ON public.interview_assessment_reports
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.applications a
    JOIN public.jobs j ON j.id = a.job_id
    WHERE a.candidate_id = interview_assessment_reports.candidate_id
      AND (
        public.is_employer_workspace_member(
          j.employer_id, ARRAY['HR_MANAGER']::text[]
        )
        OR public.is_assigned_employer_recruiter_for_job(j.id)
      )
  )
);


-- ---------------------------------------------------------------------------
-- 7. Column-level write limits.
-- RLS controls rows, not which columns can be changed. Prevent employer users
-- from changing application ownership/job linkage or transferring job ownership.
-- Employers/team members may update application status only.
-- HR_MANAGER/Employer Admin may edit vacancy fields but not id/employer_id/timestamps.
-- ---------------------------------------------------------------------------
REVOKE UPDATE ON public.applications FROM anon, authenticated;
GRANT UPDATE (status) ON public.applications TO authenticated;

REVOKE UPDATE ON public.jobs FROM anon, authenticated;
GRANT UPDATE (
  title,
  expertise,
  location,
  employment_type,
  min_experience_years,
  max_experience_years,
  salary_min,
  salary_max,
  description,
  required_skills,
  status,
  number_of_positions,
  process_category,
  required_languages,
  preferred_readiness
) ON public.jobs TO authenticated;

-- ---------------------------------------------------------------------------
-- 8. Employer Admin can view profile rows for their own team members.
-- This is separate from applicant-profile visibility and does not expose
-- unrelated profiles. Team members can still view their own profile.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Employer admins can view own team profiles"
  ON public.profiles;

CREATE POLICY "Employer admins can view own team profiles"
ON public.profiles
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.employer_team_memberships m
    WHERE m.user_id = profiles.id
      AND public.is_active_employer_admin(m.employer_id)
  )
);

COMMIT;

-- ---------------------------------------------------------------------------
-- POST-MIGRATION REVIEW QUERIES (read-only)
-- ---------------------------------------------------------------------------
-- 1) Inspect employer-facing policies:
-- SELECT tablename, policyname, cmd, qual, with_check
-- FROM pg_policies
-- WHERE schemaname='public'
--   AND tablename IN (
--     'applications','jobs','profiles','candidates','candidate_languages',
--     'interview_sessions','interview_assessment_reports'
--   )
-- ORDER BY tablename,policyname;
--
-- 2) Confirm no employer/team policy was added to sensitive excluded tables:
-- SELECT tablename,policyname,cmd
-- FROM pg_policies
-- WHERE schemaname='public'
--   AND tablename IN (
--     'candidate_profiles','candidate_employment_history',
--     'candidate_interview_recordings','employer_branding','job_applications'
--   )
-- ORDER BY tablename,policyname;
--
-- 3) Manual test matrix is in docs/EMPLOYER_TEAM_PHASE2_SECURITY_TESTS.md.
