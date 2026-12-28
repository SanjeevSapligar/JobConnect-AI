-- Employer-defined multilingual and process hiring requirements for each vacancy.
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS process_category text,
  ADD COLUMN IF NOT EXISTS required_languages jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS preferred_readiness text;

ALTER TABLE public.jobs
  DROP CONSTRAINT IF EXISTS jobs_process_category_check;
ALTER TABLE public.jobs
  ADD CONSTRAINT jobs_process_category_check
  CHECK (process_category IS NULL OR process_category IN (
    'INTERNATIONAL','DOMESTIC_PREMIUM','DOMESTIC_SEMI_PREMIUM',
    'DOMESTIC_HINDI_FOCUSED','DOMESTIC_REGIONAL_LANGUAGE'
  ));

ALTER TABLE public.jobs
  DROP CONSTRAINT IF EXISTS jobs_preferred_readiness_check;
ALTER TABLE public.jobs
  ADD CONSTRAINT jobs_preferred_readiness_check
  CHECK (preferred_readiness IS NULL OR preferred_readiness IN (
    'PREMIUM','AVERAGE','HINDI_FOCUSED','REGIONAL_LANGUAGE','TRAINING_CAN_BE_PROVIDED'
  ));

GRANT SELECT, INSERT, UPDATE ON public.jobs TO authenticated;
NOTIFY pgrst, 'reload schema';
