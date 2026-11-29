import type { Metadata } from "next";
import { DonationFormPage } from "@/components/donations/donation-form";

export const metadata: Metadata = { title: "Edit Draft" };

export default async function EditDraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DonationFormPage draftId={decodeURIComponent(id)} />;
}
