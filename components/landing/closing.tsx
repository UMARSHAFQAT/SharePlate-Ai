import { ArrowRight, HandHeart, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { Reveal } from "@/components/ui/reveal";
import { Ring } from "./art";

export function FinalCta() {
  return (
    <section className="relative overflow-hidden bg-coral">
      <Ring className="absolute -right-32 -top-40 size-[520px] text-coral-dark/60" stroke={70} />
      <div className="relative mx-auto max-w-7xl px-5 pt-16 sm:px-8 lg:pt-20">
        <h2 className="text-4xl font-extrabold text-white sm:text-6xl">Take action</h2>
        <Reveal y={60} className="relative mt-10 rounded-t-[40px] bg-coral-soft px-6 py-12 sm:px-12 sm:py-16 lg:rounded-tl-[140px] lg:px-20">
          <h3 className="max-w-2xl text-3xl font-extrabold leading-tight text-coral-dark sm:text-5xl">Your surplus has somewhere to go.</h3>
          <p className="mt-5 max-w-xl text-lg text-forest/80">
            Tonight&apos;s leftovers can be tomorrow&apos;s lunch for a family, a student or a shelter. Try the full flow in the demo — no account needed.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/dashboard/donations/new" size="lg">
              <Plus aria-hidden /> List surplus food
            </ButtonLink>
            <ButtonLink href="/dashboard/marketplace" size="lg" variant="coral">
              <ShoppingBag aria-hidden /> Shop deals
            </ButtonLink>
            <ButtonLink href="/dashboard/donations" size="lg" variant="secondary" className="border-forest/15">
              <HandHeart aria-hidden /> Get food for your NGO
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const FOOTER_LINKS = [
  {
    title: "Platform",
    links: [
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#features", label: "Features" },
      { href: "/#impact", label: "Our impact" },
      { href: "/dashboard", label: "Demo dashboard" },
    ],
  },
  {
    title: "Get involved",
    links: [
      { href: "/dashboard/donations/new", label: "List surplus food" },
      { href: "/dashboard/marketplace", label: "Shop surplus deals" },
      { href: "/dashboard/donations", label: "NGO donations" },
      { href: "/dashboard/ngos", label: "NGO directory" },
      { href: "/signin", label: "Sign in" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/legal#privacy", label: "Privacy (placeholder)" },
      { href: "/legal#terms", label: "Terms (placeholder)" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-forest text-white">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1.4fr_2fr]">
        <div className="max-w-xs">
          <Logo tone="light" />
          <p className="mt-4 text-[15px] leading-relaxed text-white/70">
            Sell it, donate it, or split it — so good surplus food reaches people, not landfill.
          </p>
          <Link href="/dashboard" className="mt-6 inline-flex items-center gap-2 rounded-full bg-lime px-5 py-2.5 text-sm font-bold text-forest transition hover:bg-white">
            Open the demo <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {FOOTER_LINKS.map((group) => (
            <div key={group.title}>
              <h3 className="font-display text-base font-bold text-lime">{group.title}</h3>
              <ul className="mt-4 space-y-2.5">
                {group.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-[15px] text-white/75 transition hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-[13px] text-white/55 sm:flex-row sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} SharePlate AI. Hackathon prototype.</p>
          <p>All organizations, people and figures shown are fictional demo data.</p>
        </div>
      </div>
    </footer>
  );
}
