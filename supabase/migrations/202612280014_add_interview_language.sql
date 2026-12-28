ALTER TABLE public.interview_sessions
ADD COLUMN IF NOT EXISTS interview_language text NOT NULL DEFAULT 'english'
CHECK (interview_language IN ('english', 'hindi', 'hinglish'));
