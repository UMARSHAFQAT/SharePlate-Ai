import type { Metadata } from "next";
import { AdminHome } from "@/components/admin/admin-panel";

export const metadata: Metadata = { title: "Admin overview" };

export default function Page() {
  return <AdminHome />;
}
