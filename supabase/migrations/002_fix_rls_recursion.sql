-- Fix: remove infinite recursion on family_members RLS policy
create or replace function public.is_family_owner(target_family_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.family_members
    where family_id = target_family_id
      and user_id = auth.uid()
      and role = 'owner'
  );
$$;

drop policy if exists "Owners can update their families" on public.families;
create policy "Owners can update their families"
  on public.families for update
  using (public.is_family_owner(id));

drop policy if exists "Members can view their family roster" on public.family_members;
create policy "Members can view their family roster"
  on public.family_members for select
  using (user_id = auth.uid() or public.is_family_member(family_id));

drop policy if exists "Owners can manage family members" on public.family_members;

drop policy if exists "Owners can insert family members" on public.family_members;
create policy "Owners can insert family members"
  on public.family_members for insert
  with check (public.is_family_owner(family_id));

drop policy if exists "Owners can update family members" on public.family_members;
create policy "Owners can update family members"
  on public.family_members for update
  using (public.is_family_owner(family_id));

drop policy if exists "Owners can delete family members" on public.family_members;
create policy "Owners can delete family members"
  on public.family_members for delete
  using (public.is_family_owner(family_id));
