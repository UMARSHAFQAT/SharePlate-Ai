import { ArrowRight, HandHeart, ShoppingBag, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/auth/auth-layout";
import { homeFor } from "@/lib/auth";
import { getViewer } from "@/lib/server/auth";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Create an account" };
export const dynamic = "force-dynamic";

const CHOICES = [
  {
    href: "/signup/customer",
    icon: ShoppingBag,
    title: "I want to buy food",
    body: "Reserve good food from local restaurants and bakeries at surplus prices. Ready in a minute.",
    tone: "bg-coral-soft text-coral-dark",
  },
  {
    href: "/signup/business",
    icon: Store,
    title: "I run a food business",
    body: "Restaurants, bakeries, cafés, caterers, hotels, wedding halls and event organizers. Reviewed by our team before going live.",
    tone: "bg-tangerine-soft text-tangerine-dark",
  },
  {
    href: "/signup/ngo",
    icon: HandHeart,
    title: "I represent an NGO",
    body: "Food banks, shelters and community kitchens receive surplus food for free once verified.",
    tone: "bg-mint text-emerald-dark",
  },
];

export default async function SignUpPage() {
  const viewer = await getViewer();
  if (viewer) redirect(homeFor(viewer));

  return (
    <AuthLayout>
      <h1 className="text-3xl font-extrabold">Join SharePlate</h1>
      <p className="mb-8 mt-2 text-muted">Choose how you&apos;ll use SharePlate.</p>
      <ul className="space-y-3">
        {CHOICES.map((c) => (
          <li key={c.href}>
            <Link href={c.href} className="group flex items-start gap-4 rounded-3xl border border-line bg-white p-5 transition hover:border-forest/30 hover:shadow-lift">
              <span className={cn("grid size-12 shrink-0 place-items-center rounded-full", c.tone)}>
                <c.icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-bold">{c.title}</span>
                <span className="mt-0.5 block text-sm text-muted">{c.body}</span>
              </span>
              <ArrowRight className="mt-1 size-5 shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-forest" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/signin" className="font-semibold text-emerald hover:text-emerald-dark">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
