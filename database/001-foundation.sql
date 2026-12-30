-- Battlemap Forge foundation. Dedicated project only; no Hub objects.
-- Private-by-default: only explicitly approved DM identities can access their rows.
create table public.forge_members (
  user_id uuid primary key references auth.users(id),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.forge_members enable row level security;
revoke all on public.forge_members from public, anon, authenticated;
grant select on public.forge_members to authenticated;
create policy member_self on public.forge_members for select to authenticated
  using (user_id = (select auth.uid()) and enabled);

create table public.forge_campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.forge_members(user_id),
  name text not null check (length(trim(name)) between 1 and 120),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(id, owner_id)
);
create index forge_campaigns_owner_idx on public.forge_campaigns(owner_id);

create table public.forge_floors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.forge_members(user_id),
  campaign_id uuid not null,
  floor_number integer not null check (floor_number between -9999 and 9999),
  name text not null check (length(trim(name)) between 1 and 120),
  floor_type text not null default 'Dungeon' check (floor_type in ('Dungeon','Sanctuary','Boss','Maintenance','Special')),
  project jsonb not null default '{}'::jsonb check (jsonb_typeof(project) = 'object'),
  readiness jsonb not null default '{}'::jsonb check (jsonb_typeof(readiness) = 'object'),
  revision integer not null default 0 check (revision >= 0),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (campaign_id, owner_id) references public.forge_campaigns(id, owner_id),
  unique (campaign_id, floor_number)
);
create index forge_floors_owner_idx on public.forge_floors(owner_id);
create index forge_floors_campaign_owner_idx on public.forge_floors(campaign_id,owner_id);

-- Reusable entries are owned by the DM, not a specific campaign.
create table public.forge_library (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.forge_members(user_id),
  kind text not null check(kind in ('creature','item','trap','marker','theme','loot_table')),
  name text not null check(length(trim(name)) between 1 and 120),
  template jsonb not null default '{}'::jsonb check(jsonb_typeof(template)='object'),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index forge_library_owner_kind_idx on public.forge_library(owner_id,kind);

-- A campaign-wide ledger retains item history even if an encounter template changes.
create table public.forge_treasure (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.forge_members(user_id),
  campaign_id uuid not null,
  name text not null check(length(trim(name)) between 1 and 120),
  origin jsonb not null default '{}'::jsonb,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'Planned' check (status in ('Planned','Discovered','Identified','Transferred','Consumed','Sold','Archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (campaign_id, owner_id) references public.forge_campaigns(id, owner_id)
);
create index forge_treasure_owner_idx on public.forge_treasure(owner_id);
create index forge_treasure_campaign_owner_idx on public.forge_treasure(campaign_id,owner_id);

-- No DELETE grant or policy. Explicit archive workflows can be added separately.
do $$
declare t text;
begin
  foreach t in array array['forge_campaigns','forge_floors','forge_library','forge_treasure'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy dm_select on public.%I for select to authenticated using (owner_id = (select auth.uid()) and exists (select 1 from public.forge_members m where m.user_id = (select auth.uid()) and m.enabled))', t);
    execute format('create policy dm_insert on public.%I for insert to authenticated with check (owner_id = (select auth.uid()) and exists (select 1 from public.forge_members m where m.user_id = (select auth.uid()) and m.enabled))', t);
    execute format('create policy dm_update on public.%I for update to authenticated using (owner_id = (select auth.uid()) and exists (select 1 from public.forge_members m where m.user_id = (select auth.uid()) and m.enabled)) with check (owner_id = (select auth.uid()) and exists (select 1 from public.forge_members m where m.user_id = (select auth.uid()) and m.enabled))', t);
  end loop;
end $$;
