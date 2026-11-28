"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { resetDemoData } from "@/lib/services/donations";

export function ResetDemoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      loading={loading}
      title="Reset demo data?"
      description="This restores the original sample donations, organizations, profile and preferences. Anything you created or changed will be removed."
      confirmLabel="Reset demo"
      tone="danger"
      icon={
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger-ink">
          <RotateCcw className="size-5" aria-hidden />
        </span>
      }
      onConfirm={async () => {
        setLoading(true);
        const res = await resetDemoData();
        setLoading(false);
        if (!res.ok) {
          toast({ title: "Reset failed", description: res.error, variant: "error" });
          return;
        }
        onClose();
        router.push("/dashboard");
        toast({ title: "Demo data reset", description: "The original sample dataset has been restored." });
      }}
    />
  );
}
