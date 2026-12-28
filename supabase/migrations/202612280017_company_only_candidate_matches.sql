-- Expose active employer IDs alongside company names for candidate company-only choices.
DROP FUNCTION IF EXISTS public.get_active_employer_company_names();

CREATE FUNCTION public.get_active_employer_company_names()
RETURNS TABLE(employer_id uuid, company_name text, logo_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT DISTINCT
    u.id AS employer_id,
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
NOTIFY pgrst, 'reload schema';
