import type { Metadata } from "next";
import { Marketplace } from "@/components/marketplace/marketplace";

export const metadata: Metadata = { title: "Shop surplus food" };

export default function Page() {
  return <Marketplace audience="customer" />;
}
