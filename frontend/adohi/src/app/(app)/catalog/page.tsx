"use client";

import { CatalogPage } from "@/features/ops/OpsPages";
import { LiveCatalogPage } from "@/features/commerce/LiveCommerce";
import { useApp } from "@/context/AppProvider";

export default function Page() {
  const app = useApp();
  if (app.dataMode === "live") return <LiveCatalogPage />;
  return <CatalogPage />;
}
