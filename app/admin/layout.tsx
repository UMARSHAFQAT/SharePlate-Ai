import type { Metadata } from "next";
import { AdminDataProvider } from "@/components/admin/admin-panel";
import { AppShell } from "@/components/layout/app-shell";
import { requireRolePage } from "@/lib/server/page-guard";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · SharePlate AI" },
};

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireRolePage("admin");
  return (
    <AppShell viewer={viewer}>
      <AdminDataProvider>{children}</AdminDataProvider>
    </AppShell>
  );
}
