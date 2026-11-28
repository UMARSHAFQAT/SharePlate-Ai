import type { Metadata } from "next";
import { Suspense } from "react";
import { NgoDirectory } from "@/components/ngos/ngo-directory";

export const metadata: Metadata = { title: "NGO Directory" };

export default function NgosPage() {
  return (
    <Suspense>
      <NgoDirectory />
    </Suspense>
  );
}
