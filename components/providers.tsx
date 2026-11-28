"use client";

import { MotionConfig } from "motion/react";
import { useEffect } from "react";
import { ToastProvider } from "@/components/ui/toast";
import { usePreferences } from "@/lib/hooks";

export function Providers({ children }: { children: React.ReactNode }) {
  const { display } = usePreferences();

  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", display.reduceMotion);
  }, [display.reduceMotion]);

  return (
    <MotionConfig reducedMotion={display.reduceMotion ? "always" : "user"}>
      <ToastProvider>{children}</ToastProvider>
    </MotionConfig>
  );
}
