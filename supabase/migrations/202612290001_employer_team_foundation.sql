-- JobConnect AI — Employer Team Foundation (Phase 1)
-- Target ONLY: JobConnect-Staging. Review before execution.
-- This migration creates pending membership infrastructure and approval controls.
-- It intentionally does NOT grant team access to jobs/applications/candidate data.
-- Invitation delivery is a separate server-side Edge Function and is not implemented here.

BEGIN;

-- 1. Extend the profile role constraint without weakening the other allowed roles.
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role = ANY (ARRAY[
    'CANDIDATE'::text,
    'EMPLOYER'::text,
    'EMPLOYER_TEAM'::text,
    'RECRUITMENT_STAFF'::text,
    'SUPER_ADMIN'::text
  ]));

-- 2. Membership and vacancy assignment records.
CREATE TABLE IF NOT EXISTS public.employer_team_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_role text NOT NULL CHECK (team_role IN ('HR_MANAGER','RECRUITER')),
  status text NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING','APPROVED','REJECTED','SUSPENDED')),
  request_source text NOT NULL DEFAULT 'SELF_REQUEST'
    CHECK (request_source IN ('SELF_REQUEST','INVITATION')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employer_team_memberships_employer_user_key UNIQUE (employer_id,user_id),
  CONSTRAINT employer_team_memberships_not_self CHECK (employer_id <> user_id)
);

CREATE INDEX IF NOT EXISTS employer_team_memberships_user_status_idx
  ON public.employer_team_memberships(user_id,status);
CREATE INDEX IF NOT EXISTS employer_team_memberships_employer_status_idx
  ON public.employer_team_memberships(employer_id,status);

CREATE TABLE IF NOT EXISTS public.employer_team_job_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employer_team_job_assignments_user_job_key UNIQUE(user_id,job_id)
);

CREATE INDEX IF NOT EXISTS employer_team_job_assignments_employer_job_idx
  ON public.employer_team_job_assignments(employer_id,job_id);
CREATE INDEX IF NOT EXISTS employer_team_job_assignments_user_idx
  ON public.employer_team_job_assignments(user_id);

-- 3. Helper predicates. SECURITY DEFINER avoids RLS recursion on membership tables.
CREATE OR REPLACE FUNCTION public.is_active_employer_admin(p_employer_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.id = p_employer_id
      AND p.role = 'EMPLOYER'
      AND p.status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_approved_employer_team_membership(
  p_employer_id uuid,
  p_allowed_roles text[] DEFAULT ARRAY['HR_MANAGER','RECRUITER']::text[]
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.employer_team_memberships m
    JOIN public.profiles u ON u.id = m.user_id
    JOIN public.profiles e ON e.id = m.employer_id
    WHERE m.employer_id = p_employer_id
      AND m.user_id = auth.uid()
      AND m.status = 'APPROVED'
      AND m.team_role = ANY(p_allowed_roles)
      AND u.role = 'EMPLOYER_TEAM'
      AND u.status = 'ACTIVE'
      AND e.role = 'EMPLOYER'
      AND e.status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_employer_workspace_member(
  p_employer_id uuid,
  p_allowed_roles text[] DEFAULT ARRAY['HR_MANAGER','RECRUITER']::text[]
)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.is_active_employer_admin(p_employer_id)
      OR public.has_approved_employer_team_membership(p_employer_id,p_allowed_roles);
$$;

CREATE OR REPLACE FUNCTION public.is_assigned_employer_recruiter_for_job(p_job_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.jobs j
    JOIN public.employer_team_job_assignments a
      ON a.job_id = j.id AND a.employer_id = j.employer_id
    WHERE j.id = p_job_id
      AND a.user_id = auth.uid()
      AND public.has_approved_employer_team_membership(
        j.employer_id, ARRAY['RECRUITER']::text[]
      )
  );
$$;

-- 4. Signup trigger: EMPLOYER_TEAM metadata can create ONLY a pending request.
-- Metadata is untrusted; the selected employer is validated, and no access is granted.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  selected_role text;
  selected_employer_id uuid;
  selected_team_role text;
  selected_request_source text;
BEGIN
  selected_role := COALESCE(NEW.raw_user_meta_data ->> 'role','CANDIDATE');

  IF selected_role = 'EMPLOYER_TEAM' THEN
    BEGIN
      selected_employer_id := (NEW.raw_user_meta_data ->> 'employer_id')::uuid;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'A valid employer must be selected for team registration';
    END;

    selected_team_role := NEW.raw_user_meta_data ->> 'team_role';

    IF selected_team_role NOT IN ('HR_MANAGER','RECRUITER') THEN
      RAISE EXCEPTION 'Invalid employer team role';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.profiles e
      WHERE e.id = selected_employer_id
        AND e.role = 'EMPLOYER'
        AND e.status = 'ACTIVE'
    ) THEN
      RAISE EXCEPTION 'Selected employer is not approved and active';
    END IF;

    INSERT INTO public.profiles(id,email,full_name,role,status)
    VALUES (
      NEW.id, NEW.email, NEW.raw_user_meta_data ->> 'full_name',
      'EMPLOYER_TEAM','PENDING'
    );

    selected_request_source := CASE WHEN NEW.invited_at IS NOT NULL THEN 'INVITATION' ELSE 'SELF_REQUEST' END;

    INSERT INTO public.employer_team_memberships(
      employer_id,user_id,team_role,status,request_source
    )
    VALUES (
      selected_employer_id,NEW.id,selected_team_role,'PENDING',selected_request_source
    )
    ON CONFLICT (employer_id,user_id) DO NOTHING;

    RETURN NEW;
  END IF;

  IF selected_role NOT IN ('CANDIDATE','EMPLOYER') THEN
    selected_role := 'CANDIDATE';
  END IF;

  INSERT INTO public.profiles(id,email,full_name,role,status)
  VALUES (
    NEW.id, NEW.email, NEW.raw_user_meta_data ->> 'full_name',
    selected_role,'PENDING'
  );

  RETURN NEW;
END;
$$;

-- 4B. Public, read-only directory of approved employers for team self-registration.
-- Only employer ID, registered company name and public logo URL are returned.
CREATE OR REPLACE FUNCTION public.get_active_employer_directory()
RETURNS TABLE (
  employer_id uuid,
  company_name text,
  logo_url text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $
  SELECT p.id,
         NULLIF(btrim(u.raw_user_meta_data ->> 'company_name'), '') AS company_name,
         eb.logo_url
  FROM public.profiles p
  JOIN auth.users u ON u.id = p.id
  LEFT JOIN public.employer_branding eb ON eb.employer_id = p.id
  WHERE p.role = 'EMPLOYER'
    AND p.status = 'ACTIVE'
    AND NULLIF(btrim(u.raw_user_meta_data ->> 'company_name'), '') IS NOT NULL
  ORDER BY lower(u.raw_user_meta_data ->> 'company_name');
$;

REVOKE ALL ON FUNCTION public.get_active_employer_directory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_employer_directory() TO anon, authenticated;

-- 5. Employer Admin-only membership review.
CREATE OR REPLACE FUNCTION public.employer_review_team_member(
  p_membership_id uuid,
  p_new_status text
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_employer_id uuid;
  v_user_id uuid;
BEGIN
  IF p_new_status NOT IN ('APPROVED','REJECTED','SUSPENDED') THEN
    RAISE EXCEPTION 'Invalid membership status';
  END IF;

  SELECT m.employer_id,m.user_id
    INTO v_employer_id,v_user_id
  FROM public.employer_team_memberships m
  WHERE m.id = p_membership_id
  FOR UPDATE;

  IF v_employer_id IS NULL THEN
    RAISE EXCEPTION 'Team membership not found';
  END IF;

  IF NOT public.is_active_employer_admin(v_employer_id) THEN
    RAISE EXCEPTION 'Employer Admin access required';
  END IF;

  UPDATE public.employer_team_memberships
  SET status = p_new_status,
      reviewed_at = now(),
      reviewed_by = auth.uid(),
      updated_at = now()
  WHERE id = p_membership_id;

  -- A team account is ACTIVE if it has at least one approved membership.
  -- Other pending/rejected/suspended memberships do not deactivate an approved workspace.
  UPDATE public.profiles u
  SET status = CASE WHEN EXISTS (
      SELECT 1
      FROM public.employer_team_memberships m
      JOIN public.profiles e ON e.id = m.employer_id
      WHERE m.user_id = v_user_id
        AND m.status = 'APPROVED'
        AND e.role = 'EMPLOYER'
        AND e.status = 'ACTIVE'
    ) THEN 'ACTIVE' ELSE 'PENDING' END,
    updated_at = now()
  WHERE u.id = v_user_id AND u.role = 'EMPLOYER_TEAM';
END;
$$;

-- 6. Employer Admin-only assignment management.
CREATE OR REPLACE FUNCTION public.employer_assign_job_to_recruiter(
  p_user_id uuid,
  p_job_id uuid
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_employer_id uuid;
  v_assignment_id uuid;
BEGIN
  SELECT j.employer_id INTO v_employer_id
  FROM public.jobs j WHERE j.id = p_job_id;

  IF v_employer_id IS NULL THEN
    RAISE EXCEPTION 'Vacancy not found';
  END IF;

  IF NOT public.is_active_employer_admin(v_employer_id) THEN
    RAISE EXCEPTION 'Employer Admin access required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.employer_team_memberships m
    JOIN public.profiles u ON u.id = m.user_id
    WHERE m.employer_id = v_employer_id
      AND m.user_id = p_user_id
      AND m.team_role = 'RECRUITER'
      AND m.status = 'APPROVED'
      AND u.role = 'EMPLOYER_TEAM'
      AND u.status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Target user is not an approved recruiter for this employer';
  END IF;

  INSERT INTO public.employer_team_job_assignments(
    employer_id,user_id,job_id,assigned_by
  )
  VALUES(v_employer_id,p_user_id,p_job_id,auth.uid())
  ON CONFLICT(user_id,job_id)
  DO UPDATE SET assigned_by = EXCLUDED.assigned_by
  RETURNING id INTO v_assignment_id;

  RETURN v_assignment_id;
END;
$$;

-- 7. RLS: team members see their own membership; Employer Admin sees own team.
ALTER TABLE public.employer_team_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employer_team_job_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employer_team_memberships_read_scoped
  ON public.employer_team_memberships;
CREATE POLICY employer_team_memberships_read_scoped
  ON public.employer_team_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_active_employer_admin(employer_id)
  );

DROP POLICY IF EXISTS employer_team_job_assignments_read_scoped
  ON public.employer_team_job_assignments;
CREATE POLICY employer_team_job_assignments_read_scoped
  ON public.employer_team_job_assignments
  FOR SELECT TO authenticated
  USING (
    (
      user_id = auth.uid()
      AND public.has_approved_employer_team_membership(
        employer_id, ARRAY['RECRUITER']::text[]
      )
    )
    OR public.is_active_employer_admin(employer_id)
  );

REVOKE INSERT,UPDATE,DELETE ON public.employer_team_memberships FROM anon,authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.employer_team_job_assignments FROM anon,authenticated;
GRANT SELECT ON public.employer_team_memberships,public.employer_team_job_assignments TO authenticated;

REVOKE ALL ON FUNCTION public.is_active_employer_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_approved_employer_team_membership(uuid,text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_employer_workspace_member(uuid,text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_assigned_employer_recruiter_for_job(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.employer_review_team_member(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.employer_assign_job_to_recruiter(uuid,uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_active_employer_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_approved_employer_team_membership(uuid,text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_employer_workspace_member(uuid,text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_assigned_employer_recruiter_for_job(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.employer_review_team_member(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.employer_assign_job_to_recruiter(uuid,uuid) TO authenticated;

COMMIT;

-- IMPORTANT:
-- A. This phase does not alter existing employer data policies. Team members still
--    have no jobs/applications/candidate/interview access until a separate policy migration.
-- B. The UI must send role=EMPLOYER_TEAM, employer_id and team_role at signup.
-- C. Employer Admin invitation creation/delivery requires a server-side Edge Function
--    using the service-role key; never expose that key in client code.
-- D. Before execution, confirm the auth.users trigger is still on_auth_user_created
--    and calls public.handle_new_user(), and verify this migration on a disposable clone.
