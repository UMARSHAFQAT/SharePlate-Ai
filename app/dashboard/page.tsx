import type { Metadata } from "next";
import { Overview } from "@/components/dashboard/overview";

export const metadata: Metadata = { title: "Business Dashboard" };

export default function DashboardPage() {
  return <Overview />;
}
