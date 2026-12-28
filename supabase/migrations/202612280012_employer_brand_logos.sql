-- Employer brand logos. Employers can manage only their own branding row.
CREATE TABLE IF NOT EXISTS public.employer_branding (
  employer_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  logo_url text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.employer_branding ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Employers manage own branding" ON public.employer_branding;
CREATE POLICY "Employers manage own branding"
  ON public.employer_branding
  FOR ALL TO authenticated
  USING (employer_id = auth.uid())
  WITH CHECK (employer_id = auth.uid());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('employer-logos', 'employer-logos', true, 2097152, ARRAY['image/png','image/jpeg','image/webp','image/svg+xml'])
ON CONFLICT (id) DO UPDATE
SET public = true, file_size_limit = 2097152,
    allowed_mime_types = ARRAY['image/png','image/jpeg','image/webp','image/svg+xml'];

DROP POLICY IF EXISTS "Employers upload own logo" ON storage.objects;
CREATE POLICY "Employers upload own logo"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'employer-logos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "Employers update own logo" ON storage.objects;
CREATE POLICY "Employers update own logo"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'employer-logos' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'employer-logos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Employers delete own logo" ON storage.objects;
CREATE POLICY "Employers delete own logo"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'employer-logos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Public can view employer logos" ON storage.objects;
CREATE POLICY "Public can view employer logos"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'employer-logos');

DROP FUNCTION IF EXISTS public.get_active_employer_company_names();
CREATE FUNCTION public.get_active_employer_company_names()
RETURNS TABLE(company_name text, logo_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT DISTINCT
    NULLIF(BTRIM(u.raw_user_meta_data ->> 'company_name'), '') AS company_name,
    b.logo_url
  FROM auth.users AS u
  JOIN public.profiles AS p ON p.id = u.id
  LEFT JOIN public.employer_branding AS b ON b.employer_id = u.id
  WHERE p.role = 'EMPLOYER'
    AND p.status = 'ACTIVE'
    AND NULLIF(BTRIM(u.raw_user_meta_data ->> 'company_name'), '') IS NOT NULL
  ORDER BY company_name;
$$;

REVOKE ALL ON FUNCTION public.get_active_employer_company_names() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_employer_company_names() TO authenticated, anon;
