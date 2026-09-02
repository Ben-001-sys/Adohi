export type PrincipalPublicLabel = {
  username: string;
  displayName: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function emailLocalPart(email: string): string {
  if (!email.includes("@")) return "";
  return email.split("@")[0]?.trim() ?? "";
}

export function principalPublicLabel(
  metadata: Record<string, unknown> | undefined,
  fallback: string,
): PrincipalPublicLabel {
  const username = text(metadata?.username);
  const name = text(metadata?.name);
  const fromEmail = emailLocalPart(text(metadata?.email));
  const resolvedUsername = username || fromEmail || fallback;
  return {
    username: resolvedUsername,
    displayName: name || resolvedUsername,
  };
}
