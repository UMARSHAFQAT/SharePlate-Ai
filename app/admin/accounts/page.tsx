import type { Metadata } from "next";
import { AdminAccounts } from "@/components/admin/admin-panel";

export const metadata: Metadata = { title: "Accounts" };

export default function Page() {
  return <AdminAccounts />;
}
