import { Suspense } from "react";
import { StartPage } from "@/features/onboarding/StartPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="page"><p>Loading…</p></div>}>
      <StartPage />
    </Suspense>
  );
}
