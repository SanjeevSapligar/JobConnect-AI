-- Employer HR access to applicant dossiers: candidate details, resumes, declared languages and interview recordings.
-- Access is limited to applicants for vacancies owned by the signed-in employer.

DROP POLICY IF EXISTS "Employers view resumes of own applicants" ON storage.objects;
CREATE POLICY "Employers view resumes of own applicants"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'candidate-resumes'
    AND EXISTS (
      SELECT 1
      FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.candidate_id::text = (storage.foldername(name))[1]
        AND j.employer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Employers view interview sessions of own applicants" ON public.interview_sessions;
CREATE POLICY "Employers view interview sessions of own applicants"
  ON public.interview_sessions FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.candidate_id = interview_sessions.candidate_id
        AND j.employer_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Employers view interview recordings of own applicants" ON storage.objects;
CREATE POLICY "Employers view interview recordings of own applicants"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'interview-recordings'
    AND EXISTS (
      SELECT 1
      FROM public.interview_sessions s
      JOIN public.applications a ON a.candidate_id = s.candidate_id
      JOIN public.jobs j ON j.id = a.job_id
      WHERE s.candidate_id::text = (storage.foldername(name))[1]
        AND j.employer_id = auth.uid()
        AND s.recording_paths @> jsonb_build_array(jsonb_build_object('path', name))
    )
  );

DROP POLICY IF EXISTS "Employers view languages of own applicants" ON public.candidate_languages;
CREATE POLICY "Employers view languages of own applicants"
  ON public.candidate_languages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.candidate_id = candidate_languages.candidate_id
        AND j.employer_id = auth.uid()
    )
  );

GRANT SELECT ON public.interview_sessions TO authenticated;
GRANT SELECT ON public.candidate_languages TO authenticated;
NOTIFY pgrst, 'reload schema';
