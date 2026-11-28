-- SharePlate AI — PostgreSQL / Supabase schema
-- Safe to re-run: creates tables, constraints, indexes, RLS policies, and atomic RPCs.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Core tables
-- ---------------------------------------------------------------------------

create table if not exists public.organizations (
  id text primary key,
  name text not null,
  type text not null check (type in ('restaurant', 'bakery', 'caterer', 'grocer', 'hotel', 'cafe')),
  address text not null,
  area text not null,
  lat double precision not null,
  lng double precision not null,
  contact_name text not null,
  contact_phone text not null,
  contact_email text,
  owned_by_demo_user boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id text primary key,
  organization_id text not null references public.organizations(id) on delete cascade,
  role text not null default 'business' check (role in ('business', 'customer', 'ngo', 'admin')),
  job_title text not null default 'Operations Lead',
  name text not null,
  email text not null,
  phone text not null,
  preferences jsonb not null default '{
    "notifications": {
      "urgentAlerts": true,
      "statusUpdates": true,
      "matchSuggestions": true,
      "weeklyDigest": false
    },
    "display": {
      "reduceMotion": false,
      "compactTables": false,
      "use24HourTime": false
    },
    "business": {
      "commissionRate": 0.1
    }
  }'::jsonb,
  read_notification_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.ngos (
  id text primary key,
  name text not null,
  initials text not null,
  type text not null check (type in ('food_bank', 'shelter', 'community_kitchen', 'youth_program', 'mutual_aid', 'senior_services')),
  area text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  mission text not null,
  accepted_categories text[] not null,
  daily_capacity_meals integer not null check (daily_capacity_meals >= 0),
  committed_meals integer not null default 0 check (committed_meals >= 0),
  cold_storage boolean not null default false,
  has_vehicle boolean not null default false,
  response_minutes integer not null check (response_minutes >= 0),
  verification_status text not null check (verification_status in ('verified', 'pending', 'unverified')),
  verified_at date,
  verification_note text not null default '',
  contact_name text not null,
  contact_email text not null,
  contact_phone text not null,
  people_served_weekly integer not null default 0,
  hours text not null,
  accent text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.listings (
  id text primary key,
  organization_id text not null references public.organizations(id) on delete restrict,
  title text not null,
  category text not null check (category in ('prepared_meals', 'bakery', 'produce', 'dairy', 'pantry', 'beverages')),
  description text not null,
  mode text not null check (mode in ('sell', 'donate', 'split')),
  quantity integer not null check (quantity > 0 and quantity <= 10000),
  sale_quantity integer not null default 0 check (sale_quantity >= 0),
  donation_quantity integer not null default 0 check (donation_quantity >= 0),
  unit text not null check (unit in ('meals', 'portions', 'kg', 'trays', 'items')),
  original_price numeric(12, 2),
  discounted_price numeric(12, 2),
  pickup_deadline timestamptz,
  prepared_at timestamptz,
  expires_at timestamptz not null,
  storage text not null check (storage in ('ambient', 'refrigerated', 'frozen', 'hot')),
  pickup_address text not null,
  pickup_area text not null,
  pickup_instructions text,
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  donor_name text not null,
  donor_type text not null check (donor_type in ('restaurant', 'bakery', 'caterer', 'grocer', 'hotel', 'cafe')),
  donor_contact_name text not null,
  donor_contact_phone text not null,
  donor_contact_email text,
  photo_url text,
  draft boolean not null default false,
  cancelled_at timestamptz,
  safety_declared_at timestamptz,
  owned_by_current_user boolean not null default false,
  created_at timestamptz not null default now(),
  constraint listings_allocation_sum check (sale_quantity + donation_quantity <= quantity),
  constraint listings_mode_allocation check (
    (mode = 'sell' and sale_quantity = quantity and donation_quantity = 0)
    or (mode = 'donate' and donation_quantity = quantity and sale_quantity = 0)
    or (mode = 'split' and sale_quantity >= 1 and donation_quantity >= 1)
  ),
  constraint listings_sale_pricing check (
    mode = 'donate'
    or (
      original_price is not null
      and discounted_price is not null
      and original_price > 0
      and discounted_price > 0
      and discounted_price < original_price
    )
  )
);

create table if not exists public.reservations (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  code text not null,
  customer_name text not null,
  customer_phone text,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  status text not null check (status in ('reserved', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.donation_claims (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  ngo_id text not null references public.ngos(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  status text not null check (status in ('offered', 'accepted', 'picked_up', 'received', 'declined', 'released')),
  received_quantity integer check (received_quantity is null or received_quantity >= 0),
  match_score integer check (match_score is null or (match_score >= 0 and match_score <= 100)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.listing_events (
  id text primary key,
  listing_id text not null references public.listings(id) on delete cascade,
  type text not null check (type in (
    'listed', 'draft_saved', 'published', 'reserved', 'sale_collected',
    'reservation_cancelled', 'offered', 'accepted', 'declined', 'picked_up',
    'received', 'released', 'cancelled'
  )),
  channel text not null check (channel in ('batch', 'sale', 'donation')),
  quantity integer,
  note text not null,
  actor text not null,
  ref_id text,
  created_at timestamptz not null default now()
);

-- Indexes for common queries
create index if not exists idx_listings_created_at on public.listings(created_at desc);
create index if not exists idx_listings_org on public.listings(organization_id);
create index if not exists idx_reservations_listing on public.reservations(listing_id);
create index if not exists idx_claims_listing on public.donation_claims(listing_id);
create index if not exists idx_claims_ngo on public.donation_claims(ngo_id);
create index if not exists idx_events_listing_time on public.listing_events(listing_id, created_at asc);

-- Sequence for human-friendly batch IDs (DN-1043+)
create sequence if not exists public.listing_id_seq start with 1043;

create or replace function public.next_listing_id()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  max_existing integer;
  next_val integer;
begin
  select coalesce(max((regexp_replace(id, '\D', '', 'g'))::integer), 1000)
    into max_existing
    from public.listings
    where id ~ '^DN-\d+$';
  next_val := greatest(nextval('public.listing_id_seq'), max_existing + 1);
  return 'DN-' || next_val::text;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Row-Level Security (server routes use service_role; direct anon access locked down)
-- ---------------------------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.ngos enable row level security;
alter table public.listings enable row level security;
alter table public.reservations enable row level security;
alter table public.donation_claims enable row level security;
alter table public.listing_events enable row level security;

-- ---------------------------------------------------------------------------
-- 3. Atomic inventory-safe RPCs (row-level locking prevents overselling/overclaiming)
-- ---------------------------------------------------------------------------

create or replace function public.sp_reserve_sale(
  p_listing_id text,
  p_reservation_id text,
  p_code text,
  p_customer_name text,
  p_customer_phone text,
  p_quantity integer,
  p_max_per_order integer default 10
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_listing public.listings%rowtype;
  v_used integer;
  v_available integer;
  v_deadline timestamptz;
  v_event_id text;
begin
  if p_quantity is null or p_quantity <= 0 then
    return jsonb_build_object('ok', false, 'error', 'Choose a whole number of portions.');
  end if;
  if p_quantity > p_max_per_order then
    return jsonb_build_object('ok', false, 'error', format('You can reserve up to %s per order in this demo.', p_max_per_order));
  end if;
  if trim(coalesce(p_customer_name, '')) = '' then
    return jsonb_build_object('ok', false, 'error', 'Enter a name for the reservation.');
  end if;

  select * into v_listing
    from public.listings
    where id = p_listing_id
    for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'This listing could not be found.');
  end if;

  v_deadline := least(coalesce(v_listing.pickup_deadline, v_listing.expires_at), v_listing.expires_at);
  if v_listing.draft or v_listing.cancelled_at is not null or v_listing.sale_quantity <= 0 or v_listing.discounted_price is null or v_deadline <= now() then
    return jsonb_build_object('ok', false, 'error', 'This item is no longer open for reservations.');
  end if;

  select coalesce(sum(quantity), 0)
    into v_used
    from public.reservations
    where listing_id = p_listing_id
      and status in ('reserved', 'completed');

  v_available := greatest(0, v_listing.sale_quantity - v_used);
  if p_quantity > v_available then
    if v_available = 0 then
      return jsonb_build_object('ok', false, 'error', 'Sorry — this item just sold out.');
    end if;
    return jsonb_build_object('ok', false, 'error', format('Only %s %s left for sale.', v_available, v_listing.unit));
  end if;

  insert into public.reservations (
    id, listing_id, code, customer_name, customer_phone, quantity, unit_price, status, created_at, updated_at
  ) values (
    p_reservation_id, p_listing_id, p_code, trim(p_customer_name), nullif(trim(coalesce(p_customer_phone, '')), ''),
    p_quantity, v_listing.discounted_price, 'reserved', now(), now()
  );

  v_event_id := 'ev-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, ref_id, created_at)
  values (
    v_event_id, p_listing_id, 'reserved', 'sale', p_quantity,
    format('%s reserved %s', trim(p_customer_name), p_quantity),
    trim(p_customer_name), p_reservation_id, now()
  );

  return jsonb_build_object('ok', true, 'reservation_id', p_reservation_id);
end;
$$;

create or replace function public.sp_update_reservation_status(
  p_listing_id text,
  p_reservation_id text,
  p_to_status text,
  p_actor text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_res public.reservations%rowtype;
  v_event_id text;
  v_note text;
  v_ev_type text;
begin
  if p_to_status not in ('completed', 'cancelled') then
    return jsonb_build_object('ok', false, 'error', 'Invalid reservation status transition.');
  end if;

  select * into v_res
    from public.reservations
    where id = p_reservation_id and listing_id = p_listing_id
    for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'This reservation could not be found.');
  end if;

  if v_res.status <> 'reserved' then
    return jsonb_build_object('ok', false, 'error', 'Only open reservations can be updated.');
  end if;

  update public.reservations
    set status = p_to_status, updated_at = now()
    where id = p_reservation_id;

  if p_to_status = 'completed' then
    v_ev_type := 'sale_collected';
    v_note := format('%s collected %s and paid at pickup', v_res.customer_name, v_res.quantity);
  else
    v_ev_type := 'reservation_cancelled';
    v_note := format('Reservation cancelled — %s returned to sale', v_res.quantity);
  end if;

  v_event_id := 'ev-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, ref_id, created_at)
  values (v_event_id, p_listing_id, v_ev_type, 'sale', v_res.quantity, v_note, p_actor, p_reservation_id, now());

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.sp_create_claim(
  p_listing_id text,
  p_claim_id text,
  p_ngo_id text,
  p_quantity integer,
  p_status text,
  p_score integer,
  p_note text,
  p_actor text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_listing public.listings%rowtype;
  v_ngo public.ngos%rowtype;
  v_committed integer;
  v_available integer;
  v_has_open boolean;
  v_event_id text;
  v_note text;
begin
  if p_status not in ('offered', 'accepted') then
    return jsonb_build_object('ok', false, 'error', 'Invalid initial claim status.');
  end if;
  if p_quantity is null or p_quantity <= 0 then
    return jsonb_build_object('ok', false, 'error', 'Choose a whole quantity above zero.');
  end if;

  select * into v_listing
    from public.listings
    where id = p_listing_id
    for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'This listing could not be found.');
  end if;

  select * into v_ngo from public.ngos where id = p_ngo_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Choose an organization.');
  end if;

  if v_listing.draft or v_listing.cancelled_at is not null or v_listing.donation_quantity <= 0 or v_listing.expires_at <= now() then
    if v_listing.expires_at <= now() then
      return jsonb_build_object('ok', false, 'error', 'This batch has passed its safe collection time.');
    end if;
    return jsonb_build_object('ok', false, 'error', 'This batch has no open donation allocation.');
  end if;

  select exists(
    select 1 from public.donation_claims
    where listing_id = p_listing_id
      and ngo_id = p_ngo_id
      and status in ('offered', 'accepted', 'picked_up')
  ) into v_has_open;

  if v_has_open then
    return jsonb_build_object('ok', false, 'error', format('%s already has an open claim on this batch.', v_ngo.name));
  end if;

  select coalesce(sum(quantity), 0)
    into v_committed
    from public.donation_claims
    where listing_id = p_listing_id
      and status in ('offered', 'accepted', 'picked_up', 'received');

  v_available := greatest(0, v_listing.donation_quantity - v_committed);
  if p_quantity > v_available then
    if v_available = 0 then
      return jsonb_build_object('ok', false, 'error', 'The donation allocation is fully claimed.');
    end if;
    return jsonb_build_object('ok', false, 'error', format('Only %s %s left in the donation allocation.', v_available, v_listing.unit));
  end if;

  insert into public.donation_claims (
    id, listing_id, ngo_id, quantity, status, match_score, created_at, updated_at
  ) values (
    p_claim_id, p_listing_id, p_ngo_id, p_quantity, p_status, p_score, now(), now()
  );

  if p_note is not null and length(trim(p_note)) > 0 then
    v_note := p_note;
  elsif p_status = 'offered' then
    v_note := format('Offered %s to %s%s', p_quantity, v_ngo.name, case when p_score is not null then format(' via rescue coordinator (score %s)', p_score) else '' end);
  else
    v_note := format('%s accepted %s', v_ngo.name, p_quantity);
  end if;

  v_event_id := 'ev-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, ref_id, created_at)
  values (
    v_event_id,
    p_listing_id,
    p_status,
    'donation',
    p_quantity,
    v_note,
    case when p_status = 'offered' then p_actor else v_ngo.name end,
    p_claim_id,
    now()
  );

  return jsonb_build_object('ok', true, 'claim_id', p_claim_id);
end;
$$;

create or replace function public.sp_update_claim_status(
  p_listing_id text,
  p_claim_id text,
  p_to_status text,
  p_received_quantity integer,
  p_actor text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_listing public.listings%rowtype;
  v_claim public.donation_claims%rowtype;
  v_ngo_name text;
  v_valid boolean := false;
  v_received integer;
  v_note text;
  v_event_id text;
begin
  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'This listing could not be found.');
  end if;

  select * into v_claim from public.donation_claims where id = p_claim_id and listing_id = p_listing_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'This claim could not be found.');
  end if;

  v_valid := (v_claim.status = 'offered' and p_to_status in ('accepted', 'declined'))
          or (v_claim.status = 'accepted' and p_to_status in ('picked_up', 'released'))
          or (v_claim.status = 'picked_up' and p_to_status = 'received');

  if not v_valid then
    return jsonb_build_object('ok', false, 'error', format('Cannot transition claim from %s to %s.', v_claim.status, p_to_status));
  end if;

  if p_to_status = 'accepted' and v_listing.cancelled_at is not null then
    return jsonb_build_object('ok', false, 'error', 'This listing was cancelled.');
  end if;
  if p_to_status = 'accepted' and v_listing.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'This batch has passed its safe collection time.');
  end if;

  if p_to_status = 'received' then
    v_received := coalesce(p_received_quantity, v_claim.quantity);
    if v_received < 0 or v_received > v_claim.quantity then
      return jsonb_build_object('ok', false, 'error', format('Received quantity must be a whole number between 0 and %s.', v_claim.quantity));
    end if;
  else
    v_received := v_claim.received_quantity;
  end if;

  select coalesce(name, 'The organization') into v_ngo_name from public.ngos where id = v_claim.ngo_id;

  update public.donation_claims
    set status = p_to_status,
        received_quantity = v_received,
        updated_at = now()
    where id = p_claim_id;

  v_note := case p_to_status
    when 'accepted' then format('%s accepted %s', v_ngo_name, v_claim.quantity)
    when 'declined' then format('%s declined — %s returned to donation pool', v_ngo_name, v_claim.quantity)
    when 'picked_up' then format('Pickup confirmed by %s', v_ngo_name)
    when 'received' then
      case when v_received < v_claim.quantity
        then format('%s confirmed receipt of %s of %s (%s short)', v_ngo_name, v_received, v_claim.quantity, v_claim.quantity - v_received)
        else format('%s confirmed receipt of %s', v_ngo_name, v_claim.quantity)
      end
    when 'released' then format('Claim by %s released — %s returned to donation pool', v_ngo_name, v_claim.quantity)
    else ''
  end;

  v_event_id := 'ev-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, ref_id, created_at)
  values (
    v_event_id,
    p_listing_id,
    p_to_status,
    'donation',
    case when p_to_status = 'received' then v_received else v_claim.quantity end,
    v_note,
    case when p_to_status = 'released' then p_actor else v_ngo_name end,
    p_claim_id,
    now()
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.sp_cancel_listing(
  p_listing_id text,
  p_reason text,
  p_actor text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_listing public.listings%rowtype;
  v_has_in_transit boolean;
  v_r public.reservations%rowtype;
  v_c record;
  v_event_id text;
begin
  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'This listing could not be found.');
  end if;
  if v_listing.cancelled_at is not null then
    return jsonb_build_object('ok', false, 'error', 'This listing is already cancelled.');
  end if;

  select exists(
    select 1 from public.donation_claims
    where listing_id = p_listing_id and status = 'picked_up'
  ) into v_has_in_transit;

  if v_has_in_transit then
    return jsonb_build_object('ok', false, 'error', 'Food from this batch is already in transit to an NGO. Confirm receipt before cancelling.');
  end if;

  for v_r in
    select * from public.reservations where listing_id = p_listing_id and status = 'reserved'
  loop
    update public.reservations set status = 'cancelled', updated_at = now() where id = v_r.id;
    v_event_id := 'ev-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
    insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, ref_id, created_at)
    values (v_event_id, p_listing_id, 'reservation_cancelled', 'sale', v_r.quantity, format('%s''s reservation released', v_r.customer_name), p_actor, v_r.id, now());
  end loop;

  for v_c in
    select c.*, coalesce(n.name, 'the organization') as ngo_name
    from public.donation_claims c
    left join public.ngos n on n.id = c.ngo_id
    where c.listing_id = p_listing_id and c.status in ('offered', 'accepted')
  loop
    update public.donation_claims
      set status = case when v_c.status = 'offered' then 'declined' else 'released' end,
          updated_at = now()
      where id = v_c.id;
    v_event_id := 'ev-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
    insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, ref_id, created_at)
    values (v_event_id, p_listing_id, 'released', 'donation', v_c.quantity, format('Claim by %s released', v_c.ngo_name), p_actor, v_c.id, now());
  end loop;

  update public.listings set cancelled_at = now() where id = p_listing_id;

  v_event_id := 'ev-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  insert into public.listing_events (id, listing_id, type, channel, note, actor, created_at)
  values (
    v_event_id,
    p_listing_id,
    'cancelled',
    'batch',
    case when trim(coalesce(p_reason, '')) <> '' then format('Cancelled: %s', trim(p_reason)) else 'Listing cancelled' end,
    p_actor,
    now()
  );

  return jsonb_build_object('ok', true);
end;
$$;
