export function mediaId(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string" && value.trim()) {
    const trimmed = value.trim();
    if (trimmed.startsWith("{") || trimmed === "null" || trimmed === "undefined") return null;
    return trimmed;
  }
  if (value && typeof value === "object") {
    const row = value as Record<string, unknown>;
    if ("id" in row) return mediaId(row.id);
    if ("media" in row) return mediaId(row.media);
    if ("image" in row) return mediaId(row.image);
  }
  return null;
}

export function mediaFileUrl(value: unknown): string | null {
  if (typeof value === "string" && (value.startsWith("http://") || value.startsWith("https://") || value.startsWith("/api/"))) {
    return value;
  }
  const id = mediaId(value);
  if (!id) return null;
  if (id.startsWith("http://") || id.startsWith("https://") || id.startsWith("/api/")) return id;
  if (id.includes("/")) return null;
  return `/api/v1/content/media/${id}/file`;
}
