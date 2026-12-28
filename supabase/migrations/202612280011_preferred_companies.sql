-- Candidate preferred-company preferences, restricted to Advisor-level roles in the app.
ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS preferred_companies text[] NOT NULL DEFAULT '{}';

-- Return only company names belonging to active, approved employer accounts.
-- Company names are read from the employer's registration metadata and exposed
-- as a narrow, read-only directory to signed-in users.
CREATE OR REPLACE FUNCTION public.get_active_employer_company_names()
RETURNS TABLE(company_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT DISTINCT NULLIF(BTRIM(u.raw_user_meta_data ->> 'company_name'), '') AS company_name
  FROM auth.users AS u
  JOIN public.profiles AS p ON p.id = u.id
  WHERE p.role = 'EMPLOYER'
    AND p.status = 'ACTIVE'
    AND NULLIF(BTRIM(u.raw_user_meta_data ->> 'company_name'), '') IS NOT NULL
  ORDER BY company_name;
$$;

REVOKE ALL ON FUNCTION public.get_active_employer_company_names() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_employer_company_names() TO authenticated, anon;
