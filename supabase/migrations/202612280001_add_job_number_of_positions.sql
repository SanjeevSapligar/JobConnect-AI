ALTER TABLE public.jobs
ADD COLUMN IF NOT EXISTS number_of_positions integer NOT NULL DEFAULT 1
CHECK (number_of_positions >= 1);
