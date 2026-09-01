export function safeNextPath(raw?: string | null): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return "/";
  if (raw.startsWith("/auth/") || raw.startsWith("/api/")) return "/";
  return raw;
}
