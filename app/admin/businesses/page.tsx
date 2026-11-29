import type { Metadata } from "next";
import { AdminBusinesses } from "@/components/admin/admin-panel";

export const metadata: Metadata = { title: "Businesses" };

export default function Page() {
  return <AdminBusinesses />;
}
