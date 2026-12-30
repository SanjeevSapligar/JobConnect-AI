-- JobConnect AI — Candidate Journey & Interview Outcome Tracking
-- Target ONLY: JobConnect-Staging. Review and apply manually in staging.
-- Adds an immutable application status timeline and supports multiple recruiter
-- interview rounds per application with attendance, feedback and outcome fields.

BEGIN;

-- 1. Application decision metadata.
ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS status_reason text,
  ADD COLUMN IF NOT EXISTS status_notes text,
  ADD COLUMN IF NOT EXISTS status_updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS status_updated_at timestamptz NOT NULL DEFAULT now();

-- 2. Append-only application status history.
CREATE TABLE IF NOT EXISTS public.application_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  old_status text,
  new_status text NOT NULL,
  reason text,
  notes text,
  changed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS application_status_history_application_idx
  ON public.application_status_history(application_id, changed_at DESC);

ALTER TABLE public.application_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Candidates view own application status history"
  ON public.application_status_history;
CREATE POLICY "Candidates view own application status history"
  ON public.application_status_history
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      WHERE a.id = application_status_history.application_id
        AND a.candidate_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Employer workspace views scoped application status history"
  ON public.application_status_history;
CREATE POLICY "Employer workspace views scoped application status history"
  ON public.application_status_history
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.id = application_status_history.application_id
        AND (
          public.is_employer_workspace_member(j.employer_id, ARRAY['HR_MANAGER']::text[])
          OR public.is_assigned_employer_recruiter_for_job(j.id)
        )
    )
  );

REVOKE ALL ON public.application_status_history FROM anon, authenticated;
GRANT SELECT ON public.application_status_history TO authenticated;

-- 3. Record every application status transition automatically.
CREATE OR REPLACE FUNCTION public.record_application_status_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.application_status_history(
      application_id, old_status, new_status, reason, notes, changed_by, changed_at
    ) VALUES (
      NEW.id, NULL, NEW.status, NULL, NULL, auth.uid(), now()
    );
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status IN ('REJECTED') AND NULLIF(btrim(NEW.status_reason), '') IS NULL THEN
      RAISE EXCEPTION 'A reason is required when rejecting an application';
    END IF;

    INSERT INTO public.application_status_history(
      application_id, old_status, new_status, reason, notes, changed_by, changed_at
    ) VALUES (
      NEW.id, OLD.status, NEW.status,
      NULLIF(btrim(NEW.status_reason), ''),
      NULLIF(btrim(NEW.status_notes), ''),
      auth.uid(), now()
    );

    NEW.status_updated_by := auth.uid();
    NEW.status_updated_at := now();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS applications_status_history_trigger ON public.applications;
CREATE TRIGGER applications_status_history_trigger
BEFORE INSERT OR UPDATE OF status ON public.applications
FOR EACH ROW EXECUTE FUNCTION public.record_application_status_history();

-- 4. Support multiple interview rounds per application.
-- Previous schema allowed only one scheduled interview per application.
ALTER TABLE public.scheduled_interviews
  DROP CONSTRAINT IF EXISTS scheduled_interviews_application_id_key;

ALTER TABLE public.scheduled_interviews
  ADD COLUMN IF NOT EXISTS round_number integer NOT NULL DEFAULT 1
    CHECK (round_number > 0),
  ADD COLUMN IF NOT EXISTS interview_type text NOT NULL DEFAULT 'RECRUITER'
    CHECK (interview_type IN ('RECRUITER','HIRING_MANAGER','CLIENT','OTHER')),
  ADD COLUMN IF NOT EXISTS attendance_status text NOT NULL DEFAULT 'NOT_RECORDED'
    CHECK (attendance_status IN ('NOT_RECORDED','ATTENDED','CANDIDATE_NO_SHOW','INTERVIEWER_NO_SHOW','CANCELLED')),
  ADD COLUMN IF NOT EXISTS outcome text NOT NULL DEFAULT 'PENDING'
    CHECK (outcome IN ('PENDING','PASSED','REJECTED','ON_HOLD','NEXT_ROUND','SELECTED')),
  ADD COLUMN IF NOT EXISTS feedback text,
  ADD COLUMN IF NOT EXISTS outcome_reason text,
  ADD COLUMN IF NOT EXISTS feedback_submitted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS feedback_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS feedback_due_at timestamptz;

CREATE INDEX IF NOT EXISTS scheduled_interviews_application_round_idx
  ON public.scheduled_interviews(application_id, round_number);

-- 5. Employer workspace can read interview outcome fields using the existing
-- scoped scheduled_interviews SELECT policy. Candidate SELECT policy is retained.
-- Only employer workspace members can update interview outcome columns.
REVOKE UPDATE ON public.scheduled_interviews FROM anon, authenticated;
GRANT UPDATE (
  starts_at, duration_minutes, timezone, meeting_provider, meeting_url,
  calendar_event_id, status, updated_at, attendance_status, outcome,
  feedback, outcome_reason, feedback_submitted_by, feedback_submitted_at,
  feedback_due_at, round_number, interview_type
) ON public.scheduled_interviews TO authenticated;

-- Candidate responses remain handled only by respond_to_scheduled_interview().
-- Existing RLS update policy continues to scope employer updates to authorised
-- HR Managers / assigned recruiters.

COMMIT;

-- Review:
-- SELECT column_name, data_type FROM information_schema.columns
-- WHERE table_schema='public' AND table_name IN ('applications','scheduled_interviews')
-- ORDER BY table_name, ordinal_position;
-- SELECT policyname,cmd FROM pg_policies
-- WHERE schemaname='public' AND tablename='application_status_history';
