-- SharePlate AI — Sample seed data (7 fictional NGOs + 7 donors + 14 surplus batches)
-- Safe to re-run: resets demo rows and re-seeds timestamps relative to NOW().

begin;

truncate table
  public.listing_events,
  public.donation_claims,
  public.reservations,
  public.listings,
  public.profiles,
  public.ngos,
  public.organizations
restart identity cascade;

-- ---------------------------------------------------------------------------
-- Organizations (donors)
-- ---------------------------------------------------------------------------
insert into public.organizations (id, name, type, address, area, lat, lng, contact_name, contact_phone, contact_email, owned_by_demo_user)
values
  ('donor-copper-pot', 'Copper Pot Kitchen', 'restaurant', '418 Hayes St', 'Hayes Valley', 37.7766, -122.4247, 'Jordan Ellis', '(415) 555-0142', 'jordan@copperpot.demo', true),
  ('donor-saffron', 'Saffron Table Catering', 'caterer', '655 Folsom St', 'SoMa', 37.7835, -122.3986, 'Imran Qureshi', '(415) 555-0181', null, false),
  ('donor-morning-rise', 'Morning Rise Bakery', 'bakery', '3901 24th St', 'Noe Valley', 37.7515, -122.4316, 'Elise Martin', '(415) 555-0134', 'elise@morningrise.demo', false),
  ('donor-spice-route', 'Spice Route Kitchen', 'restaurant', '2290 3rd St', 'Dogpatch', 37.7609, -122.3884, 'Sameer Khan', '(415) 555-0170', null, false),
  ('donor-golden-wok', 'Golden Wok Catering', 'caterer', '4721 Mission St', 'Excelsior', 37.7228, -122.4359, 'Ana Ruiz', '(415) 555-0158', null, false),
  ('donor-bayside', 'Bayside Grand Hotel', 'hotel', '1 Embarcadero Ctr', 'Financial District', 37.7946, -122.3999, 'Claire Dubois', '(415) 555-0112', null, false),
  ('donor-fern-fig', 'Fern & Fig Café', 'cafe', '1890 Fillmore St', 'Pacific Heights', 37.7869, -122.4336, 'Noah Bennett', '(415) 555-0147', null, false);

-- ---------------------------------------------------------------------------
-- Demo profile & preferences
-- ---------------------------------------------------------------------------
insert into public.profiles (id, organization_id, role, job_title, name, email, phone)
values (
  'demo-user',
  'donor-copper-pot',
  'business',
  'Operations Lead',
  'Jordan Ellis',
  'jordan@copperpot.demo',
  '(415) 555-0142'
);

-- ---------------------------------------------------------------------------
-- 7 fictional NGOs
-- ---------------------------------------------------------------------------
insert into public.ngos (
  id, name, initials, type, area, address, lat, lng, mission, accepted_categories,
  daily_capacity_meals, committed_meals, cold_storage, has_vehicle, response_minutes,
  verification_status, verified_at, verification_note,
  contact_name, contact_email, contact_phone, people_served_weekly, hours, accent
) values
  ('ngo-mission-harvest', 'Mission Harvest Pantry', 'MH', 'food_bank', 'Mission District', '2150 Folsom St', 37.7612, -122.4149,
   'A neighborhood food bank distributing groceries and hot meals to 1,200 families every week.',
   array['prepared_meals','bakery','produce','dairy','pantry'], 600, 210, true, true, 25,
   'verified', '2026-09-14', 'Demo review: documents and food-safety certificate on file.',
   'Rosa Delgado', 'intake@missionharvest.demo', '(415) 555-0118', 1200, 'Mon–Sat · 8:00–19:00', '#16845B'),

  ('ngo-bayview-table', 'Bayview Community Table', 'BC', 'community_kitchen', 'Bayview', '1601 Newcomb Ave', 37.7337, -122.3902,
   'Serves free community dinners five nights a week and runs a youth culinary training program.',
   array['prepared_meals','produce','pantry','bakery'], 320, 120, true, false, 45,
   'verified', '2026-08-02', 'Demo review: kitchen inspection record on file.',
   'Marcus Webb', 'kitchen@bayviewtable.demo', '(415) 555-0177', 640, 'Mon–Fri · 12:00–21:00', '#123D32'),

  ('ngo-haven-house', 'Haven House Shelter', 'HH', 'shelter', 'Tenderloin', '245 Eddy St', 37.7841, -122.4129,
   'Emergency shelter offering three daily meals and overnight beds for adults experiencing homelessness.',
   array['prepared_meals','bakery','dairy','beverages'], 180, 135, true, false, 30,
   'verified', '2026-10-21', 'Demo review: registration and storage audit on file.',
   'Priya Natarajan', 'meals@havenhouse.demo', '(415) 555-0193', 420, 'Open 24 hours', '#7A4B17'),

  ('ngo-sunset-youth', 'Sunset Youth Kitchen', 'SY', 'youth_program', 'Outer Sunset', '3820 Noriega St', 37.7535, -122.4979,
   'After-school meals and nutrition education for students and their families.',
   array['prepared_meals','bakery','produce','beverages'], 140, 35, false, true, 50,
   'pending', null, 'Demo review in progress: awaiting food-handling documentation.',
   'Daniel Ortiz', 'hello@sunsetyouth.demo', '(415) 555-0126', 260, 'Mon–Fri · 14:00–19:00', '#5E8FA3'),

  ('ngo-excelsior-aid', 'Excelsior Mutual Aid Collective', 'EM', 'mutual_aid', 'Excelsior', '4500 Mission St', 37.7246, -122.4335,
   'Volunteer-run grocery distribution and doorstep delivery for neighbors who cannot travel.',
   array['produce','pantry','bakery','dairy'], 260, 80, false, true, 40,
   'verified', '2026-07-11', 'Demo review: fiscal sponsor letter on file.',
   'Lena Huang', 'crew@excelsioraid.demo', '(415) 555-0165', 510, 'Tue–Sun · 9:00–18:00', '#B59466'),

  ('ngo-golden-years', 'Golden Years Senior Meals', 'GY', 'senior_services', 'Inner Richmond', '601 Clement St', 37.7829, -122.4648,
   'Delivers nutritious lunches to homebound seniors and hosts a daily community lunch.',
   array['prepared_meals','dairy','produce'], 120, 64, true, true, 60,
   'pending', null, 'Demo review in progress: site visit scheduled.',
   'Harold Kim', 'lunch@goldenyears.demo', '(415) 555-0109', 300, 'Mon–Sat · 9:00–15:00', '#E9A23B'),

  ('ngo-soma-night', 'SoMa Night Kitchen', 'SN', 'community_kitchen', 'SoMa', '980 Howard St', 37.7801, -122.4059,
   'Late-evening hot meals for night-shift workers and unhoused neighbors.',
   array['prepared_meals','bakery','pantry'], 220, 205, true, false, 20,
   'unverified', null, 'Not yet reviewed in this demo.',
   'Theo Grant', 'night@somakitchen.demo', '(415) 555-0150', 380, 'Daily · 18:00–02:00', '#D95C52');

-- ---------------------------------------------------------------------------
-- 14 surplus batches (timestamps relative to NOW() so urgent batches stay live)
-- ---------------------------------------------------------------------------
insert into public.listings (
  id, organization_id, title, category, description, mode,
  quantity, sale_quantity, donation_quantity, unit,
  original_price, discounted_price, pickup_deadline,
  prepared_at, expires_at, storage,
  pickup_address, pickup_area, pickup_instructions, pickup_lat, pickup_lng,
  donor_name, donor_type, donor_contact_name, donor_contact_phone, donor_contact_email,
  photo_url, draft, cancelled_at, safety_declared_at, owned_by_current_user, created_at
) values
  ('DN-1042', 'donor-copper-pot', 'Roasted vegetable lasagna', 'prepared_meals',
   'Two full hotel pans from tonight''s prep, sealed and labelled. Vegetarian, contains dairy and gluten.',
   'split', 40, 24, 16, 'portions', 1200, 550, now() + interval '2 hours',
   now() - interval '2 hours', now() + interval '2 hours 31 minutes', 'refrigerated',
   '418 Hayes St', 'Hayes Valley', 'Rear service door on Linden St. Ring the bell.', 37.7766, -122.4247,
   'Copper Pot Kitchen', 'restaurant', 'Jordan Ellis', '(415) 555-0142', 'jordan@copperpot.demo',
   '/food/lasagna.jpg', false, null, now() - interval '48 minutes', true, now() - interval '48 minutes'),

  ('DN-1041', 'donor-saffron', 'Chicken tikka & saffron rice', 'prepared_meals',
   'Leftover catering trays from a corporate lunch. Kept in hot holding since service ended.',
   'donate', 6, 0, 6, 'trays', null, null, null,
   now() - interval '4 hours', now() + interval '1 hour 43 minutes', 'hot',
   '655 Folsom St', 'SoMa', 'Loading dock B, ask for the events team.', 37.7835, -122.3986,
   'Saffron Table Catering', 'caterer', 'Imran Qureshi', '(415) 555-0181', null,
   '/food/chicken-tikka-rice.jpg', false, null, now() - interval '72 minutes', false, now() - interval '72 minutes'),

  ('DN-1040', 'donor-morning-rise', 'Sourdough & seeded loaves', 'bakery',
   'End-of-day bread from the morning bake. Mixed sourdough, rye and seeded loaves.',
   'split', 60, 40, 20, 'items', 450, 180, now() + interval '6 hours',
   now() - interval '9 hours', now() + interval '6 hours 37 minutes', 'ambient',
   '3901 24th St', 'Noe Valley', null, 37.7515, -122.4316,
   'Morning Rise Bakery', 'bakery', 'Elise Martin', '(415) 555-0134', 'elise@morningrise.demo',
   '/food/sourdough.jpg', false, null, now() - interval '150 minutes', false, now() - interval '150 minutes'),

  ('DN-1039', 'donor-spice-route', 'Chicken biryani trays', 'prepared_meals',
   'Dum-cooked chicken biryani from the lunch service, portioned into sealed trays with raita on the side.',
   'donate', 30, 0, 30, 'portions', null, null, null,
   now() - interval '2 hours', now() + interval '3 hours 37 minutes', 'refrigerated',
   '2290 3rd St', 'Dogpatch', null, 37.7609, -122.3884,
   'Spice Route Kitchen', 'restaurant', 'Sameer Khan', '(415) 555-0170', null,
   '/food/biryani.jpg', false, null, now() - interval '1 hour', false, now() - interval '1 hour'),

  ('DN-1038', 'donor-spice-route', 'Chicken karahi with naan', 'prepared_meals',
   'Tomato-ginger chicken karahi from tonight''s prep, packed with two fresh naan per portion. Contains dairy and gluten.',
   'split', 50, 30, 20, 'portions', 1100, 480, now() + interval '6 hours',
   now() - interval '5 hours', now() + interval '8 hours 7 minutes', 'refrigerated',
   '2290 3rd St', 'Dogpatch', null, 37.7609, -122.3884,
   'Spice Route Kitchen', 'restaurant', 'Sameer Khan', '(415) 555-0170', null,
   '/food/karahi.jpg', false, null, now() - interval '4 hours', false, now() - interval '4 hours'),

  ('DN-1037', 'donor-golden-wok', 'Vegetable fried rice', 'prepared_meals',
   'Wok-tossed vegetable fried rice left over from a corporate catering order. Vegan, packed in sealed containers.',
   'donate', 60, 0, 60, 'portions', null, null, null,
   now() - interval '3 hours', now() + interval '9 hours 7 minutes', 'refrigerated',
   '4721 Mission St', 'Excelsior', null, 37.7228, -122.4359,
   'Golden Wok Catering', 'caterer', 'Ana Ruiz', '(415) 555-0158', null,
   '/food/fried-rice.jpg', false, null, now() - interval '2 hours', false, now() - interval '2 hours'),

  ('DN-1036', 'donor-copper-pot', 'Conference lunch boxes', 'prepared_meals',
   'Boxed grain bowls with roasted chicken or tofu. Individually sealed with ingredient labels.',
   'split', 100, 60, 40, 'portions', 900, 400, now() + interval '3 hours 30 minutes',
   now() - interval '6 hours', now() + interval '4 hours 7 minutes', 'refrigerated',
   '418 Hayes St', 'Hayes Valley', null, 37.7766, -122.4247,
   'Copper Pot Kitchen', 'restaurant', 'Jordan Ellis', '(415) 555-0142', 'jordan@copperpot.demo',
   '/food/lunch-boxes.jpg', false, null, now() - interval '210 minutes', true, now() - interval '210 minutes'),

  ('DN-1035', 'donor-bayside', 'Club sandwich platters', 'prepared_meals',
   'Breakfast-buffet club sandwiches, wrapped and labelled. Contains egg, dairy and gluten.',
   'donate', 120, 0, 120, 'items', null, null, null,
   now() - interval '7 hours', now() + interval '8 hours 7 minutes', 'refrigerated',
   '1 Embarcadero Ctr', 'Financial District', null, 37.7946, -122.3999,
   'Bayside Grand Hotel', 'hotel', 'Claire Dubois', '(415) 555-0112', null,
   '/food/sandwiches.jpg', false, null, now() - interval '6 hours', false, now() - interval '6 hours'),

  ('DN-1034', 'donor-copper-pot', 'Breakfast pastries', 'bakery',
   'Croissants, muffins and scones from this morning''s counter. Boxed and ready.',
   'split', 45, 30, 15, 'items', 380, 150, now() + interval '4 hours 30 minutes',
   now() - interval '10 hours', now() + interval '5 hours 7 minutes', 'ambient',
   '418 Hayes St', 'Hayes Valley', null, 37.7766, -122.4247,
   'Copper Pot Kitchen', 'restaurant', 'Jordan Ellis', '(415) 555-0142', 'jordan@copperpot.demo',
   '/food/pastries.jpg', false, null, now() - interval '270 minutes', true, now() - interval '270 minutes'),

  ('DN-1033', 'donor-copper-pot', 'Vegetable curry & dal', 'prepared_meals',
   'Batch-cooked vegan curry and lentil dal in sealed deli containers.',
   'donate', 55, 0, 55, 'meals', null, null, null,
   now() - interval '11 hours', now() + interval '14 hours 7 minutes', 'refrigerated',
   '418 Hayes St', 'Hayes Valley', null, 37.7766, -122.4247,
   'Copper Pot Kitchen', 'restaurant', 'Jordan Ellis', '(415) 555-0142', 'jordan@copperpot.demo',
   '/food/curry-dal.jpg', false, null, now() - interval '9 hours', true, now() - interval '9 hours'),

  ('DN-1032', 'donor-morning-rise', 'Bagels & dinner rolls', 'bakery',
   'Day-old bagels and rolls, bagged by the half dozen.',
   'sell', 36, 36, 0, 'items', 200, 80, now() - interval '20 hours',
   null, now() + interval '8 hours 7 minutes', 'ambient',
   '3901 24th St', 'Noe Valley', null, 37.7515, -122.4316,
   'Morning Rise Bakery', 'bakery', 'Elise Martin', '(415) 555-0134', 'elise@morningrise.demo',
   '/food/bagels.jpg', false, null, null, false, now() - interval '28 hours'),

  ('DN-1031', 'donor-fern-fig', 'Cold-pressed juices', 'beverages',
   'Assorted bottled juices nearing their sell-by date.',
   'sell', 36, 36, 0, 'items', 650, 300, now() + interval '9 hours 30 minutes',
   null, now() + interval '10 hours 7 minutes', 'refrigerated',
   '1890 Fillmore St', 'Pacific Heights', null, 37.7869, -122.4336,
   'Fern & Fig Café', 'cafe', 'Noah Bennett', '(415) 555-0147', null,
   '/food/juices.jpg', false, now() - interval '8 hours', null, false, now() - interval '10 hours'),

  ('DN-1030', 'donor-fern-fig', 'Fruit salad cups', 'produce',
   'Pre-cut seasonal fruit in sealed cups from the morning grab-and-go fridge.',
   'sell', 24, 24, 0, 'items', 420, 190, now() - interval '90 minutes',
   null, now() - interval '53 minutes', 'refrigerated',
   '1890 Fillmore St', 'Pacific Heights', null, 37.7869, -122.4336,
   'Fern & Fig Café', 'cafe', 'Noah Bennett', '(415) 555-0147', null,
   '/food/fruit-salad.jpg', false, null, null, false, now() - interval '12 hours'),

  ('DN-1029', 'donor-copper-pot', 'Paneer tikka wraps', 'prepared_meals',
   'Grilled paneer wraps with mint chutney, wrapped and labelled. Vegetarian, contains dairy and gluten.',
   'split', 30, 18, 12, 'portions', 850, 380, now() + interval '5 hours',
   now() - interval '1 hour', now() + interval '6 hours 7 minutes', 'refrigerated',
   '418 Hayes St', 'Hayes Valley', null, 37.7766, -122.4247,
   'Copper Pot Kitchen', 'restaurant', 'Jordan Ellis', '(415) 555-0142', 'jordan@copperpot.demo',
   '/food/paneer-wraps.jpg', true, null, now() - interval '18 minutes', true, now() - interval '18 minutes');

-- ---------------------------------------------------------------------------
-- Reservations
-- ---------------------------------------------------------------------------
insert into public.reservations (id, listing_id, code, customer_name, quantity, unit_price, status, created_at, updated_at)
values
  ('DN-1042-r0', 'DN-1042', 'SP-K4M7', 'Ayesha Khan', 4, 550, 'reserved', now() - interval '36 minutes', now() - interval '36 minutes'),
  ('DN-1042-r1', 'DN-1042', 'SP-N9B2', 'Daniel Reyes', 3, 550, 'reserved', now() - interval '24 minutes', now() - interval '24 minutes'),
  ('DN-1042-r2', 'DN-1042', 'SP-R3Q8', 'Mei Lin', 2, 550, 'completed', now() - interval '42 minutes', now() - interval '12 minutes'),

  ('DN-1040-r0', 'DN-1040', 'SP-C8D4', 'Omar Siddiqui', 6, 180, 'completed', now() - interval '132 minutes', now() - interval '90 minutes'),
  ('DN-1040-r1', 'DN-1040', 'SP-F2S5', 'Priya Shah', 4, 180, 'reserved', now() - interval '84 minutes', now() - interval '84 minutes'),
  ('DN-1040-r2', 'DN-1040', 'SP-J6F9', 'Lucas Moreau', 4, 180, 'reserved', now() - interval '54 minutes', now() - interval '54 minutes'),
  ('DN-1040-r3', 'DN-1040', 'SP-M1V3', 'Hana Sato', 3, 180, 'cancelled', now() - interval '120 minutes', now() - interval '108 minutes'),

  ('DN-1038-r0', 'DN-1038', 'SP-W7H2', 'Grace Okafor', 5, 480, 'reserved', now() - interval '192 minutes', now() - interval '192 minutes'),
  ('DN-1038-r1', 'DN-1038', 'SP-Z5X6', 'Bilal Ahmed', 8, 480, 'completed', now() - interval '270 minutes', now() - interval '216 minutes'),

  ('DN-1036-r0', 'DN-1036', 'SP-P4J1', 'Sana Malik', 10, 400, 'reserved', now() - interval '144 minutes', now() - interval '144 minutes'),

  ('DN-1034-r0', 'DN-1034', 'SP-H2P9', 'Zara Hussain', 6, 150, 'completed', now() - interval '252 minutes', now() - interval '204 minutes'),
  ('DN-1034-r1', 'DN-1034', 'SP-L8D5', 'Tom Becker', 8, 150, 'completed', now() - interval '240 minutes', now() - interval '168 minutes'),
  ('DN-1034-r2', 'DN-1034', 'SP-Q3T2', 'Fatima Noor', 4, 150, 'completed', now() - interval '216 minutes', now() - interval '126 minutes'),
  ('DN-1034-r3', 'DN-1034', 'SP-U9E8', 'Kenji Watanabe', 6, 150, 'reserved', now() - interval '72 minutes', now() - interval '72 minutes'),

  ('DN-1032-r0', 'DN-1032', 'SP-A5N3', 'Ali Raza', 12, 80, 'completed', now() - interval '27 hours', now() - interval '25 hours 30 minutes'),
  ('DN-1032-r1', 'DN-1032', 'SP-E7C9', 'Emma Novak', 10, 80, 'completed', now() - interval '26 hours 30 minutes', now() - interval '24 hours 48 minutes'),
  ('DN-1032-r2', 'DN-1032', 'SP-H1T5', 'Ravi Menon', 8, 80, 'completed', now() - interval '25 hours', now() - interval '23 hours'),
  ('DN-1032-r3', 'DN-1032', 'SP-L6F1', 'Nadia Farooq', 6, 80, 'completed', now() - interval '24 hours', now() - interval '21 hours'),

  ('DN-1031-r0', 'DN-1031', 'SP-Y2R7', 'Iqra Javed', 4, 300, 'cancelled', now() - interval '9 hours 30 minutes', now() - interval '8 hours');

-- ---------------------------------------------------------------------------
-- NGO donation claims
-- ---------------------------------------------------------------------------
insert into public.donation_claims (id, listing_id, ngo_id, quantity, status, received_quantity, match_score, created_at, updated_at)
values
  ('DN-1040-c0', 'DN-1040', 'ngo-mission-harvest', 12, 'accepted', null, null, now() - interval '114 minutes', now() - interval '114 minutes'),
  ('DN-1038-c0', 'DN-1038', 'ngo-golden-years', 10, 'declined', null, null, now() - interval '264 minutes', now() - interval '246 minutes'),
  ('DN-1038-c1', 'DN-1038', 'ngo-bayview-table', 12, 'accepted', null, 84, now() - interval '4 hours', now() - interval '222 minutes'),
  ('DN-1036-c0', 'DN-1036', 'ngo-mission-harvest', 15, 'accepted', null, 91, now() - interval '186 minutes', now() - interval '174 minutes'),
  ('DN-1035-c0', 'DN-1035', 'ngo-mission-harvest', 120, 'accepted', null, null, now() - interval '312 minutes', now() - interval '312 minutes'),
  ('DN-1034-c0', 'DN-1034', 'ngo-haven-house', 15, 'picked_up', null, null, now() - interval '4 hours', now() - interval '36 minutes'),
  ('DN-1033-c0', 'DN-1033', 'ngo-bayview-table', 55, 'received', 55, null, now() - interval '516 minutes', now() - interval '408 minutes');

-- ---------------------------------------------------------------------------
-- Traceable listing events
-- ---------------------------------------------------------------------------
insert into public.listing_events (id, listing_id, type, channel, quantity, note, actor, ref_id, created_at)
values
  ('DN-1042-ev0', 'DN-1042', 'listed', 'batch', 40, 'Listed by Copper Pot Kitchen', 'Jordan Ellis', null, now() - interval '48 minutes'),
  ('DN-1042-ev1', 'DN-1042', 'sale_collected', 'sale', 2, 'Mei Lin collected 2 and paid at pickup', 'Jordan Ellis', 'DN-1042-r2', now() - interval '12 minutes'),
  ('DN-1042-ev2', 'DN-1042', 'reserved', 'sale', 2, 'Mei Lin reserved 2', 'Mei Lin', 'DN-1042-r2', now() - interval '42 minutes'),
  ('DN-1042-ev3', 'DN-1042', 'reserved', 'sale', 4, 'Ayesha Khan reserved 4', 'Ayesha Khan', 'DN-1042-r0', now() - interval '36 minutes'),
  ('DN-1042-ev4', 'DN-1042', 'reserved', 'sale', 3, 'Daniel Reyes reserved 3', 'Daniel Reyes', 'DN-1042-r1', now() - interval '24 minutes'),

  ('DN-1041-ev0', 'DN-1041', 'listed', 'batch', 6, 'Listed by Saffron Table Catering', 'Imran Qureshi', null, now() - interval '72 minutes'),

  ('DN-1040-ev0', 'DN-1040', 'listed', 'batch', 60, 'Listed by Morning Rise Bakery', 'Elise Martin', null, now() - interval '150 minutes'),
  ('DN-1040-ev1', 'DN-1040', 'reserved', 'sale', 6, 'Omar Siddiqui reserved 6', 'Omar Siddiqui', 'DN-1040-r0', now() - interval '132 minutes'),
  ('DN-1040-ev2', 'DN-1040', 'reserved', 'sale', 3, 'Hana Sato reserved 3', 'Hana Sato', 'DN-1040-r3', now() - interval '120 minutes'),
  ('DN-1040-ev3', 'DN-1040', 'accepted', 'donation', 12, 'Mission Harvest Pantry accepted 12', 'Mission Harvest Pantry', 'DN-1040-c0', now() - interval '114 minutes'),
  ('DN-1040-ev4', 'DN-1040', 'reservation_cancelled', 'sale', 3, 'Reservation cancelled — 3 returned to sale', 'Hana Sato', 'DN-1040-r3', now() - interval '108 minutes'),
  ('DN-1040-ev5', 'DN-1040', 'sale_collected', 'sale', 6, 'Omar Siddiqui collected 6 and paid at pickup', 'Elise Martin', 'DN-1040-r0', now() - interval '90 minutes'),
  ('DN-1040-ev6', 'DN-1040', 'reserved', 'sale', 4, 'Priya Shah reserved 4', 'Priya Shah', 'DN-1040-r1', now() - interval '84 minutes'),
  ('DN-1040-ev7', 'DN-1040', 'reserved', 'sale', 4, 'Lucas Moreau reserved 4', 'Lucas Moreau', 'DN-1040-r2', now() - interval '54 minutes'),

  ('DN-1039-ev0', 'DN-1039', 'listed', 'batch', 30, 'Listed by Spice Route Kitchen', 'Sameer Khan', null, now() - interval '60 minutes'),

  ('DN-1038-ev0', 'DN-1038', 'listed', 'batch', 50, 'Listed by Spice Route Kitchen', 'Sameer Khan', null, now() - interval '240 minutes'),
  ('DN-1038-ev1', 'DN-1038', 'reserved', 'sale', 8, 'Bilal Ahmed reserved 8', 'Bilal Ahmed', 'DN-1038-r1', now() - interval '270 minutes'),
  ('DN-1038-ev2', 'DN-1038', 'offered', 'donation', 10, 'Offered 10 to Golden Years Senior Meals', 'Sameer Khan', 'DN-1038-c0', now() - interval '264 minutes'),
  ('DN-1038-ev3', 'DN-1038', 'declined', 'donation', 10, 'Golden Years Senior Meals declined — 10 returned to donation pool', 'Golden Years Senior Meals', 'DN-1038-c0', now() - interval '246 minutes'),
  ('DN-1038-ev4', 'DN-1038', 'offered', 'donation', 12, 'Offered 12 to Bayview Community Table (match score 84)', 'Sameer Khan', 'DN-1038-c1', now() - interval '240 minutes'),
  ('DN-1038-ev5', 'DN-1038', 'accepted', 'donation', 12, 'Bayview Community Table accepted 12', 'Bayview Community Table', 'DN-1038-c1', now() - interval '222 minutes'),
  ('DN-1038-ev6', 'DN-1038', 'sale_collected', 'sale', 8, 'Bilal Ahmed collected 8 and paid at pickup', 'Sameer Khan', 'DN-1038-r1', now() - interval '216 minutes'),
  ('DN-1038-ev7', 'DN-1038', 'reserved', 'sale', 5, 'Grace Okafor reserved 5', 'Grace Okafor', 'DN-1038-r0', now() - interval '192 minutes'),

  ('DN-1037-ev0', 'DN-1037', 'listed', 'batch', 60, 'Listed by Golden Wok Catering', 'Ana Ruiz', null, now() - interval '120 minutes'),

  ('DN-1036-ev0', 'DN-1036', 'listed', 'batch', 100, 'Listed by Copper Pot Kitchen', 'Jordan Ellis', null, now() - interval '210 minutes'),
  ('DN-1036-ev1', 'DN-1036', 'offered', 'donation', 15, 'Offered 15 to Mission Harvest Pantry (match score 91)', 'Jordan Ellis', 'DN-1036-c0', now() - interval '186 minutes'),
  ('DN-1036-ev2', 'DN-1036', 'accepted', 'donation', 15, 'Mission Harvest Pantry accepted 15', 'Mission Harvest Pantry', 'DN-1036-c0', now() - interval '174 minutes'),
  ('DN-1036-ev3', 'DN-1036', 'reserved', 'sale', 10, 'Sana Malik reserved 10', 'Sana Malik', 'DN-1036-r0', now() - interval '144 minutes'),

  ('DN-1035-ev0', 'DN-1035', 'listed', 'batch', 120, 'Listed by Bayside Grand Hotel', 'Claire Dubois', null, now() - interval '360 minutes'),
  ('DN-1035-ev1', 'DN-1035', 'accepted', 'donation', 120, 'Mission Harvest Pantry accepted 120', 'Mission Harvest Pantry', 'DN-1035-c0', now() - interval '312 minutes'),

  ('DN-1034-ev0', 'DN-1034', 'listed', 'batch', 45, 'Listed by Copper Pot Kitchen', 'Jordan Ellis', null, now() - interval '270 minutes'),
  ('DN-1034-ev1', 'DN-1034', 'reserved', 'sale', 6, 'Zara Hussain reserved 6', 'Zara Hussain', 'DN-1034-r0', now() - interval '252 minutes'),
  ('DN-1034-ev2', 'DN-1034', 'reserved', 'sale', 8, 'Tom Becker reserved 8', 'Tom Becker', 'DN-1034-r1', now() - interval '240 minutes'),
  ('DN-1034-ev3', 'DN-1034', 'accepted', 'donation', 15, 'Haven House Shelter accepted 15', 'Haven House Shelter', 'DN-1034-c0', now() - interval '240 minutes'),
  ('DN-1034-ev4', 'DN-1034', 'reserved', 'sale', 4, 'Fatima Noor reserved 4', 'Fatima Noor', 'DN-1034-r2', now() - interval '216 minutes'),
  ('DN-1034-ev5', 'DN-1034', 'sale_collected', 'sale', 6, 'Zara Hussain collected 6 and paid at pickup', 'Jordan Ellis', 'DN-1034-r0', now() - interval '204 minutes'),
  ('DN-1034-ev6', 'DN-1034', 'sale_collected', 'sale', 8, 'Tom Becker collected 8 and paid at pickup', 'Jordan Ellis', 'DN-1034-r1', now() - interval '168 minutes'),
  ('DN-1034-ev7', 'DN-1034', 'sale_collected', 'sale', 4, 'Fatima Noor collected 4 and paid at pickup', 'Jordan Ellis', 'DN-1034-r2', now() - interval '126 minutes'),
  ('DN-1034-ev8', 'DN-1034', 'reserved', 'sale', 6, 'Kenji Watanabe reserved 6', 'Kenji Watanabe', 'DN-1034-r3', now() - interval '72 minutes'),
  ('DN-1034-ev9', 'DN-1034', 'picked_up', 'donation', 15, 'Pickup confirmed by Haven House Shelter', 'Haven House Shelter', 'DN-1034-c0', now() - interval '36 minutes'),

  ('DN-1033-ev0', 'DN-1033', 'listed', 'batch', 55, 'Listed by Copper Pot Kitchen', 'Jordan Ellis', null, now() - interval '540 minutes'),
  ('DN-1033-ev1', 'DN-1033', 'accepted', 'donation', 55, 'Bayview Community Table accepted 55', 'Bayview Community Table', 'DN-1033-c0', now() - interval '516 minutes'),
  ('DN-1033-ev2', 'DN-1033', 'picked_up', 'donation', 55, 'Pickup confirmed by Bayview Community Table', 'Bayview Community Table', 'DN-1033-c0', now() - interval '450 minutes'),
  ('DN-1033-ev3', 'DN-1033', 'received', 'donation', 55, 'Bayview Community Table confirmed receipt of 55', 'Bayview Community Table', 'DN-1033-c0', now() - interval '408 minutes'),

  ('DN-1032-ev0', 'DN-1032', 'listed', 'batch', 36, 'Listed by Morning Rise Bakery', 'Elise Martin', null, now() - interval '28 hours'),
  ('DN-1032-ev1', 'DN-1032', 'reserved', 'sale', 12, 'Ali Raza reserved 12', 'Ali Raza', 'DN-1032-r0', now() - interval '27 hours'),
  ('DN-1032-ev2', 'DN-1032', 'reserved', 'sale', 10, 'Emma Novak reserved 10', 'Emma Novak', 'DN-1032-r1', now() - interval '26 hours 30 minutes'),
  ('DN-1032-ev3', 'DN-1032', 'sale_collected', 'sale', 12, 'Ali Raza collected 12 and paid at pickup', 'Elise Martin', 'DN-1032-r0', now() - interval '25 hours 30 minutes'),
  ('DN-1032-ev4', 'DN-1032', 'reserved', 'sale', 8, 'Ravi Menon reserved 8', 'Ravi Menon', 'DN-1032-r2', now() - interval '25 hours'),
  ('DN-1032-ev5', 'DN-1032', 'sale_collected', 'sale', 10, 'Emma Novak collected 10 and paid at pickup', 'Elise Martin', 'DN-1032-r1', now() - interval '24 hours 48 minutes'),
  ('DN-1032-ev6', 'DN-1032', 'reserved', 'sale', 6, 'Nadia Farooq reserved 6', 'Nadia Farooq', 'DN-1032-r3', now() - interval '24 hours'),
  ('DN-1032-ev7', 'DN-1032', 'sale_collected', 'sale', 8, 'Ravi Menon collected 8 and paid at pickup', 'Elise Martin', 'DN-1032-r2', now() - interval '23 hours'),
  ('DN-1032-ev8', 'DN-1032', 'sale_collected', 'sale', 6, 'Nadia Farooq collected 6 and paid at pickup', 'Elise Martin', 'DN-1032-r3', now() - interval '21 hours'),

  ('DN-1031-ev0', 'DN-1031', 'listed', 'batch', 36, 'Listed by Fern & Fig Café', 'Noah Bennett', null, now() - interval '10 hours'),
  ('DN-1031-ev1', 'DN-1031', 'reserved', 'sale', 4, 'Iqra Javed reserved 4', 'Iqra Javed', 'DN-1031-r0', now() - interval '9 hours 30 minutes'),
  ('DN-1031-ev2', 'DN-1031', 'reservation_cancelled', 'sale', 4, 'Reservation cancelled — 4 returned to sale', 'Iqra Javed', 'DN-1031-r0', now() - interval '8 hours'),
  ('DN-1031-ev3', 'DN-1031', 'cancelled', 'batch', null, 'Withdrawn by business: sold through in store', 'Noah Bennett', null, now() - interval '8 hours'),

  ('DN-1030-ev0', 'DN-1030', 'listed', 'batch', 24, 'Listed by Fern & Fig Café', 'Noah Bennett', null, now() - interval '12 hours'),

  ('DN-1029-ev0', 'DN-1029', 'draft_saved', 'batch', null, 'Saved as draft', 'Jordan Ellis', null, now() - interval '18 minutes');

commit;
