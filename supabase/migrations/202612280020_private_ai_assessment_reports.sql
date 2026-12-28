-- JobConnect AI: private language and communication assessment report store.
-- This migration only creates the secure data model. It does not generate AI scores.

ALTER TABLE public.interview_sessions
  ADD COLUMN IF NOT EXISTS interview_language text,
  ADD COLUMN IF NOT EXISTS language_assessment jsonb NOT NULL DEFAULT '{"assessment_status":"PENDING"}'::jsonb;

CREATE TABLE IF NOT EXISTS public.interview_assessment_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  interview_session_id uuid NOT NULL UNIQUE
    REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
  candidate_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assessment_status text NOT NULL DEFAULT 'PENDING'
    CHECK (assessment_status IN ('PENDING','IN_REVIEW','COMPLETED','INSUFFICIENT_EVIDENCE','FAILED')),
  assessed_languages jsonb NOT NULL DEFAULT '[]'::jsonb,
  overall_assessment jsonb NOT NULL DEFAULT '{}'::jsonb,
  language_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  evidence_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  model_name text,
  model_version text,
  assessed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS interview_assessment_reports_candidate_idx
  ON public.interview_assessment_reports(candidate_id, created_at DESC);

ALTER TABLE public.interview_assessment_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Employers view reports for own applicants" ON public.interview_assessment_reports;
CREATE POLICY "Employers view reports for own applicants"
  ON public.interview_assessment_reports FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.candidate_id = interview_assessment_reports.candidate_id
        AND j.employer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Active super admins view interview assessment reports" ON public.interview_assessment_reports;
CREATE POLICY "Active super admins view interview assessment reports"
  ON public.interview_assessment_reports FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'SUPER_ADMIN'
        AND p.status = 'ACTIVE'
    )
  );

-- No candidate policy and no client-side write policy: candidates cannot read reports,
-- and reports must be written by a trusted assessment service after real evaluation.
REVOKE ALL ON public.interview_assessment_reports FROM anon, authenticated;
GRANT SELECT ON public.interview_assessment_reports TO authenticated;

GRANT SELECT, INSERT ON public.interview_sessions TO authenticated;
NOTIFY pgrst, 'reload schema';
