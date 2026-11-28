import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Building2,
  Check,
  HandHeart,
  Layers,
  ShoppingBag,
  Sparkles,
  Split,
  Store,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/reveal";
import { cn } from "@/lib/utils";
import { Blob, Ring } from "./art";

/* ------------------------------------------------------------------ */
/* Sell. Donate. Split.                                                */
/* ------------------------------------------------------------------ */

const WAYS: { icon: LucideIcon; title: string; line: string; example: string; bg: string; ring: string; href: string; cta: string; photo: string; iconColor: string }[] = [
  {
    icon: Store,
    title: "Sell",
    line: "Offer surplus to customers at a discount and recover some of its value.",
    example: "Lasagna PKR 1,200 → PKR 550",
    bg: "bg-tangerine",
    ring: "text-white/15",
    href: "/dashboard/marketplace",
    cta: "See the marketplace",
    photo: "/food/pastries.jpg",
    iconColor: "text-tangerine",
  },
  {
    icon: HandHeart,
    title: "Donate",
    line: "Give food free to verified NGOs, matched by distance, capacity and urgency.",
    example: "40 meals → Mission Harvest Pantry",
    bg: "bg-emerald",
    ring: "text-white/15",
    href: "/dashboard/donations",
    cta: "Browse NGO donations",
    photo: "/food/volunteers.jpg",
    iconColor: "text-emerald",
  },
  {
    icon: Split,
    title: "Split",
    line: "Divide one batch between both — no duplicate stock, nothing double-counted.",
    example: "100 portions → 60 sale + 40 donated",
    bg: "bg-coral",
    ring: "text-white/15",
    href: "/dashboard/donations/new",
    cta: "Try a split listing",
    photo: "/food/lunch-boxes.jpg",
    iconColor: "text-coral",
  },
];

export function ThreeWays() {
  return (
    <section id="businesses" className="scroll-mt-20 bg-ivory">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="font-display text-lg font-semibold text-forest">One batch of surplus. Three simple choices.</p>
          <h2 className="mt-3 text-5xl font-extrabold leading-none sm:text-7xl">
            <span className="text-tangerine">Sell.</span> <span className="text-emerald">Donate.</span> <span className="text-coral">Split.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
            Businesses pick what works for each batch. Customers save money, NGOs get free food, and nothing goes in the bin.
          </p>
        </Reveal>

        <RevealGroup className="mt-14 grid gap-5 md:grid-cols-3">
          {WAYS.map((w) => (
            <RevealItem key={w.title} className="h-full">
            <article className={cn("group relative flex h-full flex-col overflow-hidden rounded-[32px] p-4 pb-7 text-white transition duration-500 hover:-translate-y-1.5 hover:shadow-lift sm:pb-8", w.bg)}>
              <Ring className={cn("absolute -right-16 top-40 size-48 transition-transform duration-700 group-hover:rotate-45 group-hover:scale-110", w.ring)} stroke={26} />
              <div className="relative h-44 overflow-hidden rounded-[24px]">
                <Image src={w.photo} alt="" fill sizes="(max-width: 768px) 100vw, 400px" className="object-cover transition-transform duration-700 group-hover:scale-110" />
                <span className="absolute bottom-3 left-3 grid size-12 place-items-center rounded-full bg-white shadow-lift">
                  <w.icon className={cn("size-6", w.iconColor)} aria-hidden />
                </span>
              </div>
              <div className="relative flex flex-1 flex-col px-3">
              <h3 className="relative mt-5 text-4xl font-extrabold text-white">{w.title}</h3>
              <p className="relative mt-3 text-[17px] leading-relaxed text-white/90">{w.line}</p>
              <p className="relative mt-5 inline-flex self-start rounded-full bg-white/20 px-3.5 py-1.5 text-sm font-semibold">{w.example}</p>
              <Link
                href={w.href}
                className="relative mt-8 inline-flex items-center gap-2 self-start rounded-full bg-white px-5 py-2.5 text-sm font-bold text-forest transition hover:bg-lime"
              >
                {w.cta} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
              </Link>
              </div>
            </article>
            </RevealItem>
          ))}
        </RevealGroup>

        {/* Shared inventory explainer */}
        <Reveal className="mt-6 rounded-[32px] border border-line bg-white p-6 shadow-soft sm:p-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="flex items-center gap-2 font-display text-lg font-bold">
                <Layers className="size-5 text-coral" aria-hidden /> One shared inventory
              </p>
              <p className="text-[15px] text-muted">Every reservation and every NGO claim comes out of the same batch, so stock is always right.</p>
            </div>
            <p className="font-display text-sm font-bold text-forest">Example · 100 portions</p>
          </div>
          <div className="mt-5 flex h-12 overflow-hidden rounded-full text-sm font-bold text-white" role="img" aria-label="60 portions for sale and 40 donated">
            <div className="flex w-[60%] items-center gap-2 bg-tangerine px-5">
              <ShoppingBag className="size-4 shrink-0" aria-hidden /> <span className="truncate">60 for sale</span>
            </div>
            <div className="flex w-[40%] items-center gap-2 bg-emerald px-5">
              <HandHeart className="size-4 shrink-0" aria-hidden /> <span className="truncate">40 donated</span>
            </div>
          </div>
          <div className="mt-3 grid gap-2 text-sm text-muted sm:grid-cols-2">
            <p>A customer reserves 10 → <strong className="text-ink">50 left for sale</strong></p>
            <p className="sm:text-right">An NGO accepts 15 → <strong className="text-ink">25 left to donate</strong></p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                        */
/* ------------------------------------------------------------------ */

const STEPS = [
  { n: "1", title: "List it", body: "Snap the details, choose Sell, Donate or Split, and set a price if you're selling.", color: "bg-sun text-forest" },
  { n: "2", title: "Share it", body: "Customers reserve discounted portions. Our coordinator suggests the best NGO for the rest.", color: "bg-coral text-white" },
  { n: "3", title: "Hand it over", body: "Track every pickup until it's collected or received — and watch the impact add up.", color: "bg-emerald text-white" },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-ivory px-3 pb-6 sm:px-6">
      <div className="relative mx-auto max-w-[1400px] overflow-hidden rounded-[40px] bg-mint px-5 py-20 sm:px-10 lg:rounded-tl-[160px] lg:py-24">
        <Blob className="absolute -right-24 -top-24 size-80 text-white/50" />
        <div className="relative mx-auto max-w-7xl">
          <Reveal>
            <p className="font-display text-lg font-semibold text-emerald-dark">How it works</p>
            <h2 className="mt-2 max-w-2xl text-4xl font-extrabold leading-tight text-forest sm:text-6xl">Simple. Fast. Fair.</h2>
          </Reveal>
          <RevealGroup className="mt-12 grid gap-5 md:grid-cols-3" stagger={0.14}>
            {STEPS.map((s) => (
              <RevealItem key={s.n} className="h-full">
              <div className="h-full rounded-[28px] bg-white p-7 shadow-soft transition duration-500 hover:-translate-y-1.5 hover:shadow-lift">
                <span className={cn("grid size-14 place-items-center rounded-full font-display text-2xl font-extrabold", s.color)}>{s.n}</span>
                <h3 className="mt-5 text-2xl font-extrabold">{s.title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-muted">{s.body}</p>
              </div>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Who it's for                                                        */
/* ------------------------------------------------------------------ */

export function Audiences() {
  return (
    <section className="bg-ivory">
      <div className="mx-auto grid max-w-7xl gap-5 px-5 py-20 sm:px-8 lg:grid-cols-3 lg:py-28">
        <Reveal className="lg:col-span-3">
          <p className="font-display text-lg font-semibold text-coral">Who it&apos;s for</p>
          <h2 className="mt-2 max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl">There&apos;s a place for everyone at the table.</h2>
        </Reveal>
        <AudienceCard
          icon={Building2}
          title="Food businesses"
          points={["Sell, donate or split every batch", "Recover revenue from surplus", "See exactly where food went"]}
          cta={{ href: "/dashboard", label: "Open business dashboard" }}
          className="bg-forest text-white lg:rounded-tr-[96px]"
          dark
        />
        <AudienceCard
          icon={ShoppingBag}
          title="Customers"
          points={["Great food at surplus prices", "Reserve now, pay at pickup", "Help cut food waste nearby"]}
          cta={{ href: "/dashboard/marketplace", label: "Shop surplus deals" }}
          className="bg-tangerine-soft"
        />
        <AudienceCard
          id="ngos"
          icon={HandHeart}
          title="NGOs & charities"
          points={["Only see food set aside for charity", "Always free — accept what you can use", "Confirm pickup and quantity received"]}
          cta={{ href: "/dashboard/donations", label: "Browse NGO donations" }}
          className="bg-coral text-white lg:rounded-bl-[96px]"
          dark
        />
      </div>
    </section>
  );
}

function AudienceCard({
  id,
  icon: Icon,
  title,
  points,
  cta,
  className,
  dark,
}: {
  id?: string;
  icon: LucideIcon;
  title: string;
  points: string[];
  cta: { href: string; label: string };
  className?: string;
  dark?: boolean;
}) {
  return (
    <Reveal className="h-full">
    <article id={id} className={cn("flex h-full scroll-mt-24 flex-col rounded-[32px] p-7 transition duration-500 hover:-translate-y-1.5 hover:shadow-lift sm:p-9", className)}>
      <span className={cn("grid size-14 place-items-center rounded-full", dark ? "bg-white/15 text-white" : "bg-white text-tangerine-dark")}>
        <Icon className="size-7" aria-hidden />
      </span>
      <h3 className={cn("mt-6 text-3xl font-extrabold", dark ? "text-white" : "text-forest")}>{title}</h3>
      <ul className="mt-5 space-y-3">
        {points.map((p) => (
          <li key={p} className={cn("flex items-start gap-3 text-[16px]", dark ? "text-white/90" : "text-forest/85")}>
            <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", dark ? "bg-lime text-forest" : "bg-tangerine text-white")}>
              <Check className="size-3" strokeWidth={3} aria-hidden />
            </span>
            {p}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-8">
        <ButtonLink href={cta.href} variant={dark ? "white" : "primary"}>
          {cta.label} <ArrowRight aria-hidden />
        </ButtonLink>
      </div>
    </article>
    </Reveal>
  );
}

/* ------------------------------------------------------------------ */
/* Features                                                            */
/* ------------------------------------------------------------------ */

const FEATURES: { icon: LucideIcon; title: string; body: string; tone: string }[] = [
  {
    icon: Sparkles,
    title: "AI Rescue Coordinator",
    body: "Suggests the best NGO for the donated share and explains why. Shown as a working demo of the planned AI matching.",
    tone: "bg-sun-soft text-[#9A6B00]",
  },
  {
    icon: Layers,
    title: "Shared inventory",
    body: "Sales and donations draw from one batch, so nothing is oversold or promised twice.",
    tone: "bg-coral-soft text-coral-dark",
  },
  {
    icon: BadgeCheck,
    title: "Verified NGOs (demo)",
    body: "Every organization shows its review status clearly. Demo badges are simulated, not real verification.",
    tone: "bg-mint text-emerald-dark",
  },
  {
    icon: BarChart3,
    title: "Revenue & impact",
    body: "See money recovered from sales next to meals donated — both sides of every batch.",
    tone: "bg-sky-soft text-sky",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
        <Reveal className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-display text-lg font-semibold text-sky">What&apos;s inside</p>
            <h2 className="mt-2 text-4xl font-extrabold sm:text-5xl">Smart, but never complicated.</h2>
          </div>
          <Link href="/dashboard" className="inline-flex items-center gap-2 font-display text-base font-bold text-forest hover:text-emerald">
            Explore the demo <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Reveal>
        <RevealGroup className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <RevealItem key={f.title} className="h-full">
            <article className="group h-full rounded-[28px] border border-line bg-ivory p-7 transition duration-500 hover:-translate-y-1.5 hover:shadow-lift">
              <span className={cn("grid size-14 place-items-center rounded-2xl transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110", f.tone)}>
                <f.icon className="size-7" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-extrabold">{f.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{f.body}</p>
            </article>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
