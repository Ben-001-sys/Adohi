import { timingSafeEqual } from "node:crypto";
import type { AuthStrategyFunction } from "payload";

const SERVICE_EMAIL = "adohi-core-service@example.com";

function headerMatchesServiceToken(value: string | null, expected: string): boolean {
  if (!value || !expected) return false;
  const candidates = [`users API-Key ${expected}`, `Bearer ${expected}`, expected];
  const got = Buffer.from(value);
  return candidates.some((candidate) => {
    const want = Buffer.from(candidate);
    return got.length === want.length && timingSafeEqual(got, want);
  });
}

export const authenticateAdohiService: AuthStrategyFunction = async ({ payload, headers }) => {
  const expected = process.env.PAYLOAD_SERVICE_TOKEN?.trim() ?? "";
  const header =
    headers.get("authorization") ??
    headers.get("Authorization") ??
    headers.get("x-adohi-service-key");
  if (!headerMatchesServiceToken(header, expected)) {
    return { user: null };
  }
  const found = await payload.find({
    collection: "users",
    where: { email: { equals: SERVICE_EMAIL } },
    limit: 1,
    overrideAccess: true,
  });
  const user = found.docs[0];
  if (!user) {
    return { user: null };
  }
  return {
    user: {
      ...user,
      collection: "users",
      _strategy: "adohi-service",
    },
  };
};
