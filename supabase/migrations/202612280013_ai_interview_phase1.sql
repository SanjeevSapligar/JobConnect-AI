-- JobConnect AI Interview Phase 1: private candidate video recordings and interview metadata.
CREATE TABLE IF NOT EXISTS public.interview_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  candidate_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  preferred_role text,
  expertise text,
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds BETWEEN 0 AND 900),
  recording_paths jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','CANCELLED')),
  evaluation_status text NOT NULL DEFAULT 'PENDING' CHECK (evaluation_status IN ('PENDING','IN_REVIEW','COMPLETED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS interview_sessions_candidate_created_idx
  ON public.interview_sessions(candidate_id, created_at DESC);

ALTER TABLE public.interview_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Candidates view own interview sessions" ON public.interview_sessions;
CREATE POLICY "Candidates view own interview sessions"
  ON public.interview_sessions FOR SELECT TO authenticated
  USING (candidate_id = auth.uid());

DROP POLICY IF EXISTS "Candidates submit own interview sessions" ON public.interview_sessions;
CREATE POLICY "Candidates submit own interview sessions"
  ON public.interview_sessions FOR INSERT TO authenticated
  WITH CHECK (candidate_id = auth.uid());

GRANT SELECT, INSERT ON public.interview_sessions TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('interview-recordings', 'interview-recordings', false, 52428800,
        ARRAY['video/webm','video/mp4','application/octet-stream'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['video/webm','video/mp4','application/octet-stream'];

DROP POLICY IF EXISTS "Candidates upload own interview recordings" ON storage.objects;
CREATE POLICY "Candidates upload own interview recordings"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'interview-recordings'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Candidates read own interview recordings" ON storage.objects;
CREATE POLICY "Candidates read own interview recordings"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'interview-recordings'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

NOTIFY pgrst, 'reload schema';
