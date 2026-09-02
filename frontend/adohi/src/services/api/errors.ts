import type { ApiErrorBody } from "./types";

export class AdohiApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly correlationId?: string;
  readonly details?: Record<string, unknown>;

  constructor(status: number, body?: ApiErrorBody | null, fallback?: string) {
    const code = body?.error.code ?? (status === 401 ? "UNAUTHENTICATED" : "INTERNAL_ERROR");
    super(userMessage(status, code, body?.error.message ?? fallback));
    this.name = "AdohiApiError";
    this.status = status;
    this.code = code;
    this.correlationId = body?.correlationId;
    this.details = body?.error.details;
  }
}

export function userMessage(status: number, code?: string, serverMessage?: string): string {
  if (status === 401 || code === "UNAUTHENTICATED") {
    if (serverMessage && /payload|content storage/i.test(serverMessage)) {
      return "You're still signed in. Content storage rejected that request.";
    }
    return "Your session has expired. Sign in again.";
  }
  if (status === 403 || code === "FORBIDDEN" || code === "INVALID_CONTEXT") {
    return "You don't have access to this Space.";
  }
  if (status === 404 || code === "NOT_FOUND") {
    return "This item is no longer available.";
  }
  if (code === "INVALID_STATE") {
    if (serverMessage === "Payload content provider is not configured") {
      return "Content storage isn't connected yet.";
    }
    if (serverMessage === "Payload is not reachable") {
      return "Content storage isn't running.";
    }
    if (serverMessage === "Payload content request was rejected") {
      return "You're still signed in. Content storage rejected that request.";
    }
    return serverMessage || "This isn't available yet.";
  }
  if (status === 409 || code === "CONFLICT") {
    return serverMessage || "This changed while you were editing. Review the latest version.";
  }
  if (status === 422 || status === 400 || code === "VALIDATION_ERROR") {
    return serverMessage || "Please check what you entered and try again.";
  }
  if (status === 429) {
    return "You're going a bit fast. Try again in a moment.";
  }
  if (status >= 500) {
    return "Adohi is temporarily unavailable. Try again shortly.";
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "You're offline. Safe changes stay on this device.";
  }
  return serverMessage || "Something went wrong.";
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof AdohiApiError && error.status === 401;
}

export function isInvalidSpaceContext(error: unknown): boolean {
  return error instanceof AdohiApiError && (error.code === "INVALID_CONTEXT" || (error.status === 403 && error.code === "FORBIDDEN"));
}
