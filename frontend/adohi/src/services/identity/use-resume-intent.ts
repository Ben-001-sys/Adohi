"use client";

import { useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { parseContinueIntent, type ContinueIntent } from "@/services/identity/continue";

export function useResumeIntent(
  enabled: boolean,
  intents: ContinueIntent | ContinueIntent[],
  onResume: (intent: ContinueIntent) => void | Promise<void>,
) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const done = useRef(false);
  const resumeRef = useRef(onResume);
  resumeRef.current = onResume;
  const wanted = (Array.isArray(intents) ? intents : [intents]).join(",");

  useEffect(() => {
    if (!enabled || done.current) return;
    const intent = parseContinueIntent(searchParams.get("intent"));
    if (!intent || !wanted.split(",").includes(intent)) return;
    done.current = true;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("intent");
    params.delete("converted");
    params.delete("auth");
    const search = params.toString();
    router.replace(`${window.location.pathname}${search ? `?${search}` : ""}`);
    void resumeRef.current(intent);
  }, [enabled, router, searchParams, wanted]);
}
