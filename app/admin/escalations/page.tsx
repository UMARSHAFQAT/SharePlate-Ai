import type { Metadata } from "next";
import { AdminEscalations } from "@/components/admin/escalations";

export const metadata: Metadata = { title: "Escalations" };

export default function Page() {
  return <AdminEscalations />;
}
