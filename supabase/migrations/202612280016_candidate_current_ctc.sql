-- Candidate current / last drawn annual CTC (INR), optional for freshers.
ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS current_ctc numeric(14,2);

ALTER TABLE public.candidates
  DROP CONSTRAINT IF EXISTS candidates_current_ctc_nonnegative;
ALTER TABLE public.candidates
  ADD CONSTRAINT candidates_current_ctc_nonnegative
  CHECK (current_ctc IS NULL OR current_ctc >= 0);

-- Employers may view the current/last drawn CTC only for candidates
-- who have applied to one of that employer's own vacancies.
DROP POLICY IF EXISTS "Employers view CTC of own job applicants" ON public.candidates;
CREATE POLICY "Employers view CTC of own job applicants"
  ON public.candidates
  FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.candidate_id = candidates.user_id
        AND j.employer_id = auth.uid()
    )
  );

GRANT SELECT, UPDATE ON public.candidates TO authenticated;
NOTIFY pgrst, 'reload schema';
