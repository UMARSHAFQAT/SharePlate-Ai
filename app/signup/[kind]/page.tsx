import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AuthLayout } from "@/components/auth/auth-layout";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { homeFor } from "@/lib/auth";
import { getViewer } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Create an account" };
export const dynamic = "force-dynamic";

const KINDS = ["customer", "business", "ngo"] as const;
const PHOTOS: Record<(typeof KINDS)[number], string> = {
  customer: "/food/pastries.jpg",
  business: "/food/cat-bakery.jpg",
  ngo: "/food/volunteers.jpg",
};

export default async function SignUpKindPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!KINDS.includes(kind as (typeof KINDS)[number])) notFound();
  const viewer = await getViewer();
  if (viewer) redirect(homeFor(viewer));
  const k = kind as (typeof KINDS)[number];
  return (
    <AuthLayout wide={k !== "customer"} photo={PHOTOS[k]}>
      <SignUpForm kind={k} />
    </AuthLayout>
  );
}
