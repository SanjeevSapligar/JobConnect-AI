-- Add a new employer lookup RPC without changing the existing function signature.
-- This is additive and keeps existing callers of get_active_employer_company_names() intact.

CREATE OR REPLACE FUNCTION public.get_active_employer_company_options()
RETURNS TABLE (
  employer_id uuid,
  company_name text,
  logo_url text
)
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
  JOIN public.profiles AS p
    ON p.id = u.id
  LEFT JOIN public.employer_branding AS b
    ON b.employer_id = u.id
  WHERE p.role = 'EMPLOYER'
    AND p.status = 'ACTIVE'
    AND NULLIF(BTRIM(u.raw_user_meta_data ->> 'company_name'), '') IS NOT NULL
  ORDER BY 2;
$$;

REVOKE ALL ON FUNCTION public.get_active_employer_company_options() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_employer_company_options() TO authenticated, anon;

NOTIFY pgrst, 'reload schema';
