/**
 * DEMO DATA — every organization, person, address and number in this file is
 * fictional and exists only to demonstrate the SharePlate AI workflow.
 *
 * Timestamps are generated relative to the moment the demo is seeded so the
 * experience always feels "live" (urgent donations stay urgent).
 */
import { EXTRA_NGOS, EXTRA_SPECS } from "./seed-extra";
import { DEFAULT_COMMISSION_RATE } from "./constants";
import { reservationCode } from "./inventory";
import type {
  DemoProfile,
  Donation,
  DonationClaim,
  FoodCategory,
  ListingMode,
  NGO,
  Preferences,
  Reservation,
  StatusEvent,
} from "./types";

const HOUR = 36e5;
const MIN = 6e4;

export const DEMO_PROFILE: DemoProfile = {
  name: "Hamza Tariq",
  role: "Operations Lead",
  email: "hamza@copperpot.pk",
  phone: "+92 300 4150142",
  organization: {
    id: "donor-copper-pot",
    name: "Copper Pot Kitchen",
    type: "restaurant",
    address: "24-B MM Alam Road",
    area: "Gulberg III",
    lat: 31.5102,
    lng: 74.3441,
  },
};

export const DEFAULT_PREFERENCES: Preferences = {
  notifications: {
    urgentAlerts: true,
    statusUpdates: true,
    matchSuggestions: true,
    weeklyDigest: false,
  },
  display: {
    reduceMotion: false,
    compactTables: false,
    use24HourTime: false,
  },
  business: {
    commissionRate: DEFAULT_COMMISSION_RATE,
  },
};

const BASE_NGOS: NGO[] = [
  {
    id: "ngo-mission-harvest",
    name: "Lahore Harvest Pantry",
    initials: "LH",
    type: "food_bank",
    area: "Model Town",
    address: "42 Bank Square Market, Block C",
    lat: 31.4839,
    lng: 74.3258,
    mission: "A Lahore food bank distributing groceries and hot meals to 1,200 families every week across central neighborhoods.",
    acceptedCategories: ["prepared_meals", "bakery", "produce", "dairy", "pantry"],
    dailyCapacityMeals: 600,
    committedMeals: 210,
    coldStorage: true,
    hasVehicle: true,
    responseMinutes: 25,
    verification: { status: "verified", reviewedOn: "2026-09-14", note: "Demo review: registration and food-safety certificate on file." },
    contact: { name: "Ayesha Siddiqui", email: "intake@lahoreharvest.demo", phone: "+92 301 4110118" },
    peopleServedWeekly: 1200,
    hours: "Mon–Sat · 8:00–19:00",
    accent: "#16845B",
  },
  {
    id: "ngo-bayview-table",
    name: "Garden Town Community Table",
    initials: "GT",
    type: "community_kitchen",
    area: "Garden Town",
    address: "18 Barkat Market Road",
    lat: 31.5008,
    lng: 74.3247,
    mission: "Serves free community dinners five nights a week and runs a culinary training program for local youth.",
    acceptedCategories: ["prepared_meals", "produce", "pantry", "bakery"],
    dailyCapacityMeals: 320,
    committedMeals: 120,
    coldStorage: true,
    hasVehicle: false,
    responseMinutes: 45,
    verification: { status: "verified", reviewedOn: "2026-08-02", note: "Demo review: kitchen inspection record on file." },
    contact: { name: "Bilal Mahmood", email: "kitchen@gardentowntable.demo", phone: "+92 321 4120177" },
    peopleServedWeekly: 640,
    hours: "Mon–Fri · 12:00–21:00",
    accent: "#123D32",
  },
  {
    id: "ngo-haven-house",
    name: "Ichhra Shelter & Dastarkhwan",
    initials: "IS",
    type: "shelter",
    area: "Ichhra",
    address: "105 Ferozepur Road",
    lat: 31.5311,
    lng: 74.3189,
    mission: "Emergency shelter offering three daily meals and overnight beds for daily-wage workers and families.",
    acceptedCategories: ["prepared_meals", "bakery", "dairy", "beverages"],
    dailyCapacityMeals: 180,
    committedMeals: 135,
    coldStorage: true,
    hasVehicle: false,
    responseMinutes: 30,
    verification: { status: "verified", reviewedOn: "2026-10-21", note: "Demo review: registration and storage audit on file." },
    contact: { name: "Zainab Raza", email: "meals@ichhrashelter.demo", phone: "+92 333 4130193" },
    peopleServedWeekly: 420,
    hours: "Open 24 hours",
    accent: "#7A4B17",
  },
  {
    id: "ngo-sunset-youth",
    name: "Johar Youth Kitchen",
    initials: "JY",
    type: "youth_program",
    area: "Johar Town",
    address: "84 Maulana Shaukat Ali Road, Block G1",
    lat: 31.4697,
    lng: 74.2728,
    mission: "After-school meals and nutrition support for students and families around Johar Town.",
    acceptedCategories: ["prepared_meals", "bakery", "produce", "beverages"],
    dailyCapacityMeals: 140,
    committedMeals: 35,
    coldStorage: false,
    hasVehicle: true,
    responseMinutes: 50,
    verification: { status: "pending", note: "Demo review in progress: awaiting food-handling documentation." },
    contact: { name: "Usman Farooq", email: "hello@joharyouth.demo", phone: "+92 302 4140126" },
    peopleServedWeekly: 260,
    hours: "Mon–Fri · 14:00–19:00",
    accent: "#5E8FA3",
  },
  {
    id: "ngo-excelsior-aid",
    name: "Data Darbar Mutual Aid",
    initials: "DD",
    type: "mutual_aid",
    area: "Data Darbar",
    address: "14 Lower Mall Road",
    lat: 31.582,
    lng: 74.3095,
    mission: "Volunteer-run ration distribution and doorstep meal delivery for elderly residents and low-income households.",
    acceptedCategories: ["produce", "pantry", "bakery", "dairy"],
    dailyCapacityMeals: 260,
    committedMeals: 80,
    coldStorage: false,
    hasVehicle: true,
    responseMinutes: 40,
    verification: { status: "verified", reviewedOn: "2026-07-11", note: "Demo review: welfare trust letter on file." },
    contact: { name: "Hina Qureshi", email: "crew@datadarbaraid.demo", phone: "+92 345 4150165" },
    peopleServedWeekly: 510,
    hours: "Tue–Sun · 9:00–18:00",
    accent: "#B59466",
  },
  {
    id: "ngo-golden-years",
    name: "Cavalry Senior Meals",
    initials: "CS",
    type: "senior_services",
    area: "Cavalry Ground",
    address: "31 Commercial Street, Cavalry Ground",
    lat: 31.4988,
    lng: 74.3665,
    mission: "Delivers nutritious lunches to homebound seniors and hosts a daily afternoon meal center.",
    acceptedCategories: ["prepared_meals", "dairy", "produce"],
    dailyCapacityMeals: 120,
    committedMeals: 64,
    coldStorage: true,
    hasVehicle: true,
    responseMinutes: 60,
    verification: { status: "pending", note: "Demo review in progress: site visit scheduled." },
    contact: { name: "Tariq Mehmood", email: "lunch@cavalryseniors.demo", phone: "+92 304 4160109" },
    peopleServedWeekly: 300,
    hours: "Mon–Sat · 9:00–15:00",
    accent: "#E9A23B",
  },
  {
    id: "ngo-soma-night",
    name: "Cantt Night Kitchen",
    initials: "CN",
    type: "community_kitchen",
    area: "Lahore Cantt",
    address: "9 Sarwar Road, Saddar",
    lat: 31.5315,
    lng: 74.3821,
    mission: "Late-evening hot meals for night-shift workers, hospital visitors, and unhoused neighbors.",
    acceptedCategories: ["prepared_meals", "bakery", "pantry"],
    dailyCapacityMeals: 220,
    committedMeals: 205,
    coldStorage: true,
    hasVehicle: false,
    responseMinutes: 20,
    verification: { status: "unverified", note: "Not yet reviewed in this demo." },
    contact: { name: "Saad Akram", email: "night@canttkitchen.demo", phone: "+92 312 4170150" },
    peopleServedWeekly: 380,
    hours: "Daily · 18:00–02:00",
    accent: "#D95C52",
  },
];

const OWN_DONOR = {
  id: DEMO_PROFILE.organization.id,
  name: DEMO_PROFILE.organization.name,
  type: DEMO_PROFILE.organization.type,
  contactName: DEMO_PROFILE.name,
  contactPhone: DEMO_PROFILE.phone,
  contactEmail: DEMO_PROFILE.email,
};

interface SeedReservation {
  customer: string;
  qty: number;
  status: Reservation["status"];
  /** Hours relative to seed time. */
  h: number;
  doneH?: number;
}

interface SeedClaim {
  ngoId: string;
  qty: number;
  status: DonationClaim["status"];
  /** When the offer was sent (matching demo). Omit for direct acceptance. */
  offeredH?: number;
  acceptedH?: number;
  pickedH?: number;
  receivedH?: number;
  declinedH?: number;
  receivedQty?: number;
  score?: number;
}

export interface SeedSpec {
  id: string;
  title: string;
  category: FoodCategory;
  description: string;
  mode: ListingMode;
  quantity: number;
  sale?: number;
  donation?: number;
  unit: Donation["unit"];
  storage: Donation["storage"];
  /** Price per unit in the demo currency. */
  price?: [original: number, discounted: number];
  /** Customer pickup deadline, hours relative to seed (defaults to expiry − 30 min). */
  pickupH?: number;
  /** Hours relative to seed time. */
  createdH: number;
  preparedH?: number;
  expiresH: number;
  pickup: Donation["pickup"];
  donor: Donation["donor"];
  reservations?: SeedReservation[];
  claims?: SeedClaim[];
  cancelledH?: number;
  cancelNote?: string;
  draft?: boolean;
  own?: boolean;
  /** Local photo in /public/food. */
  photo?: string;
}

const GULBERG = { address: "24-B MM Alam Road", area: "Gulberg III", lat: 31.5102, lng: 74.3441 };
const MORNING_RISE = { id: "donor-morning-rise", name: "Model Town Bakehouse", type: "bakery" as const, contactName: "Sana Tariq", contactPhone: "+92 300 4110134", contactEmail: "sana@modeltownbake.demo" };
const SPICE_ROUTE = { id: "donor-spice-route", name: "Spice Route Kitchen", type: "restaurant" as const, contactName: "Sameer Khan", contactPhone: "+92 321 4120170" };

const BASE_SPECS: SeedSpec[] = [
  {
    id: "DN-1042",
    photo: "/food/lasagna.jpg",
    title: "Roasted vegetable lasagna",
    category: "prepared_meals",
    description: "Two full hotel pans from tonight's prep, sealed and labelled. Vegetarian, contains dairy and gluten.",
    mode: "split",
    quantity: 40,
    sale: 24,
    donation: 16,
    unit: "portions",
    storage: "refrigerated",
    price: [1200, 550],
    pickupH: 2,
    createdH: -0.8,
    preparedH: -2,
    expiresH: 2.4,
    pickup: { ...GULBERG, instructions: "Rear service gate off Main Boulevard. Ring the bell." },
    donor: OWN_DONOR,
    reservations: [
      { customer: "Ayesha Khan", qty: 4, status: "reserved", h: -0.6 },
      { customer: "Daniel Reyes", qty: 3, status: "reserved", h: -0.4 },
      { customer: "Mei Lin", qty: 2, status: "completed", h: -0.7, doneH: -0.2 },
    ],
    own: true,
  },
  {
    id: "DN-1041",
    photo: "/food/chicken-tikka-rice.jpg",
    title: "Chicken tikka & saffron rice",
    category: "prepared_meals",
    description: "Leftover catering trays from a corporate lunch. Kept in hot holding since service ended.",
    mode: "donate",
    quantity: 6,
    unit: "trays",
    storage: "hot",
    createdH: -1.2,
    preparedH: -4,
    expiresH: 1.6,
    pickup: { address: "55 Shahrah-e-Quaid-e-Azam", area: "Mall Road", lat: 31.5546, lng: 74.3239, instructions: "Service entrance B, ask for the events team." },
    donor: { id: "donor-saffron", name: "Saffron Table Catering", type: "caterer", contactName: "Imran Qureshi", contactPhone: "+92 300 4130181" },
  },
  {
    id: "DN-1040",
    photo: "/food/sourdough.jpg",
    title: "Sourdough & seeded loaves",
    category: "bakery",
    description: "End-of-day bread from the morning bake. Mixed sourdough, rye and seeded loaves.",
    mode: "split",
    quantity: 60,
    sale: 40,
    donation: 20,
    unit: "items",
    storage: "ambient",
    price: [450, 180],
    createdH: -2.5,
    preparedH: -9,
    expiresH: 6.5,
    pickup: { address: "19 Link Road, Block C", area: "Model Town", lat: 31.4839, lng: 74.3258 },
    donor: MORNING_RISE,
    reservations: [
      { customer: "Omar Siddiqui", qty: 6, status: "completed", h: -2.2, doneH: -1.5 },
      { customer: "Priya Shah", qty: 4, status: "reserved", h: -1.4 },
      { customer: "Lucas Moreau", qty: 4, status: "reserved", h: -0.9 },
      { customer: "Hana Sato", qty: 3, status: "cancelled", h: -2, doneH: -1.8 },
    ],
    claims: [{ ngoId: "ngo-mission-harvest", qty: 12, status: "accepted", acceptedH: -1.9 }],
  },
  {
    id: "DN-1039",
    photo: "/food/biryani.jpg",
    title: "Chicken biryani trays",
    category: "prepared_meals",
    description: "Dum-cooked chicken biryani from the lunch service, portioned into sealed trays with raita on the side.",
    mode: "donate",
    quantity: 30,
    unit: "portions",
    storage: "refrigerated",
    createdH: -1,
    preparedH: -2,
    expiresH: 3.5,
    pickup: { address: "12 CCA, Phase 5", area: "DHA Phase 5", lat: 31.4638, lng: 74.4094 },
    donor: SPICE_ROUTE,
  },
  {
    id: "DN-1038",
    photo: "/food/karahi.jpg",
    title: "Chicken karahi with naan",
    category: "prepared_meals",
    description: "Tomato-ginger chicken karahi from tonight's prep, packed with two fresh naan per portion. Contains dairy and gluten.",
    mode: "split",
    quantity: 50,
    sale: 30,
    donation: 20,
    unit: "portions",
    storage: "refrigerated",
    price: [1100, 480],
    createdH: -4,
    preparedH: -5,
    expiresH: 8,
    pickupH: 6,
    pickup: { address: "12 CCA, Phase 5", area: "DHA Phase 5", lat: 31.4638, lng: 74.4094 },
    donor: SPICE_ROUTE,
    reservations: [
      { customer: "Grace Okafor", qty: 5, status: "reserved", h: -3.2 },
      { customer: "Bilal Ahmed", qty: 8, status: "completed", h: -4.5, doneH: -3.6 },
    ],
    claims: [
      { ngoId: "ngo-golden-years", qty: 10, status: "declined", offeredH: -4.4, declinedH: -4.1 },
      { ngoId: "ngo-bayview-table", qty: 12, status: "accepted", offeredH: -4, acceptedH: -3.7, score: 84 },
    ],
  },
  {
    id: "DN-1037",
    photo: "/food/fried-rice.jpg",
    title: "Vegetable fried rice",
    category: "prepared_meals",
    description: "Wok-tossed vegetable fried rice left over from a corporate catering order. Vegan, packed in sealed containers.",
    mode: "donate",
    quantity: 60,
    unit: "portions",
    storage: "refrigerated",
    createdH: -2,
    preparedH: -3,
    expiresH: 9,
    pickup: { address: "212 Main Boulevard, Block H2", area: "Johar Town", lat: 31.4697, lng: 74.2728 },
    donor: { id: "donor-golden-wok", name: "Golden Wok Catering", type: "caterer", contactName: "Zohaib Ali", contactPhone: "+92 303 4140158" },
  },
  {
    id: "DN-1036",
    photo: "/food/lunch-boxes.jpg",
    title: "Conference lunch boxes",
    category: "prepared_meals",
    description: "Boxed grain bowls with roasted chicken or paneer. Individually sealed with ingredient labels.",
    mode: "split",
    quantity: 100,
    sale: 60,
    donation: 40,
    unit: "portions",
    storage: "refrigerated",
    price: [900, 400],
    pickupH: 3.5,
    createdH: -3.5,
    preparedH: -6,
    expiresH: 4,
    pickup: GULBERG,
    donor: OWN_DONOR,
    reservations: [{ customer: "Sana Malik", qty: 10, status: "reserved", h: -2.4 }],
    claims: [{ ngoId: "ngo-mission-harvest", qty: 15, status: "accepted", offeredH: -3.1, acceptedH: -2.9, score: 91 }],
    own: true,
  },
  {
    id: "DN-1035",
    photo: "/food/sandwiches.jpg",
    title: "Club sandwich platters",
    category: "prepared_meals",
    description: "Breakfast-buffet club sandwiches, wrapped and labelled. Contains egg, dairy and gluten.",
    mode: "donate",
    quantity: 120,
    unit: "items",
    storage: "refrigerated",
    createdH: -6,
    preparedH: -7,
    expiresH: 8,
    pickup: { address: "1 Shahrah-e-Quaid-e-Azam", area: "Mall Road", lat: 31.5546, lng: 74.3239 },
    donor: { id: "donor-bayside", name: "Grand Lahore Hotel", type: "hotel", contactName: "Farah Javed", contactPhone: "+92 42 36360112" },
    claims: [{ ngoId: "ngo-mission-harvest", qty: 120, status: "accepted", acceptedH: -5.2 }],
  },
  {
    id: "DN-1034",
    photo: "/food/pastries.jpg",
    title: "Breakfast pastries",
    category: "bakery",
    description: "Croissants, muffins and scones from this morning's counter. Boxed and ready.",
    mode: "split",
    quantity: 45,
    sale: 30,
    donation: 15,
    unit: "items",
    storage: "ambient",
    price: [380, 150],
    createdH: -4.5,
    preparedH: -10,
    expiresH: 5,
    pickup: GULBERG,
    donor: OWN_DONOR,
    reservations: [
      { customer: "Zara Hussain", qty: 6, status: "completed", h: -4.2, doneH: -3.4 },
      { customer: "Tom Becker", qty: 8, status: "completed", h: -4, doneH: -2.8 },
      { customer: "Fatima Noor", qty: 4, status: "completed", h: -3.6, doneH: -2.1 },
      { customer: "Kenji Watanabe", qty: 6, status: "reserved", h: -1.2 },
    ],
    claims: [{ ngoId: "ngo-haven-house", qty: 15, status: "picked_up", acceptedH: -4, pickedH: -0.6 }],
    own: true,
  },
  {
    id: "DN-1033",
    photo: "/food/curry-dal.jpg",
    title: "Vegetable curry & dal",
    category: "prepared_meals",
    description: "Batch-cooked vegan curry and lentil dal in sealed deli containers.",
    mode: "donate",
    quantity: 55,
    unit: "meals",
    storage: "refrigerated",
    createdH: -9,
    preparedH: -11,
    expiresH: 14,
    pickup: GULBERG,
    donor: OWN_DONOR,
    claims: [{ ngoId: "ngo-bayview-table", qty: 55, status: "received", acceptedH: -8.6, pickedH: -7.5, receivedH: -6.8, receivedQty: 55 }],
    own: true,
  },
  {
    id: "DN-1032",
    photo: "/food/bagels.jpg",
    title: "Bagels & dinner rolls",
    category: "bakery",
    description: "Day-old bagels and rolls, bagged by the half dozen.",
    mode: "sell",
    quantity: 36,
    unit: "items",
    storage: "ambient",
    price: [200, 80],
    createdH: -28,
    expiresH: 8,
    pickupH: -20,
    pickup: { address: "19 Link Road, Block C", area: "Model Town", lat: 31.4839, lng: 74.3258 },
    donor: MORNING_RISE,
    reservations: [
      { customer: "Ali Raza", qty: 12, status: "completed", h: -27, doneH: -25.5 },
      { customer: "Emma Novak", qty: 10, status: "completed", h: -26.5, doneH: -24.8 },
      { customer: "Ravi Menon", qty: 8, status: "completed", h: -25, doneH: -23 },
      { customer: "Nadia Farooq", qty: 6, status: "completed", h: -24, doneH: -21 },
    ],
  },
  {
    id: "DN-1031",
    photo: "/food/juices.jpg",
    title: "Cold-pressed juices",
    category: "beverages",
    description: "Assorted bottled juices nearing their sell-by date.",
    mode: "sell",
    quantity: 36,
    unit: "items",
    storage: "refrigerated",
    price: [650, 300],
    createdH: -10,
    expiresH: 10,
    pickup: { address: "72 Liberty Roundabout", area: "Liberty Market", lat: 31.5121, lng: 74.3416 },
    donor: { id: "donor-fern-fig", name: "Liberty Brew Café", type: "cafe", contactName: "Saad Mansoor", contactPhone: "+92 300 4180147" },
    reservations: [{ customer: "Iqra Javed", qty: 4, status: "cancelled", h: -9.5, doneH: -8 }],
    cancelledH: -8,
    cancelNote: "Withdrawn by business: sold through in store",
  },
  {
    id: "DN-1030",
    photo: "/food/fruit-salad.jpg",
    title: "Fruit salad cups",
    category: "produce",
    description: "Pre-cut seasonal fruit in sealed cups from the morning grab-and-go fridge.",
    mode: "sell",
    quantity: 24,
    unit: "items",
    storage: "refrigerated",
    price: [420, 190],
    createdH: -12,
    expiresH: -1,
    pickup: { address: "72 Liberty Roundabout", area: "Liberty Market", lat: 31.5121, lng: 74.3416 },
    donor: { id: "donor-fern-fig", name: "Liberty Brew Café", type: "cafe", contactName: "Saad Mansoor", contactPhone: "+92 300 4180147" },
  },
  {
    id: "DN-1029",
    photo: "/food/paneer-wraps.jpg",
    title: "Paneer tikka wraps",
    category: "prepared_meals",
    description: "Grilled paneer wraps with mint chutney, wrapped and labelled. Vegetarian, contains dairy and gluten.",
    mode: "split",
    quantity: 30,
    sale: 18,
    donation: 12,
    unit: "portions",
    storage: "refrigerated",
    price: [850, 380],
    createdH: -0.3,
    preparedH: -1,
    expiresH: 6,
    pickupH: 5,
    pickup: GULBERG,
    donor: OWN_DONOR,
    draft: true,
    own: true,
  },
];

export const SEED_NGOS: NGO[] = [...BASE_NGOS, ...EXTRA_NGOS];
const SPECS: SeedSpec[] = [...BASE_SPECS, ...EXTRA_SPECS];

const ngoName = (id?: string) => SEED_NGOS.find((n) => n.id === id)?.name ?? "Partner organization";

const at = (now: number, h: number) => new Date(now + h * HOUR).toISOString();

function buildBatch(spec: SeedSpec, now: number): Donation {
  const reservations: Reservation[] = (spec.reservations ?? []).map((r, i) => ({
    id: `${spec.id}-r${i}`,
    code: reservationCode(Number(spec.id.replace(/\D/g, "")) * 17 + i * 101),
    customerName: r.customer,
    quantity: r.qty,
    unitPrice: spec.price?.[1] ?? 0,
    status: r.status,
    createdAt: at(now, r.h),
    updatedAt: at(now, r.doneH ?? r.h),
  }));

  const claims: DonationClaim[] = (spec.claims ?? []).map((c, i) => {
    const times = [c.offeredH, c.acceptedH, c.pickedH, c.receivedH, c.declinedH].filter((t): t is number => t !== undefined);
    return {
      id: `${spec.id}-c${i}`,
      ngoId: c.ngoId,
      quantity: c.qty,
      status: c.status,
      receivedQuantity: c.receivedQty,
      matchScore: c.score,
      createdAt: at(now, Math.min(...times)),
      updatedAt: at(now, Math.max(...times)),
    };
  });

  const events: StatusEvent[] = [];
  const push = (e: Omit<StatusEvent, "id">) => events.push({ ...e, id: `${spec.id}-ev${events.length}` });

  push(
    spec.draft
      ? { type: "draft_saved", channel: "batch", at: at(now, spec.createdH), note: "Saved as draft", actor: spec.donor.contactName }
      : { type: "listed", channel: "batch", at: at(now, spec.createdH), note: `Listed by ${spec.donor.name}`, actor: spec.donor.contactName, quantity: spec.quantity },
  );
  (spec.reservations ?? []).forEach((r, i) => {
    const refId = `${spec.id}-r${i}`;
    push({ type: "reserved", channel: "sale", at: at(now, r.h), note: `${r.customer} reserved ${r.qty}`, actor: r.customer, quantity: r.qty, refId });
    if (r.status === "completed" && r.doneH !== undefined)
      push({ type: "sale_collected", channel: "sale", at: at(now, r.doneH), note: `${r.customer} collected ${r.qty} and paid at pickup`, actor: spec.donor.contactName, quantity: r.qty, refId });
    if (r.status === "cancelled" && r.doneH !== undefined)
      push({ type: "reservation_cancelled", channel: "sale", at: at(now, r.doneH), note: `Reservation cancelled — ${r.qty} returned to sale`, actor: r.customer, quantity: r.qty, refId });
  });
  (spec.claims ?? []).forEach((c, i) => {
    const refId = `${spec.id}-c${i}`;
    const name = ngoName(c.ngoId);
    if (c.offeredH !== undefined)
      push({ type: "offered", channel: "donation", at: at(now, c.offeredH), note: `Offered ${c.qty} to ${name}${c.score ? ` (match score ${c.score})` : ""}`, actor: spec.donor.contactName, quantity: c.qty, refId });
    if (c.declinedH !== undefined)
      push({ type: "declined", channel: "donation", at: at(now, c.declinedH), note: `${name} declined — ${c.qty} returned to donation pool`, actor: name, quantity: c.qty, refId });
    if (c.acceptedH !== undefined) push({ type: "accepted", channel: "donation", at: at(now, c.acceptedH), note: `${name} accepted ${c.qty}`, actor: name, quantity: c.qty, refId });
    if (c.pickedH !== undefined) push({ type: "picked_up", channel: "donation", at: at(now, c.pickedH), note: `Pickup confirmed by ${name}`, actor: name, quantity: c.qty, refId });
    if (c.receivedH !== undefined)
      push({ type: "received", channel: "donation", at: at(now, c.receivedH), note: `${name} confirmed receipt of ${c.receivedQty ?? c.qty}`, actor: name, quantity: c.receivedQty ?? c.qty, refId });
  });
  if (spec.cancelledH !== undefined)
    push({ type: "cancelled", channel: "batch", at: at(now, spec.cancelledH), note: spec.cancelNote ?? "Listing cancelled", actor: spec.donor.contactName });

  events.sort((a, b) => a.at.localeCompare(b.at));

  const sale = spec.mode === "donate" ? 0 : spec.mode === "sell" ? spec.quantity : spec.sale ?? 0;
  const donation = spec.mode === "sell" ? 0 : spec.mode === "donate" ? spec.quantity : spec.donation ?? 0;
  const expiresAt = new Date(now + spec.expiresH * HOUR + 7 * MIN).toISOString();

  return {
    id: spec.id,
    title: spec.title,
    category: spec.category,
    description: spec.description,
    mode: spec.mode,
    quantity: spec.quantity,
    saleQuantity: sale,
    donationQuantity: donation,
    unit: spec.unit,
    pricing: spec.price
      ? {
          originalPrice: spec.price[0],
          discountedPrice: spec.price[1],
          // Surplus is sold for collection right away: sale windows stay within a few hours (orders themselves are held 45 min).
          pickupDeadline:
            spec.pickupH !== undefined ? at(now, Math.min(spec.pickupH, 4)) : new Date(now + Math.min(spec.expiresH * HOUR - 30 * MIN, 4 * HOUR)).toISOString(),
        }
      : undefined,
    storage: spec.storage,
    preparedAt: spec.preparedH !== undefined ? at(now, spec.preparedH) : undefined,
    expiresAt,
    pickup: spec.pickup,
    donor: spec.donor,
    image: spec.photo,
    draft: spec.draft,
    cancelledAt: spec.cancelledH !== undefined ? at(now, spec.cancelledH) : undefined,
    safetyDeclaredAt: donation > 0 ? at(now, spec.createdH) : undefined,
    reservations,
    claims,
    createdAt: at(now, spec.createdH),
    history: events,
    ownedByCurrentUser: Boolean(spec.own),
  };
}

export function buildSeedDonations(now: number): Donation[] {
  return SPECS.map((spec) => buildBatch(spec, now));
}

/**
 * Historical network activity (demo) for the eight weeks before seeding.
 * Live session deliveries are added on top of this baseline.
 */
export const HISTORICAL_WEEKS = [
  { meals: 820, deliveries: 31, cancelled: 3 },
  { meals: 905, deliveries: 34, cancelled: 2 },
  { meals: 870, deliveries: 33, cancelled: 4 },
  { meals: 1040, deliveries: 39, cancelled: 3 },
  { meals: 1115, deliveries: 42, cancelled: 2 },
  { meals: 1080, deliveries: 40, cancelled: 3 },
  { meals: 1255, deliveries: 47, cancelled: 2 },
  { meals: 1340, deliveries: 50, cancelled: 2 },
];

/** Category mix of the historical baseline. Shares sum to 1. */
export const HISTORICAL_CATEGORY_SHARE: Record<FoodCategory, number> = {
  prepared_meals: 0.38,
  bakery: 0.22,
  produce: 0.18,
  pantry: 0.1,
  dairy: 0.08,
  beverages: 0.04,
};

/** Share of the historical baseline attributable to the demo donor account. */
export const OWN_ACCOUNT_SHARE = 0.14;
