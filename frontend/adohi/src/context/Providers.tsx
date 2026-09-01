"use client";

import type { ReactNode } from "react";
import { AppProvider } from "./AppProvider";
import { RegisterServiceWorker } from "@/components/shell/RegisterServiceWorker";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <AppProvider>
      {children}
      <RegisterServiceWorker />
    </AppProvider>
  );
}
