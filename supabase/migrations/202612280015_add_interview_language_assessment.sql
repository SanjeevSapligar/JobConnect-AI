ALTER TABLE public.interview_sessions
ADD COLUMN IF NOT EXISTS language_assessment jsonb NOT NULL DEFAULT '{}'::jsonb;
