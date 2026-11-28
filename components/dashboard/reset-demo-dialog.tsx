"use client";

import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { resetDemoData } from "@/lib/services/donations";

export function ResetDemoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const router = useRouter();
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Reset demo data?"
      description="This restores the original sample donations, organizations, profile and preferences. Anything you created or changed in this browser will be removed."
      confirmLabel="Reset demo"
      tone="danger"
      icon={
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-danger-soft text-danger-ink">
          <RotateCcw className="size-5" aria-hidden />
        </span>
      }
      onConfirm={() => {
        resetDemoData();
        onClose();
        router.push("/dashboard");
        toast({ title: "Demo data reset", description: "The original sample dataset has been restored." });
      }}
    />
  );
}
