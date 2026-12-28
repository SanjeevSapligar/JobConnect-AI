-- Grant authenticated users the SQL privileges needed by the
-- applications RLS policies. RLS still limits each user's rows/actions.
grant select, insert, update on table public.applications to authenticated;
