-- SharePlate AI — accountability: pickup verification codes, distribution
-- confirmation, food-safety reports and the admin escalation queue.
-- Additive and safe to re-run. Applied by `npm run db:migrate`
-- (and automatically after `npm run db:setup`).

-- ---------------------------------------------------------------------------
-- 1. Pickup verification (one-time 6-digit handover code) and distribution
-- ---------------------------------------------------------------------------

alter table public.donation_claims add column if not exists pickup_code text;
alter table public.donation_claims
  alter column pickup_code set default lpad(floor(random() * 1000000)::int::text, 6, '0');
update public.donation_claims
  set pickup_code = lpad(floor(random() * 1000000)::int::text, 6, '0')
  where pickup_code is null;

alter table public.donation_claims add column if not exists pickup_verified_at timestamptz;
alter table public.donation_claims add column if not exists distributed_meals integer;
alter table public.donation_claims add column if not exists distributed_at timestamptz;
alter table public.donation_claims add column if not exists distribution_note text;

alter table public.donation_claims drop constraint if exists donation_claims_distributed_meals_check;
alter table public.donation_claims add constraint donation_claims_distributed_meals_check
  check (distributed_meals is null or distributed_meals >= 0);

-- ---------------------------------------------------------------------------
-- 2. New activity types in the batch timeline
-- ---------------------------------------------------------------------------

alter table public.listing_events drop constraint if exists listing_events_type_check;
alter table public.listing_events add constraint listing_events_type_check check (type in (
  'listed', 'draft_saved', 'published', 'reserved', 'sale_collected',
  'reservation_cancelled', 'offered', 'accepted', 'declined', 'picked_up',
  'received', 'released', 'cancelled',
  'distributed', 'safety_reported', 'case_resolved'
));

-- ---------------------------------------------------------------------------
-- 3. Food-safety reports
-- ---------------------------------------------------------------------------

create table if not exists public.safety_reports (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  claim_id text references public.donation_claims(id) on delete set null,
  reason text not null check (reason in ('spoiled', 'temperature', 'allergen', 'packaging', 'contamination', 'other')),
  details text not null default '',
  reported_by text not null,
  reporter_role text not null,
  reporter_user_id text,
  created_at timestamptz not null default now()
);
create index if not exists idx_safety_reports_listing on public.safety_reports(listing_id);

-- ---------------------------------------------------------------------------
-- 4. Escalation cases closed by an admin. Open cases are derived in the app
--    (lib/accountability.ts); only the admin's decision is stored.
-- ---------------------------------------------------------------------------

create table if not exists public.case_resolutions (
  listing_id text not null references public.listings(id) on delete cascade,
  case_id text not null,
  action text not null check (action in ('resolved', 'dismissed')),
  note text not null default '',
  actor text not null,
  actor_user_id text,
  created_at timestamptz not null default now(),
  primary key (listing_id, case_id)
);

-- The app connects with the server role; RLS keeps the public API closed.
alter table public.safety_reports enable row level security;
alter table public.case_resolutions enable row level security;
