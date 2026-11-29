"use client";

import { createContext, useContext } from "react";
import type { Viewer } from "@/lib/auth";

const ViewerContext = createContext<Viewer | null>(null);

/** Provided by each role's server layout after it verifies the session. */
export function ViewerProvider({ viewer, children }: { viewer: Viewer | null; children: React.ReactNode }) {
  return <ViewerContext.Provider value={viewer}>{children}</ViewerContext.Provider>;
}

/** The signed-in account, or null on public pages. */
export function useViewer() {
  return useContext(ViewerContext);
}
