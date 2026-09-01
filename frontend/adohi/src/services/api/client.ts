import { apiBasePath } from "@/config/runtime";
import { trackFailure } from "@/lib/telemetry";
import { AdohiApiError } from "./errors";
import type { ApiErrorBody } from "./types";

export type RequestOptions = {
  method?: string;
  body?: unknown;
  spaceId?: string | null;
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

function correlationId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `web-${Date.now()}`;
}

export async function adohiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Correlation-Id": correlationId(),
    ...options.headers,
  };
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (options.spaceId) {
    headers["X-Adohi-Space-Id"] = options.spaceId;
  }

  const url = `${apiBasePath()}${path.startsWith("/") ? path : `/${path}`}`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? (options.body !== undefined ? "POST" : "GET"),
      headers,
      body: options.body === undefined ? undefined : options.body instanceof FormData ? options.body : JSON.stringify(options.body),
      credentials: "same-origin",
      cache: "no-store",
      signal: options.signal,
    });
  } catch {
    trackFailure("api.unavailable", { path });
    throw new AdohiApiError(0, null, "You're offline. Safe changes stay on this device.");
  }

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as ApiErrorBody & T) : null;
  if (!response.ok) {
    const error = new AdohiApiError(response.status, parsed);
    if (response.status === 401) trackFailure("auth.failure", { status: response.status, path });
    else if (path.startsWith("/content")) trackFailure("content.failure", { status: response.status, path, code: error.code });
    else trackFailure("mutation.failure", { status: response.status, path, code: error.code });
    throw error;
  }
  return parsed as T;
}

export const api = {
  get: <T>(path: string, spaceId?: string | null) => adohiFetch<T>(path, { method: "GET", spaceId }),
  post: <T>(path: string, body?: unknown, spaceId?: string | null) =>
    adohiFetch<T>(path, { method: "POST", body: body ?? {}, spaceId }),
  put: <T>(path: string, body?: unknown, spaceId?: string | null) =>
    adohiFetch<T>(path, { method: "PUT", body: body ?? {}, spaceId }),
  patch: <T>(path: string, body?: unknown, spaceId?: string | null) =>
    adohiFetch<T>(path, { method: "PATCH", body: body ?? {}, spaceId }),
  delete: <T>(path: string, spaceId?: string | null) => adohiFetch<T>(path, { method: "DELETE", spaceId }),
};
