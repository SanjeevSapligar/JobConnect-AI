-- JobConnect AI — Employer team member details (Phase 1 follow-up)
-- Target ONLY: JobConnect-Staging.
-- Exposes team member contact details only to that member's active Employer Admin.

BEGIN;

CREATE OR REPLACE FUNCTION public.employer_get_team_member_details()
RETURNS TABLE (
  user_id uuid,
  email text,
  full_name text,
  profile_status text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    m.user_id,
    u.email::text,
    COALESCE(
      NULLIF(btrim(p.full_name), ''),
      NULLIF(btrim(u.raw_user_meta_data ->> 'full_name'), '')
    ) AS full_name,
    p.status AS profile_status
  FROM public.employer_team_memberships m
  JOIN public.profiles employer
    ON employer.id = m.employer_id
   AND employer.role = 'EMPLOYER'
   AND employer.status = 'ACTIVE'
  JOIN public.profiles p ON p.id = m.user_id
  JOIN auth.users u ON u.id = m.user_id
  WHERE m.employer_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.profiles caller
      WHERE caller.id = auth.uid()
        AND caller.role = 'EMPLOYER'
        AND caller.status = 'ACTIVE'
    );
$$;

REVOKE ALL ON FUNCTION public.employer_get_team_member_details() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.employer_get_team_member_details() TO authenticated;

COMMIT;
