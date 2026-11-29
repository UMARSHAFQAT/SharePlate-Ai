-- SharePlate AI — accounts, sessions, roles and approvals.
-- Additive and safe to re-run: never drops data. Applied by `npm run db:migrate`
-- (and automatically after `npm run db:setup`).
--
-- Passwords are hashed with bcrypt via pgcrypto (`crypt` + `gen_salt('bf')`)
-- and verified in SQL, so plain-text passwords are never stored.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Accounts and sessions
-- ---------------------------------------------------------------------------

create table if not exists public.app_users (
  id text primary key default ('usr-' || replace(gen_random_uuid()::text, '-', '')),
  email text not null,
  password_hash text not null,
  role text not null check (role in ('business', 'ngo', 'customer', 'admin')),
  name text not null,
  phone text not null default '',
  organization_id text references public.organizations(id) on delete set null,
  ngo_id text references public.ngos(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  last_login_at timestamptz,
  constraint app_users_business_has_org check (role <> 'business' or organization_id is not null or status = 'suspended'),
  constraint app_users_ngo_has_ngo check (role <> 'ngo' or ngo_id is not null or status = 'suspended')
);

create unique index if not exists app_users_email_key on public.app_users (lower(email));
create index if not exists app_users_org_idx on public.app_users (organization_id);
create index if not exists app_users_ngo_idx on public.app_users (ngo_id);

-- Only a SHA-256 hash of each session token is stored; the raw token lives in an HTTP-only cookie.
create table if not exists public.sessions (
  token_hash text primary key,
  user_id text not null references public.app_users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists sessions_user_idx on public.sessions (user_id);
create index if not exists sessions_expiry_idx on public.sessions (expires_at);

-- ---------------------------------------------------------------------------
-- 2. Business approval + new provider types
-- ---------------------------------------------------------------------------

alter table public.organizations add column if not exists approval_status text not null default 'approved';
alter table public.organizations drop constraint if exists organizations_approval_status_check;
alter table public.organizations add constraint organizations_approval_status_check
  check (approval_status in ('pending', 'approved', 'rejected', 'suspended'));
alter table public.organizations add column if not exists license_number text;
alter table public.organizations add column if not exists review_note text not null default '';
alter table public.organizations add column if not exists reviewed_at timestamptz;

alter table public.organizations drop constraint if exists organizations_type_check;
alter table public.organizations add constraint organizations_type_check
  check (type in ('restaurant', 'bakery', 'caterer', 'grocer', 'hotel', 'cafe', 'wedding_hall', 'event_organizer'));

alter table public.listings drop constraint if exists listings_donor_type_check;
alter table public.listings add constraint listings_donor_type_check
  check (donor_type in ('restaurant', 'bakery', 'caterer', 'grocer', 'hotel', 'cafe', 'wedding_hall', 'event_organizer'));

-- ---------------------------------------------------------------------------
-- 3. NGO registration details + suspension
-- ---------------------------------------------------------------------------

alter table public.ngos add column if not exists registration_number text;
alter table public.ngos add column if not exists suspended_at timestamptz;

-- ---------------------------------------------------------------------------
-- 4. Link reservations to the customer account that made them
-- ---------------------------------------------------------------------------

alter table public.reservations add column if not exists customer_user_id text references public.app_users(id) on delete set null;
create index if not exists reservations_customer_idx on public.reservations (customer_user_id);

-- ---------------------------------------------------------------------------
-- 5. Lock down direct (anon) access like the other tables; the server uses DATABASE_URL.
-- ---------------------------------------------------------------------------

alter table public.app_users enable row level security;
alter table public.sessions enable row level security;

-- ---------------------------------------------------------------------------
-- 6. Ready-made accounts (password for all: SharePlate@2026)
--    Only inserted when the linked organization / NGO exists; never overwritten.
-- ---------------------------------------------------------------------------

insert into public.profiles (id, organization_id, role, job_title, name, email, phone)
select 'profile-morning-rise', 'donor-morning-rise', 'business', 'Owner', 'Bilal Ahmed', 'bakery@shareplate.pk', '0300 1234567'
where exists (select 1 from public.organizations where id = 'donor-morning-rise')
on conflict (id) do nothing;

insert into public.app_users (id, email, password_hash, role, name, phone, organization_id, ngo_id)
select v.id, v.email, crypt('SharePlate@2026', gen_salt('bf', 10)), v.role, v.name, v.phone, v.organization_id, v.ngo_id
from (values
  ('usr-restaurant', 'restaurant@shareplate.pk', 'business', 'Hamza Tariq', '0321 4567890', 'donor-copper-pot', null),
  ('usr-bakery', 'bakery@shareplate.pk', 'business', 'Bilal Ahmed', '0300 1234567', 'donor-morning-rise', null),
  ('usr-ngo', 'ngo@shareplate.pk', 'ngo', 'Rabia Saleem', '0333 7654321', null, 'ngo-mission-harvest'),
  ('usr-customer', 'customer@shareplate.pk', 'customer', 'Ayesha Khan', '0345 1122334', null, null),
  ('usr-admin', 'admin@shareplate.pk', 'admin', 'SharePlate Admin', '0300 0000000', null, null)
) as v(id, email, role, name, phone, organization_id, ngo_id)
where (v.organization_id is null or exists (select 1 from public.organizations o where o.id = v.organization_id))
  and (v.ngo_id is null or exists (select 1 from public.ngos n where n.id = v.ngo_id))
on conflict (id) do nothing;
