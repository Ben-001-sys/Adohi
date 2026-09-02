"use client";

import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppProvider";
import { entryContextFromPath, onboardingCopy } from "@/services/identity/continue";

const HIDDEN = new Set(["/start", "/login", "/welcome", "/auth"]);

export function FirstRunBanner() {
  const app = useApp();
  const pathname = usePathname();
  if (app.dataMode !== "live") return null;
  if (!app.authenticated || !app.ready) return null;
  if (app.onboardingCompleted) return null;
  if (HIDDEN.has(pathname) || pathname.startsWith("/auth/")) return null;

  const copy = onboardingCopy(entryContextFromPath(pathname));

  return (
    <aside className="first-run-banner" aria-label="First-run welcome">
      <div>
        <strong>{copy.kicker}</strong>
        <p>{copy.body}</p>
      </div>
      <button type="button" className="button small" onClick={() => void app.completeOnboarding()}>
        Continue
      </button>
    </aside>
  );
}
