import { ArrowRight, FlaskConical, LockKeyhole } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { DEMO_PROFILE } from "@/lib/mock-data";
import { initials } from "@/lib/utils";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-16">
          <span className="grid size-12 place-items-center rounded-2xl bg-sand text-forest">
            <LockKeyhole className="size-5" aria-hidden />
          </span>
          <h1 className="mt-6 text-3xl font-bold">Welcome back</h1>
          <p className="mt-2 text-muted">
            Account sign-in arrives with the backend in a later phase. For now, explore the full product with a ready-made demo account.
          </p>
          <div className="mt-8 rounded-xl border border-line bg-white p-4 shadow-soft">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-forest text-sm font-bold text-lime">{initials(DEMO_PROFILE.name)}</span>
              <div>
                <p className="text-sm font-semibold">{DEMO_PROFILE.name}</p>
                <p className="text-[13px] text-muted">{DEMO_PROFILE.role} · {DEMO_PROFILE.organization.name}</p>
              </div>
            </div>
          </div>
          <ButtonLink href="/dashboard" size="lg" className="mt-4 w-full">
            Continue with demo account <ArrowRight aria-hidden />
          </ButtonLink>
          <p className="mt-4 flex items-center gap-2 text-[13px] text-muted">
            <FlaskConical className="size-3.5" aria-hidden /> No password needed. Demo changes stay in this browser.
          </p>
        </div>
        <Link href="/" className="text-sm text-muted hover:text-ink">
          ← Back to home
        </Link>
      </div>
      <div className="relative hidden overflow-hidden bg-forest lg:block">
        <Image src="/food/cat-bakery.jpg" alt="A bakery counter full of fresh bread" fill priority sizes="50vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/55 to-forest/10" aria-hidden />
        <div className="relative flex h-full flex-col justify-end p-14">
          <p className="max-w-md font-display text-3xl font-bold leading-snug text-white">
            &ldquo;The best food donation is the one that arrives while it&apos;s still good.&rdquo;
          </p>
          <p className="mt-4 text-sm text-white/60">SharePlate AI design principle</p>
        </div>
      </div>
    </main>
  );
}
