import type { Metadata } from "next";
import { AdminRescues } from "@/components/admin/admin-panel";

export const metadata: Metadata = { title: "Rescues" };

export default function Page() {
  return <AdminRescues />;
}
