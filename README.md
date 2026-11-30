<div align="center">

# 🍽️ SharePlate AI

### Good food deserves a second life.

**Sell it. Donate it. Split it.** One surplus batch, three choices, zero waste.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38BDF8?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ECF8E?logo=supabase&logoColor=white)
![Status](https://img.shields.io/badge/status-hackathon_prototype-FF8A1F)
[![Live demo](https://img.shields.io/badge/Live_demo-share--plate--ai.vercel.app-000000?logo=vercel)](https://share-plate-ai.vercel.app/)

### 🌐 [Try it live → share-plate-ai.vercel.app](https://share-plate-ai.vercel.app/)

Sign in with a ready-made account (password `SharePlate@2026`): **Restaurant** `restaurant@shareplate.pk` · **NGO** `ngo@shareplate.pk` · **Customer** `customer@shareplate.pk` · **Admin** `admin@shareplate.pk`

</div>

---

## 📖 Overview

Every day, restaurants, bakeries, cafés and caterers throw away perfectly good food. Donating it takes coordination they rarely have time for, and selling leftovers is usually not an option. Meanwhile, families nearby struggle to afford meals, and NGOs struggle to find food that matches their capacity.

**SharePlate AI** turns that surplus into two kinds of value: **recovered revenue** for businesses and **free meals** for people who need them. For every batch of surplus food, a business chooses:

| | Option | What happens |
| --- | --- | --- |
| 🟠 | **Sell** | Portions are offered to customers at a discount (e.g. PKR 1,200 → PKR 550). Customers reserve online and pay at pickup. |
| 🟢 | **Donate** | Food is given free to verified NGOs and charities, matched by the AI Rescue Coordinator. |
| 🩷 | **Split** | One batch is divided between both, e.g. **100 portions → 60 for sale + 40 donated**, from a single shared inventory. |

---

## ✨ Features

### 🏪 For food businesses
- **Sell / Donate / Split listings:** one form with pricing, automatic discount %, split allocation controls, pickup deadlines, a food-safety declaration, photo upload and drafts.
- **Shared inventory:** sales and donations draw from the same batch, so food is never oversold or promised twice.
- **Business dashboard:** revenue recovered, surplus listed, sale and donation allocations, customer reservations, NGO acceptances, pending pickups and completed handovers.
- **Batch tracking:** a full, traceable timeline for every batch.

### 🛍️ For customers
- **Marketplace:** discounted surplus food with photos, prices, discount %, portions left, pickup deadline and location.
- **Search, category filters and sorting**, plus a quick detail view.
- **Reserve portions:** choose a quantity and get a pickup code. Pay at the counter.

### 🤝 For NGOs
- **NGO portal:** NGOs only see food set aside for charity, never the commercial stock, and never pay for it.
- **Accept or decline offers**, accept only what they can handle, **confirm pickup** and **confirm the quantity received**.
- **Verification status** shown on every organization.

### 🧠 AI Rescue Coordinator
- Recommends the best NGOs for the **donated share** of a batch (e.g. the 40 donated portions, not the whole 100).
- Scores each NGO on **food compatibility, capacity, distance and urgency**, and **explains every recommendation**.
- If an NGO declines, it **recommends the next eligible NGO** automatically.

### 📊 Impact & revenue
- **Commercial:** gross completed sales, platform commission, net proceeds, open reservations (never counted as revenue), and cancelled transactions.
- **Charitable:** portions allocated, donations accepted, pickups completed, quantity received, and pending or failed collections.
- **Impact:** meals donated, food rescued (kg), category breakdown and weekly activity charts.

### 🎨 Experience
- Vibrant, responsive design for phones, tablets and desktops.
- Smooth motion: an animated hero, scroll reveals, page transitions and hover effects, all respecting **reduced motion**.
- Accessible: semantic HTML, keyboard navigation, visible focus states and labelled controls.

---

## 🏗️ System architecture

SharePlate AI is designed as three integrated layers: a **Next.js frontend**, a **backend API** on Next.js route handlers with **Supabase** (Postgres, Auth, Storage, Realtime), and an **AI matching service**.

```mermaid
flowchart LR
    subgraph Users
        B[🏪 Business]
        C[🛍️ Customer]
        N[🤝 NGO]
    end

    subgraph Frontend["Frontend · Next.js + React"]
        UI[Dashboard · Marketplace · NGO portal]
        SVC[lib/services<br/>typed service layer]
        INV[lib/inventory<br/>shared-inventory rules]
    end

    subgraph Backend["Backend · Next.js API routes"]
        API[/REST route handlers/]
        TX[Inventory transactions<br/>+ status rules]
    end

    subgraph Data["Supabase"]
        DB[(Postgres)]
        AUTH[Auth + roles]
        ST[Storage · food photos]
        RT[Realtime updates]
    end

    subgraph AI["AI Rescue Coordinator"]
        SCORE[Scoring engine<br/>category · capacity · distance · urgency]
        LLM[AI explanations<br/>+ ranking refinement]
    end

    B & C & N --> UI --> SVC --> API --> TX --> DB
    API --> AUTH
    API --> ST
    DB --> RT --> UI
    API --> SCORE --> LLM
    UI -.uses.-> INV
```

**How the layers connect:** UI components never touch data directly. They only call the typed functions in `lib/services/*`. Each service function maps one-to-one to an API route below, so switching from demo data to the live backend changes only the service implementations, not the UI.

---

## 📦 Shared inventory model

A batch stores its **total**, its **sale allocation** and its **donation allocation**, plus customer **reservations** and NGO **claims**. Every other number is derived, never stored, so every screen always agrees:

```
saleAvailable     = saleAllocated − reserved − collected
donationAvailable = donationAllocated − (offered + accepted + picked up + received)
```

**Example:** a batch of 100 portions is split 60 / 40. A customer reserves 10, leaving **50 for sale**. An NGO accepts 15, leaving **25 to donate**. The original batch and both allocations stay visible throughout.

Every action re-checks inventory before writing, so quantities can never go negative or be double-allocated. On the backend, this runs inside a database transaction.

### Statuses

| Batch status | Meaning |
| --- | --- |
| Draft | Saved, not yet visible |
| Available | Published, nothing reserved or claimed |
| Partially Reserved | Some portions reserved or claimed |
| Fully Reserved | Everything reserved or claimed, awaiting handover |
| Donation Pending | Waiting on an NGO response or collection |
| Partially Completed | Some portions handed over |
| Completed | Every allocated portion collected or received |
| Expired | Passed its safe collection time with nothing handed over |
| Cancelled | Withdrawn by the business |

**NGO donation flow:** (Offered →) **Accepted → Pickup Confirmed → Received**, or Declined / Released. Accepting is never treated as completion: the NGO confirms the quantity actually received.

**Customer reservation flow:** **Reserved → Collected** (counted as revenue) or **Cancelled** (never charged, so no refunds).

---

## 🗄️ Database design (Supabase / Postgres)

| Table | Key columns |
| --- | --- |
| `organizations` | `id`, `name`, `type` (restaurant, bakery, cafe, caterer, grocer, hotel), `address`, `lat`, `lng` |
| `profiles` | `id` → `auth.users`, `organization_id`, `role` (`business` · `customer` · `ngo` · `admin`), `name`, `phone` |
| `ngos` | `id`, `name`, `type`, `area`, `lat`, `lng`, `accepted_categories[]`, `daily_capacity_meals`, `cold_storage`, `has_vehicle`, `verification_status`, `verified_at` |
| `listings` | `id`, `organization_id`, `title`, `category`, `mode` (`sell`·`donate`·`split`), `quantity`, `sale_quantity`, `donation_quantity`, `unit`, `original_price`, `discounted_price`, `pickup_deadline`, `expires_at`, `storage`, `photo_url`, `safety_declared_at`, `draft`, `cancelled_at` |
| `reservations` | `id`, `listing_id`, `customer_id`, `code`, `quantity`, `unit_price`, `status` (`reserved`·`completed`·`cancelled`) |
| `donation_claims` | `id`, `listing_id`, `ngo_id`, `quantity`, `status` (`offered`·`accepted`·`picked_up`·`received`·`declined`·`released`), `received_quantity`, `match_score` |
| `listing_events` | `id`, `listing_id`, `type`, `channel` (`batch`·`sale`·`donation`), `quantity`, `note`, `actor_id`, `created_at` |

**Integrity rules:**
- A check constraint enforces `sale_quantity + donation_quantity <= quantity`.
- Reservations and claims are written through Postgres functions (RPC) that lock the listing row, so concurrent requests can't oversell.
- **Row-level security:** businesses manage their own listings, customers see only sale stock, and NGOs see only donation stock and their own claims.

---

## 🔌 API

Every route mirrors a function in `lib/services`:

| Method & route | Service function | Purpose |
| --- | --- | --- |
| `GET /api/listings` | `getDonations()` | List batches (filtered by role) |
| `GET /api/listings/:id` | `getDonationById(id)` | Batch details |
| `POST /api/listings` | `createDonation(input)` | Create a Sell / Donate / Split listing or draft |
| `POST /api/listings/:id/publish` | `publishDraft(id)` | Publish a draft |
| `POST /api/listings/:id/cancel` | `cancelDonation(id, reason)` | Cancel and release open reservations and claims |
| `POST /api/listings/:id/reservations` | `reserveSale(id, input)` | Customer reserves sale portions |
| `PATCH /api/reservations/:id` | `updateReservation(...)` | Mark collected or cancel |
| `POST /api/listings/:id/claims` | `claimDonation(id, ngoId, qty)` | NGO accepts donation units |
| `POST /api/listings/:id/offers` | `offerDonation(id, ngoId, qty)` | Business offers units to an NGO |
| `PATCH /api/claims/:id` | `updateClaimStatus(...)` | Accept, decline, confirm pickup or confirm receipt |
| `GET /api/ngos` | `getNGOs()` | NGO directory |
| `GET /api/listings/:id/matches` | `getMatchCandidates(id)` | AI Rescue Coordinator ranking |
| `POST /api/ai/matches` | (inside `getMatchCandidates`) | Gemini review: refined order, rationale, pickup tips |
| `POST /api/listings/:id/matches/confirm` | `confirmMatch(...)` | Send the recommended offer |

All handlers validate input with the same **Zod** schemas the frontend uses, and return a common `{ ok: true, data } | { ok: false, error }` shape.

---

## 🛡️ Accountability: every rescue is verified end to end

Food changing hands is where donation platforms usually lose track. SharePlate closes every gap:

| Step | What happens | Who |
| --- | --- | --- |
| **1. Verified pickup (OTP)** | Each accepted claim gets a one-time **6-digit handover code**. The business shows it at the counter; the NGO enters it to confirm pickup. Codes are never sent to NGOs or customers, and 5 wrong tries lock the claim for 10 minutes. | Business ↔ NGO |
| **2. Receipt** | The NGO confirms the quantity that actually arrived; shortfalls are flagged. | NGO |
| **3. Distribution confirmation** | The NGO confirms how many **meals reached people**, with an optional note. The chain no longer stops at "received". | NGO |
| **4. Missed-pickup alerts** | **60 minutes before** an accepted pickup's deadline, the NGO, the business and admins get an urgent alert, so it is fixed *before* the food spoils. | Everyone |
| **5. Food-safety reports** | An NGO (or the business) can report spoiled food, temperature problems, undeclared allergens, damaged packaging or contamination. Reports go straight to the admin queue. | NGO, business |
| **6. Escalation queue** | `Admin → Escalations` lists every case that needs a human: missed or at-risk pickups, offers unanswered after 30 min, donations nobody accepted, repeated declines, short deliveries, unconfirmed distribution and safety reports. The admin can **call or email** both sides, **release & re-match** a stuck claim, or **close** the case with a note (kept as an audit trail). | Admin |

Cases are **derived live** from listings and claims (`lib/accountability.ts`), so they disappear on their own once the problem is fixed. Only the admin's decision to close a case is stored.

| Method & route | Purpose |
| --- | --- |
| `PATCH /api/claims/:id` with `to: "picked_up"` | Requires `pickupCode` (admins may override) |
| `POST /api/claims/:id/distribution` | NGO confirms meals served |
| `POST /api/listings/:id/safety-reports` | Report a food-safety problem |
| `POST /api/listings/:id/cases` | Admin resolves or dismisses an escalation case |

**Database:** `supabase/migrations/002_accountability.sql` adds the pickup-code and distribution columns plus the `safety_reports` and `case_resolutions` tables. Run `npm run db:migrate` once against your Supabase database. Until you do, the app keeps working and simply asks for the migration when someone uses a new feature.

---

## 🧠 How the AI Rescue Coordinator works

1. **Isolate the donation portion:** only the open donation quantity is matched, never the sale stock.
2. **Score every NGO** from 0 to 100 on four weighted factors:

   | Factor | Standard weight | Urgent weight* | What it checks |
   | --- | --- | --- | --- |
   | Food compatibility | 35% | 30% | Accepts this food category; has cold storage if needed |
   | Capacity | 25% | 20% | How much of the donation portion they can take today |
   | Distance | 25% | 30% | Straight-line distance (0 points beyond 12 km) |
   | Urgency fit | 15% | 20% | Can they collect before the safe collection deadline? |

   \*Urgent weights apply when the food expires within 8 hours.

3. **Filter eligibility:** NGOs that don't accept the category, have no capacity, can't arrive in time, or already declined are shown but not recommended.
4. **Explain:** each recommendation lists its strengths and concerns in plain language.
5. **Act:** the business sends an offer. If the NGO declines, the coordinator re-ranks and recommends the next eligible NGO.

### 🤖 AI layer (Google Gemini)

The deterministic scoring engine (`lib/matching.ts`) is the transparent, auditable base. On top of it, **Gemini** reviews the shortlist (`POST /api/ai/matches` → `lib/server/ai-coordinator.ts`):

- **Refines the order** of eligible NGOs using context the formula can't see: who each NGO serves (children, seniors, shelter residents) versus the food, tight deadlines where a faster ETA beats a few score points, avoiding splitting a portion.
- **Explains every recommendation** in one plain-language sentence citing distance, ETA and capacity, plus a headline for the business and 2–3 **food-safety pickup tips** for that specific batch.
- **Guardrails:** the AI may only re-order *eligible* NGOs. It never changes scores, eligibility or quantities, unknown NGO ids are dropped, and output is forced into a JSON schema. Only non-personal data is sent (no contact details).
- **Never blocks the workflow:** with no `GEMINI_API_KEY`, a timeout or an API error, the formula ranking is shown with a note explaining why. The result's `engine` field (`ai-refined` or `local-demo-scoring`) tells the UI exactly what produced each recommendation, and the UI marks NGOs the AI moved up ("AI moved up from #3").

---

## 🧰 Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| UI & motion | Lucide icons, Motion animations, Recharts |
| Validation | Zod (shared by frontend and backend) |
| Backend | Next.js route handlers (REST) |
| Database & auth | Supabase: Postgres, Auth, Storage, Realtime |
| AI | Weighted scoring engine + Google Gemini for ranking refinement and explanations |
| Hosting | Vercel ([share-plate-ai.vercel.app](https://share-plate-ai.vercel.app/)) + Supabase |

---

## 📁 Project structure

```
app/                     Routes (App Router)
  page.tsx               Landing page
  signin/                Sign in
  dashboard/             Business dashboard
    my-donations/        Food listings (inventory)
    donations/           NGO portal · new listing · batch details
    marketplace/         Customer marketplace
    matching/            AI Rescue Coordinator
    tracking/            All handovers
    impact/              Impact & revenue reports
    ngos/                NGO directory
    settings/            Profile & preferences
components/              UI, layout and feature components
lib/
  types.ts               Domain types (listing, reservation, claim, NGO, match…)
  constants.ts           Statuses, transition rules, modes, currency
  inventory.ts           Shared-inventory calculations and batch status
  matching.ts            AI Rescue Coordinator scoring engine
  ai-review.ts           AI request contract + guarded merge of the AI ranking
  server/ai-coordinator.ts  Gemini call (server only)
  impact.ts              Revenue, charity and impact metrics
  validation.ts          Zod schemas
  services/              Service layer (one function per API route)
public/food/             Food photography (see CREDITS.md)
```

---

## 🚀 Getting started

> **Just want to try it?** Open the live demo at **https://share-plate-ai.vercel.app/** and use the ready-made accounts below. No setup needed. The steps below are for running your own copy.

**Requirements:** Node.js 20+, npm, a free [Supabase](https://supabase.com) project (the database and logins), and optionally a free [Gemini API key](https://aistudio.google.com/apikey) for the AI.

**1. Install**

```bash
git clone https://github.com/UMARSHAFQAT/SharePlate-Ai.git
cd SharePlate-Ai
npm install
```

**2. Configure.** Copy `.env.example` to `.env.local` (never commit it) and fill in:

```env
DATABASE_URL=postgresql://...   # Supabase → Connect → "Session pooler" URI, with your database password
GEMINI_API_KEY=...              # optional: without it, matching uses the transparent scoring formula only
```

**3. Create the database (once).** Creates the tables, sample businesses, NGOs, listings and ready-made accounts:

```bash
npm run db:setup
```

**4. Run**

```bash
npm run dev
```

Open **http://localhost:3000** → **Sign in**, and click any **ready-made account** (password `SharePlate@2026`):

| Account | Email | Lands on |
| --- | --- | --- |
| Restaurant | `restaurant@shareplate.pk` | Business dashboard |
| Bakery | `bakery@shareplate.pk` | Business dashboard |
| NGO | `ngo@shareplate.pk` | NGO panel |
| Customer | `customer@shareplate.pk` | Marketplace |
| Admin | `admin@shareplate.pk` | Admin panel and escalations |

**Try the full rescue:** Restaurant → *New listing* (Donate) → *Recommend an NGO* → *Find Best Match* (Gemini) → *Send offer* · NGO → *Accept* · Restaurant → batch page shows the 6-digit pickup code · NGO → *Confirm pickup* with the code → *Confirm receipt* → *Confirm distribution* · Admin → *Escalations*.

> Sample listings are created with expiry times relative to when you ran `db:setup`; if they have expired, create a fresh listing.

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run db:setup` | Create the schema, sample data and accounts (fresh database) |
| `npm run db:migrate` | Apply new migrations only, keeping existing data |
| `npm run build` / `npm start` | Production build / run it |
| `npm run lint` / `npm run typecheck` | Lint / type-check |

---

## 📍 Project status

| Part | Status |
| --- | --- |
| Frontend (all pages and flows) | ✅ Complete and fully interactive |
| Shared inventory and status rules | ✅ Complete (`lib/inventory.ts`) |
| Matching scoring engine | ✅ Complete (`lib/matching.ts`) |
| Service layer and API contracts | ✅ Complete (`lib/services`) |
| Backend API and Supabase database | ✅ Implemented (`app/api`, `lib/server`, `npm run db:setup`) |
| AI model refinement and explanations | ✅ Gemini (`lib/server/ai-coordinator.ts`), with formula fallback |
| Payments | ❌ Out of scope: customers pay at pickup |

All data (accounts, listings, orders, claims, safety reports) is stored in Supabase Postgres, and every panel updates live as other users act.

---

## ⚖️ Honesty notes

- All organizations, people, addresses, prices and figures in the demo are **fictional**.
- "Verified (demo)" badges are **simulated** and don't represent real-world verification.
- The 10% platform commission is a **proposed example**, adjustable in Settings.
- Revenue counts **only collected sales**. Reservations are shown separately.
- Impact figures combine a fictional baseline with actions taken in the demo.

---

## 📄 License

Released under the [GNU General Public License v3.0](LICENSE).

---

## 🙏 Credits

Food photography from [Unsplash](https://unsplash.com) (free under the Unsplash License). Photographers are listed in [`public/food/CREDITS.md`](public/food/CREDITS.md).

<div align="center">

**Built for a hackathon with 💚 by the SharePlate AI team.**

*Less waste. More meals. Fair value.*

</div>
