import type { Metadata } from "next";
import { AdminNgos } from "@/components/admin/admin-panel";

export const metadata: Metadata = { title: "NGOs" };

export default function Page() {
  return <AdminNgos />;
}
