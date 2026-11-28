"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { HandHeart, Plus, ShoppingBag, Store } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Ring, Squiggle } from "./art";

const EASE = [0.16, 1, 0.3, 1] as const;

function Rise({ children, delay, className }: { children: React.ReactNode; delay: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 30, filter: "blur(10px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

function Pop({ children, delay, className }: { children: React.ReactNode; delay: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, scale: 0.6, rotate: -6 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 18, delay }}
    >
      {children}
    </motion.div>
  );
}

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const photoY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 60]);
  const photoScale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.06]);
  const ringRotate = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 60]);

  return (
    <section ref={ref} className="relative overflow-hidden bg-forest">
      <motion.div style={{ rotate: ringRotate }} className="absolute -right-40 -top-40 size-[520px]">
        <Ring className="size-full text-forest-700" stroke={36} />
      </motion.div>
      <Ring className="absolute -bottom-56 left-[42%] hidden size-[420px] text-forest-700 lg:block" stroke={30} />

      <div className="relative mx-auto grid max-w-7xl lg:grid-cols-[1.05fr_1fr]">
        {/* Copy block */}
        <motion.div
          initial={reduce ? false : { opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.9, ease: EASE }}
          className="relative z-10 overflow-hidden bg-coral-soft px-5 pb-14 pt-14 sm:px-10 sm:pb-16 lg:mt-14 lg:rounded-tr-[140px] lg:px-14 lg:pb-20 lg:pt-20"
        >
          <Pop delay={0.5} className="absolute -right-24 -top-24 size-64">
            <Ring className="size-full text-coral" stroke={30} />
          </Pop>
          <Rise delay={0.15} className="relative">
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-bold text-coral-dark shadow-soft">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-coral opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-coral" />
              </span>
              Less waste. More meals. Fair value.
            </p>
          </Rise>
          <h1 className="relative mt-6 max-w-xl text-[2.9rem] font-extrabold leading-[1.02] text-coral sm:text-6xl lg:text-[4.4rem]">
            <Rise delay={0.25}>Good food</Rise>
            <Rise delay={0.35}>deserves a</Rise>
            <Rise delay={0.45}>
              <span className="relative inline-block whitespace-nowrap text-forest">
                second life.
                <motion.span
                  className="absolute -bottom-2 left-0 block h-4 w-full origin-left"
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.8, ease: EASE, delay: 0.95 }}
                >
                  <Squiggle className="h-full w-full text-sun" />
                </motion.span>
              </span>
            </Rise>
          </h1>
          <Rise delay={0.6} className="relative">
            <p className="mt-7 max-w-lg text-lg leading-relaxed text-forest/80 sm:text-xl">
              Restaurants and bakeries can <strong className="font-bold text-tangerine-dark">sell</strong> leftover food at a discount,{" "}
              <strong className="font-bold text-emerald-dark">donate</strong> it to local NGOs, or <strong className="font-bold text-coral-dark">split</strong> one
              batch between both.
            </p>
          </Rise>
          <Rise delay={0.75} className="relative mt-9 flex flex-wrap gap-3">
            <ButtonLink href="/dashboard/donations/new" size="lg" className="hover:-translate-y-0.5 hover:shadow-lift">
              <Plus aria-hidden /> List surplus food
            </ButtonLink>
            <ButtonLink href="/dashboard/marketplace" size="lg" variant="coral" className="hover:-translate-y-0.5 hover:shadow-lift">
              <ShoppingBag aria-hidden /> Shop deals
            </ButtonLink>
            <ButtonLink href="/dashboard/donations" size="lg" variant="secondary" className="border-forest/15 hover:-translate-y-0.5">
              <HandHeart aria-hidden /> I&apos;m an NGO
            </ButtonLink>
          </Rise>
        </motion.div>

        {/* Visual block */}
        <div className="relative flex items-center justify-center px-5 py-12 sm:px-10 lg:py-16">
          <div className="relative w-full max-w-[500px]">
            <motion.div
              initial={reduce ? false : { opacity: 0, clipPath: "inset(18% 10% 18% 10% round 48px)" }}
              animate={{ opacity: 1, clipPath: "inset(0% 0% 0% 0% round 48px)" }}
              transition={{ duration: 1.2, ease: EASE, delay: 0.15 }}
              className="relative mx-auto aspect-[4/5] w-[92%] overflow-hidden rounded-[48px] shadow-[0_30px_80px_-20px_rgb(0_0_0/0.55)] lg:rounded-tl-[140px]"
            >
              <motion.div style={{ y: photoY, scale: photoScale }} className="absolute -inset-y-[8%] inset-x-0">
                <Image
                  src="/food/hero-feast.jpg"
                  alt="A restaurant feast of chicken tikka, chilli chicken, gol gappay and fried chicken"
                  fill
                  priority
                  quality={90}
                  sizes="(max-width: 1024px) 92vw, 640px"
                  className="object-cover"
                />
              </motion.div>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest/35 via-transparent to-transparent" aria-hidden />
            </motion.div>

            <Pop delay={0.8} className="absolute -left-1 top-8 sm:-left-6">
              <div className="rounded-3xl bg-white px-4 py-3 shadow-lift">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">One batch</p>
                <p className="font-display text-2xl font-extrabold leading-tight text-forest">100 portions</p>
              </div>
            </Pop>

            <Pop delay={1} className="absolute -left-1 bottom-10 sm:-left-8">
              <div className="animate-float rounded-3xl bg-tangerine px-4 py-3 text-white shadow-lift">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-white/85">
                  <Store className="size-3.5" aria-hidden /> Sell
                </p>
                <p className="font-display text-xl font-extrabold leading-tight">60 at 55% off</p>
                <p className="text-xs text-white/85">Reserved by local customers</p>
              </div>
            </Pop>

            <Pop delay={1.15} className="absolute -right-1 top-[42%] sm:-right-6">
              <div className="animate-float rounded-3xl bg-emerald px-4 py-3 text-white shadow-lift [animation-delay:1.5s]">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-white/85">
                  <HandHeart className="size-3.5" aria-hidden /> Donate
                </p>
                <p className="font-display text-xl font-extrabold leading-tight">40 for free</p>
                <p className="text-xs text-white/85">Matched to a nearby NGO</p>
              </div>
            </Pop>

          </div>
        </div>
      </div>
    </section>
  );
}
