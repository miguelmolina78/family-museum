-- =============================================================================
-- Family Museum — Migration 003
-- Multi-museum discovery & access requests, shareable invite links,
-- multiple owners, and collective family stories per item.
-- =============================================================================

-- 1. Allow families to opt in/out of appearing by name in the access-request list
alter table public.families
  add column if not exists allow_access_requests boolean not null default true;

-- 2. Collective Family Stories per Memory Item
create table if not exists public.item_stories (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  author_user_id uuid references auth.users(id) on delete set null,
  author_name text not null default 'Membro da Família',
  story_text text,
  audio_path text,
  storage_provider text not null default 'supabase',
  mime_type text,
  file_size_bytes bigint not null default 0,
  duration_seconds integer,
  created_at timestamptz not null default now(),
  constraint item_stories_has_content check (
    nullif(trim(coalesce(story_text, '')), '') is not null or audio_path is not null
  )
);

create index if not exists idx_item_stories_item on public.item_stories(item_id, created_at asc);
create index if not exists idx_item_stories_family on public.item_stories(family_id);

-- 3. Shareable Invite Links (WhatsApp / copy link — zero paid API)
create table if not exists public.family_invites (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  code text not null unique,
  role text not null default 'contributor' check (role in ('owner', 'contributor')),
  created_by uuid references auth.users(id) on delete set null,
  max_uses integer,
  uses_count integer not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_family_invites_family on public.family_invites(family_id, created_at desc);
create index if not exists idx_family_invites_code on public.family_invites(code);

-- 4. Access Requests from existing logged-in users
create table if not exists public.family_access_requests (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  requester_name text not null,
  message text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_access_requests_family on public.family_access_requests(family_id, status, created_at desc);
create index if not exists idx_access_requests_user on public.family_access_requests(user_id, created_at desc);

-- =============================================================================
-- Row Level Security (RLS)
-- =============================================================================

alter table public.item_stories enable row level security;
alter table public.family_invites enable row level security;
alter table public.family_access_requests enable row level security;

-- Item Stories
drop policy if exists "Members can view item stories" on public.item_stories;
create policy "Members can view item stories"
  on public.item_stories for select
  using (public.is_family_member(family_id));

drop policy if exists "Members can add item stories" on public.item_stories;
create policy "Members can add item stories"
  on public.item_stories for insert
  with check (
    public.is_family_member(family_id)
    and author_user_id = auth.uid()
  );

drop policy if exists "Authors or owners can delete item stories" on public.item_stories;
create policy "Authors or owners can delete item stories"
  on public.item_stories for delete
  using (
    author_user_id = auth.uid()
    or public.is_family_owner(family_id)
  );

-- Family Invites (Owners only)
drop policy if exists "Owners can view family invites" on public.family_invites;
create policy "Owners can view family invites"
  on public.family_invites for select
  using (public.is_family_owner(family_id));

drop policy if exists "Owners can create family invites" on public.family_invites;
create policy "Owners can create family invites"
  on public.family_invites for insert
  with check (public.is_family_owner(family_id));

drop policy if exists "Owners can update family invites" on public.family_invites;
create policy "Owners can update family invites"
  on public.family_invites for update
  using (public.is_family_owner(family_id));

drop policy if exists "Owners can delete family invites" on public.family_invites;
create policy "Owners can delete family invites"
  on public.family_invites for delete
  using (public.is_family_owner(family_id));

-- Family Access Requests
drop policy if exists "Users and owners can view access requests" on public.family_access_requests;
create policy "Users and owners can view access requests"
  on public.family_access_requests for select
  using (
    user_id = auth.uid()
    or public.is_family_owner(family_id)
  );

drop policy if exists "Authenticated users can request access" on public.family_access_requests;
create policy "Authenticated users can request access"
  on public.family_access_requests for insert
  with check (
    user_id = auth.uid()
    and not public.is_family_member(family_id)
  );

drop policy if exists "Owners can update access requests" on public.family_access_requests;
create policy "Owners can update access requests"
  on public.family_access_requests for update
  using (public.is_family_owner(family_id));

drop policy if exists "Users or owners can delete access requests" on public.family_access_requests;
create policy "Users or owners can delete access requests"
  on public.family_access_requests for delete
  using (
    user_id = auth.uid()
    or public.is_family_owner(family_id)
  );

-- =============================================================================
-- Secure RPC Functions (Privacy-first)
-- =============================================================================

-- 1. List ONLY museum id & name (zero photos, items, or members exposed)
create or replace function public.list_discoverable_museums()
returns table (id uuid, name text)
language sql
security definer
stable
set search_path = public
as $$
  select f.id, f.name
  from public.families f
  where f.allow_access_requests = true
    and auth.uid() is not null
  order by f.name asc;
$$;

-- 2. Preview an invite code (returns only museum name & validity)
create or replace function public.get_invite_preview(invite_code text)
returns table (
  family_id uuid,
  family_name text,
  role text,
  valid boolean
)
language sql
security definer
stable
set search_path = public
as $$
  select
    fi.family_id,
    f.name as family_name,
    fi.role,
    (
      fi.active = true
      and (fi.expires_at is null or fi.expires_at > now())
      and (fi.max_uses is null or fi.uses_count < fi.max_uses)
    ) as valid
  from public.family_invites fi
  join public.families f on f.id = fi.family_id
  where upper(fi.code) = upper(trim(invite_code))
  limit 1;
$$;

-- 3. Redeem an invite code for the authenticated user
create or replace function public.redeem_family_invite(
  invite_code text,
  member_display_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  inv record;
  already_member boolean;
begin
  if auth.uid() is null then
    raise exception 'Você precisa estar logado para aceitar o convite.';
  end if;

  select * into inv
  from public.family_invites
  where upper(code) = upper(trim(invite_code))
  limit 1;

  if inv is null then
    raise exception 'Código de convite não encontrado.';
  end if;

  if not inv.active then
    raise exception 'Este link de convite foi desativado.';
  end if;

  if inv.expires_at is not null and inv.expires_at <= now() then
    raise exception 'Este link de convite expirou.';
  end if;

  select exists (
    select 1 from public.family_members
    where family_id = inv.family_id and user_id = auth.uid()
  ) into already_member;

  if already_member then
    return inv.family_id;
  end if;

  if inv.max_uses is not null and inv.uses_count >= inv.max_uses then
    raise exception 'Este link de convite já atingiu o limite de usos.';
  end if;

  insert into public.family_members (family_id, user_id, role, display_name)
  values (
    inv.family_id,
    auth.uid(),
    inv.role,
    coalesce(nullif(trim(member_display_name), ''), 'Membro da Família')
  )
  on conflict (family_id, user_id) do nothing;

  update public.family_invites
  set uses_count = uses_count + 1
  where id = inv.id;

  return inv.family_id;
end;
$$;

-- 4. Review (Approve/Reject) an access request
create or replace function public.review_access_request(
  request_id uuid,
  approve boolean,
  assigned_role text default 'contributor'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  req record;
  safe_role text;
begin
  select * into req
  from public.family_access_requests
  where id = request_id;

  if req is null then
    raise exception 'Solicitação não encontrada.';
  end if;

  if not public.is_family_owner(req.family_id) then
    raise exception 'Apenas responsáveis pelo museu podem aprovar solicitações.';
  end if;

  safe_role := case when assigned_role = 'owner' then 'owner' else 'contributor' end;

  update public.family_access_requests
  set
    status = case when approve then 'approved' else 'rejected' end,
    reviewed_by = auth.uid(),
    reviewed_at = now()
  where id = request_id;

  if approve then
    insert into public.family_members (family_id, user_id, role, display_name)
    values (req.family_id, req.user_id, safe_role, req.requester_name)
    on conflict (family_id, user_id) do update
      set role = excluded.role;
  end if;
end;
$$;

-- 5. Update a member's role (supports multiple owners, protects last owner)
create or replace function public.update_member_role(
  target_family_id uuid,
  target_user_id uuid,
  new_role text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_count integer;
  current_role text;
begin
  if not public.is_family_owner(target_family_id) then
    raise exception 'Apenas responsáveis podem alterar permissões.';
  end if;

  if new_role not in ('owner', 'contributor') then
    raise exception 'Papel inválido.';
  end if;

  select role into current_role
  from public.family_members
  where family_id = target_family_id and user_id = target_user_id;

  if current_role = 'owner' and new_role <> 'owner' then
    select count(*) into owner_count
    from public.family_members
    where family_id = target_family_id and role = 'owner';

    if owner_count <= 1 then
      raise exception 'O museu precisa manter pelo menos um responsável.';
    end if;
  end if;

  update public.family_members
  set role = new_role
  where family_id = target_family_id and user_id = target_user_id;
end;
$$;

-- 6. Remove a member (protects last owner)
create or replace function public.remove_family_member(
  target_family_id uuid,
  target_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_count integer;
  target_role text;
begin
  if auth.uid() <> target_user_id and not public.is_family_owner(target_family_id) then
    raise exception 'Apenas responsáveis podem remover outros membros.';
  end if;

  select role into target_role
  from public.family_members
  where family_id = target_family_id and user_id = target_user_id;

  if target_role = 'owner' then
    select count(*) into owner_count
    from public.family_members
    where family_id = target_family_id and role = 'owner';

    if owner_count <= 1 then
      raise exception 'Não é possível remover o único responsável do museu. Promova outro membro antes.';
    end if;
  end if;

  delete from public.family_members
  where family_id = target_family_id and user_id = target_user_id;
end;
$$;
