-- Super Admin employer review workflow.
-- The browser can read employer rows through a narrowly scoped RLS policy,
-- while status changes are performed only through this security-definer RPC.

create or replace function public.is_active_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'SUPER_ADMIN'
      and status = 'ACTIVE'
  );
$$;

revoke all on function public.is_active_super_admin() from public;
grant execute on function public.is_active_super_admin() to authenticated;

drop policy if exists "Active super admins can view all profiles" on public.profiles;
create policy "Active super admins can view all profiles"
  on public.profiles
  for select
  to authenticated
  using (public.is_active_super_admin());

create or replace function public.admin_set_employer_status(
  p_employer_id uuid,
  p_new_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_active_super_admin() then
    raise exception 'Only an active Super Admin can review employer accounts'
      using errcode = '42501';
  end if;

  if p_new_status not in ('ACTIVE', 'SUSPENDED') then
    raise exception 'Unsupported employer status';
  end if;

  update public.profiles
  set status = p_new_status,
      updated_at = now()
  where id = p_employer_id
    and role = 'EMPLOYER';

  if not found then
    raise exception 'Employer account was not found';
  end if;
end;
$$;

revoke all on function public.admin_set_employer_status(uuid, text) from public;
grant execute on function public.admin_set_employer_status(uuid, text) to authenticated;
