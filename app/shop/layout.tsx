import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { requireRolePage } from "@/lib/server/page-guard";

export const metadata: Metadata = {
  title: { default: "Shop", template: "%s · SharePlate AI" },
};

export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireRolePage("customer");
  return <AppShell viewer={viewer}>{children}</AppShell>;
}
