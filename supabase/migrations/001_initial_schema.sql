-- =============================================================================
-- Family Museum — Initial Multi-Tenant Schema (Supabase / PostgreSQL)
-- Ready for MVP (free tier) and future SaaS growth (multi-family + quotas + R2)
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Families (Tenant root)
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'free',
  storage_quota_bytes bigint not null default 1073741824, -- 1 GB default
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2. Family Members (Users belonging to a family with roles)
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'contributor' check (role in ('owner', 'contributor', 'viewer')),
  display_name text,
  created_at timestamptz not null default now(),
  unique (family_id, user_id)
);

-- 3. Relatives (Owners of the physical memories — with face photo)
create table if not exists public.relatives (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  relationship text not null default 'Familiar',
  photo_path text,
  storage_provider text not null default 'supabase',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 4. Memory Items (Each physical object / heirloom)
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  relative_id uuid references public.relatives(id) on delete set null,
  title text not null default 'Lembrança da Família',
  description text,
  era_estimate text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Item Media (Photos, Videos, Audio stories — decoupled storage metadata)
create table if not exists public.item_media (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete cascade,
  media_type text not null check (media_type in ('photo', 'video', 'audio')),
  storage_provider text not null default 'supabase',
  storage_path text not null,
  mime_type text,
  file_size_bytes bigint not null default 0,
  duration_seconds integer,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Indexes for fast filtering
create index if not exists idx_family_members_user on public.family_members(user_id);
create index if not exists idx_relatives_family on public.relatives(family_id);
create index if not exists idx_items_family on public.items(family_id, created_at desc);
create index if not exists idx_items_relative on public.items(relative_id);
create index if not exists idx_item_media_item on public.item_media(item_id, sort_order);

-- Auto-update updated_at on items
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_items_updated_at on public.items;
create trigger trg_items_updated_at
  before update on public.items
  for each row execute function public.touch_updated_at();

-- =============================================================================
-- Multi-Tenant Helper Functions (SECURITY DEFINER to avoid RLS recursion)
-- =============================================================================

create or replace function public.is_family_member(target_family_id uuid)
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
  );
$$;

create or replace function public.can_edit_family(target_family_id uuid)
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
      and role in ('owner', 'contributor')
  );
$$;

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

-- Atomic RPC to create a new family and assign the current user as owner
create or replace function public.create_family_with_owner(
  family_name text,
  owner_display_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_family_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.families (name, created_by)
  values (trim(family_name), auth.uid())
  returning id into new_family_id;

  insert into public.family_members (family_id, user_id, role, display_name)
  values (new_family_id, auth.uid(), 'owner', coalesce(nullif(trim(owner_display_name), ''), 'Responsável'));

  return new_family_id;
end;
$$;

-- =============================================================================
-- Row Level Security (RLS)
-- =============================================================================

alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.relatives enable row level security;
alter table public.items enable row level security;
alter table public.item_media enable row level security;

-- Families
drop policy if exists "Members can view their families" on public.families;
create policy "Members can view their families"
  on public.families for select
  using (public.is_family_member(id));

drop policy if exists "Owners can update their families" on public.families;
create policy "Owners can update their families"
  on public.families for update
  using (public.is_family_owner(id));

-- Family Members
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

-- Relatives
drop policy if exists "Members can view relatives" on public.relatives;
create policy "Members can view relatives"
  on public.relatives for select
  using (public.is_family_member(family_id));

drop policy if exists "Editors can insert relatives" on public.relatives;
create policy "Editors can insert relatives"
  on public.relatives for insert
  with check (public.can_edit_family(family_id));

drop policy if exists "Editors can update relatives" on public.relatives;
create policy "Editors can update relatives"
  on public.relatives for update
  using (public.can_edit_family(family_id));

drop policy if exists "Editors can delete relatives" on public.relatives;
create policy "Editors can delete relatives"
  on public.relatives for delete
  using (public.can_edit_family(family_id));

-- Items
drop policy if exists "Members can view items" on public.items;
create policy "Members can view items"
  on public.items for select
  using (public.is_family_member(family_id));

drop policy if exists "Editors can insert items" on public.items;
create policy "Editors can insert items"
  on public.items for insert
  with check (public.can_edit_family(family_id));

drop policy if exists "Editors can update items" on public.items;
create policy "Editors can update items"
  on public.items for update
  using (public.can_edit_family(family_id));

drop policy if exists "Editors can delete items" on public.items;
create policy "Editors can delete items"
  on public.items for delete
  using (public.can_edit_family(family_id));

-- Item Media
drop policy if exists "Members can view item media" on public.item_media;
create policy "Members can view item media"
  on public.item_media for select
  using (public.is_family_member(family_id));

drop policy if exists "Editors can insert item media" on public.item_media;
create policy "Editors can insert item media"
  on public.item_media for insert
  with check (public.can_edit_family(family_id));

drop policy if exists "Editors can delete item media" on public.item_media;
create policy "Editors can delete item media"
  on public.item_media for delete
  using (public.can_edit_family(family_id));

-- =============================================================================
-- Private Storage Bucket & Multi-Tenant Folder Policies
-- Files are stored as: {family_id}/{category}/{uuid}.{ext}
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'museum-media',
  'museum-media',
  false,
  52428800, -- 50 MB max single file (protects 1 GB free tier from huge videos)
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic',
    'video/mp4', 'video/webm', 'video/quicktime',
    'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav'
  ]
)
on conflict (id) do nothing;

drop policy if exists "Family members can read their media" on storage.objects;
create policy "Family members can read their media"
  on storage.objects for select
  using (
    bucket_id = 'museum-media'
    and public.is_family_member((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "Family editors can upload media" on storage.objects;
create policy "Family editors can upload media"
  on storage.objects for insert
  with check (
    bucket_id = 'museum-media'
    and public.can_edit_family((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "Family editors can delete media" on storage.objects;
create policy "Family editors can delete media"
  on storage.objects for delete
  using (
    bucket_id = 'museum-media'
    and public.can_edit_family((storage.foldername(name))[1]::uuid)
  );
