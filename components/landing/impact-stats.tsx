import { FlaskConical } from "lucide-react";
import Image from "next/image";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/reveal";
import { CURRENCY, DEFAULT_COMMISSION_RATE } from "@/lib/constants";
import { computeCommercial, computeImpact } from "@/lib/impact";
import { SEED_NGOS, buildSeedDonations } from "@/lib/mock-data";
import { cn } from "@/lib/utils";
import { Ring } from "./art";
import { CountUp } from "./count-up";

export function ImpactStats() {
  // Derived from the same seeded demo dataset the dashboard uses.
  const seed = buildSeedDonations(0);
  const impact = computeImpact(seed, SEED_NGOS, "network", 0);
  const commercial = computeCommercial(seed, DEFAULT_COMMISSION_RATE);
  const stats = [
    { label: "Meals shared", value: impact.mealsDonated, note: "Meal-equivalents received by NGOs", tone: "bg-coral text-white", sub: "text-white/75" },
    { label: "Food rescued", value: impact.foodRescuedKg, suffix: " kg", note: "Estimated at 0.42 kg per meal", tone: "bg-sun text-forest", sub: "text-forest/70" },
    { label: "Revenue recovered", value: commercial.grossCompleted, prefix: `${CURRENCY} `, note: "From collected surplus sales", tone: "bg-tangerine text-white", sub: "text-white/80" },
    { label: "Partner NGOs", value: impact.partnerOrganizations, note: "Fictional sample organizations", tone: "bg-emerald text-white", sub: "text-white/75" },
  ];

  return (
    <section id="impact" className="relative scroll-mt-20 overflow-hidden bg-white">
      <Ring className="absolute -right-48 top-10 size-[560px] text-sky-soft" stroke={60} />
      <div className="relative mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <Reveal>
            <p className="font-display text-lg font-semibold text-forest">Our impact</p>
            <h2 className="mt-3 text-5xl font-extrabold leading-[1.02] text-coral sm:text-7xl">
              Less waste.
              <br />
              More meals.
              <br />
              Fair value.
            </h2>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-sand px-4 py-2 text-[13px] font-medium text-muted">
              <FlaskConical className="size-3.5" aria-hidden />
              Sample figures from the demo dataset — not real-world results
            </p>
          </Reveal>
          <Reveal delay={0.15} className="relative h-72 overflow-hidden rounded-[40px] rounded-tl-[120px] sm:h-96">
            <Image src="/food/volunteers.jpg" alt="Volunteers sorting donated food" fill sizes="(max-width: 1024px) 100vw, 560px" className="object-cover" />
            <span className="absolute bottom-4 left-4 rounded-full bg-white/95 px-4 py-2 font-display text-sm font-bold text-forest shadow-lift">
              Surplus that reaches people, not landfill
            </span>
          </Reveal>
        </div>
        <RevealGroup className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s, i) => (
            <RevealItem key={s.label} className="h-full">
            <div className={cn("h-full rounded-[28px] p-7 transition duration-500 hover:-translate-y-1.5 hover:shadow-lift", s.tone, i % 2 === 0 ? "lg:rounded-tr-[64px]" : "lg:rounded-bl-[64px]")}>
              <dt className="font-display text-base font-bold">{s.label}</dt>
              <dd className="mt-3 font-display text-4xl font-extrabold tracking-tight sm:text-[2.6rem]">
                {s.prefix && <span className="mr-1.5 text-xl font-bold">{s.prefix.trim()}</span>}
                <CountUp value={s.value} suffix={s.suffix} />
              </dd>
              <dd className={cn("mt-2 text-[13px]", s.sub)}>{s.note}</dd>
            </div>
            </RevealItem>
          ))}
        </RevealGroup>
      </div>
    </section>
  );
}
