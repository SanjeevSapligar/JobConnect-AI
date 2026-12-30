-- JobConnect AI — Interview Room scheduling foundation
-- Target ONLY: JobConnect-Staging. Apply manually after reviewing.
-- Google Calendar/Meet integration will populate calendar_event_id and meeting_url in a later phase.

BEGIN;

CREATE TABLE IF NOT EXISTS public.scheduled_interviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  employer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scheduled_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 30
    CHECK (duration_minutes IN (15,30,45,60,90,120)),
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  meeting_provider text NOT NULL DEFAULT 'PENDING'
    CHECK (meeting_provider IN ('PENDING','GOOGLE_MEET','OTHER')),
  meeting_url text,
  calendar_event_id text,
  status text NOT NULL DEFAULT 'SCHEDULED'
    CHECK (status IN ('SCHEDULED','CANCELLED','COMPLETED')),
  candidate_response text NOT NULL DEFAULT 'PENDING'
    CHECK (candidate_response IN ('PENDING','ACCEPTED','REJECTED','RESCHEDULE_REQUESTED')),
  candidate_response_note text,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scheduled_interviews_future_duration CHECK (duration_minutes > 0)
);

CREATE INDEX IF NOT EXISTS scheduled_interviews_candidate_start_idx
  ON public.scheduled_interviews(candidate_id, starts_at);
CREATE INDEX IF NOT EXISTS scheduled_interviews_employer_start_idx
  ON public.scheduled_interviews(employer_id, starts_at);
CREATE INDEX IF NOT EXISTS scheduled_interviews_job_idx
  ON public.scheduled_interviews(job_id);

ALTER TABLE public.scheduled_interviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Candidates view own scheduled interviews" ON public.scheduled_interviews;
CREATE POLICY "Candidates view own scheduled interviews"
  ON public.scheduled_interviews FOR SELECT TO authenticated
  USING (candidate_id = auth.uid());

DROP POLICY IF EXISTS "Employer workspace views scoped scheduled interviews" ON public.scheduled_interviews;
CREATE POLICY "Employer workspace views scoped scheduled interviews"
  ON public.scheduled_interviews FOR SELECT TO authenticated
  USING (
    public.is_employer_workspace_member(employer_id, ARRAY['HR_MANAGER']::text[])
    OR public.is_assigned_employer_recruiter_for_job(job_id)
  );

DROP POLICY IF EXISTS "Employer workspace creates scoped scheduled interviews" ON public.scheduled_interviews;
CREATE POLICY "Employer workspace creates scoped scheduled interviews"
  ON public.scheduled_interviews FOR INSERT TO authenticated
  WITH CHECK (
    scheduled_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.id = application_id
        AND a.job_id = scheduled_interviews.job_id
        AND a.candidate_id = scheduled_interviews.candidate_id
        AND j.employer_id = scheduled_interviews.employer_id
        AND a.status IN ('SHORTLISTED','INTERVIEW_SCHEDULED')
    )
    AND (
      public.is_employer_workspace_member(employer_id, ARRAY['HR_MANAGER']::text[])
      OR public.is_assigned_employer_recruiter_for_job(job_id)
    )
  );

DROP POLICY IF EXISTS "Employer workspace updates scoped scheduled interviews" ON public.scheduled_interviews;
CREATE POLICY "Employer workspace updates scoped scheduled interviews"
  ON public.scheduled_interviews FOR UPDATE TO authenticated
  USING (
    public.is_employer_workspace_member(employer_id, ARRAY['HR_MANAGER']::text[])
    OR public.is_assigned_employer_recruiter_for_job(job_id)
  )
  WITH CHECK (
    public.is_employer_workspace_member(employer_id, ARRAY['HR_MANAGER']::text[])
    OR public.is_assigned_employer_recruiter_for_job(job_id)
  );

REVOKE ALL ON public.scheduled_interviews FROM anon, authenticated;
GRANT SELECT ON public.scheduled_interviews TO authenticated;
GRANT INSERT (
  application_id, employer_id, job_id, candidate_id, scheduled_by,
  starts_at, duration_minutes, timezone, meeting_provider, meeting_url,
  calendar_event_id, status, candidate_response
) ON public.scheduled_interviews TO authenticated;
GRANT UPDATE (
  starts_at, duration_minutes, timezone, meeting_provider, meeting_url,
  calendar_event_id, status, updated_at
) ON public.scheduled_interviews TO authenticated;
-- Candidate responses use a narrowly scoped SECURITY DEFINER function so candidates
-- cannot alter interview dates, meeting links, ownership or employer status.
CREATE OR REPLACE FUNCTION public.respond_to_scheduled_interview(
  p_interview_id uuid,
  p_response text,
  p_note text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF p_response NOT IN ('ACCEPTED','REJECTED','RESCHEDULE_REQUESTED') THEN
    RAISE EXCEPTION 'Invalid interview response';
  END IF;

  UPDATE public.scheduled_interviews
  SET candidate_response = p_response,
      candidate_response_note = NULLIF(btrim(p_note), ''),
      responded_at = now(),
      updated_at = now()
  WHERE id = p_interview_id
    AND candidate_id = auth.uid()
    AND status = 'SCHEDULED';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Scheduled interview not found or no longer available';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.respond_to_scheduled_interview(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.respond_to_scheduled_interview(uuid,text,text) TO authenticated;

COMMIT;

-- After applying, inspect policies:
-- SELECT policyname,cmd,qual,with_check
-- FROM pg_policies WHERE schemaname='public'
-- AND tablename='scheduled_interviews' ORDER BY policyname;
