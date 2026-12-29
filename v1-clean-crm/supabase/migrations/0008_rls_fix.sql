-- Fix recursive profiles RLS policy (optional now that server code uses a service-role client for profile reads).
-- Run in Supabase SQL Editor for a proper RLS-based fix.

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and 'Admin' = any(groups)
  );
$$;

drop policy if exists "authenticated read own profile" on profiles;
create policy "authenticated read own profile" on profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());
