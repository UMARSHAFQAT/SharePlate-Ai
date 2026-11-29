import type { Metadata } from "next";
import { AppShell } from "@/components/layout/app-shell";
import { requireRolePage } from "@/lib/server/page-guard";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · SharePlate AI" },
};

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireRolePage("business");
  return <AppShell viewer={viewer}>{children}</AppShell>;
}
