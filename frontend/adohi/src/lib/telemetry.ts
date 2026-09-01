type TelemetryEvent =
  | "api.unavailable"
  | "auth.failure"
  | "sync.failure"
  | "content.failure"
  | "mutation.failure";

export function trackFailure(event: TelemetryEvent, detail?: { status?: number; code?: string; path?: string }): void {
  if (typeof console === "undefined") return;
  console.warn("[adohi]", event, {
    status: detail?.status,
    code: detail?.code,
    path: detail?.path,
  });
}
