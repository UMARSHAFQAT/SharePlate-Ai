import type { Metadata } from "next";
import { DonationDetail } from "@/components/donations/donation-detail";

export const metadata: Metadata = { title: "Listing Details" };

export default async function DonationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DonationDetail id={decodeURIComponent(id)} />;
}
