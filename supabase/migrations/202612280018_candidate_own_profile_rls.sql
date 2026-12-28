-- Allow each authenticated candidate to read and maintain only their own candidate profile.
-- This is required by the profile page's upsert(onConflict: 'user_id').
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Candidates read own profile" ON public.candidates;
CREATE POLICY "Candidates read own profile"
  ON public.candidates
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Candidates insert own profile" ON public.candidates;
CREATE POLICY "Candidates insert own profile"
  ON public.candidates
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Candidates update own profile" ON public.candidates;
CREATE POLICY "Candidates update own profile"
  ON public.candidates
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE ON public.candidates TO authenticated;
NOTIFY pgrst, 'reload schema';
