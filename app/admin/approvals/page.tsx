import type { Metadata } from "next";
import { AdminApprovals } from "@/components/admin/admin-panel";

export const metadata: Metadata = { title: "Approvals" };

export default function Page() {
  return <AdminApprovals />;
}
