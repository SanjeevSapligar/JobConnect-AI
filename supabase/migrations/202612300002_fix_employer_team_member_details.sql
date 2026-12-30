-- JobConnect AI — Reliable employer team member contact lookup
-- Target ONLY: JobConnect-Staging. This replaces the prior details RPC.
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
AS $function$
  SELECT
    m.user_id,
    NULLIF(btrim(u.email::text), '') AS email,
    COALESCE(
      NULLIF(btrim(p.full_name), ''),
      NULLIF(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(split_part(u.email::text, '@', 1), ''),
      'Team member'
    ) AS full_name,
    p.status AS profile_status
  FROM public.employer_team_memberships AS m
  JOIN public.profiles AS caller
    ON caller.id = auth.uid()
   AND caller.role = 'EMPLOYER'
   AND caller.status = 'ACTIVE'
  LEFT JOIN public.profiles AS p ON p.id = m.user_id
  LEFT JOIN auth.users AS u ON u.id = m.user_id
  WHERE m.employer_id = auth.uid();
$function$;

REVOKE ALL ON FUNCTION public.employer_get_team_member_details() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.employer_get_team_member_details() TO authenticated;

COMMIT;
