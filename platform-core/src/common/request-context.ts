import type { Request } from "express";
import type { AuthorizationContext } from "../authorization/authorization-context";
import type { Principal } from "../identity/domain/principal";
import { CORRELATION_HEADER } from "./correlation.middleware";

export type AuthedRequest = Request & {
  principal?: Principal;
  authz?: AuthorizationContext;
};

export function correlationIdOf(req: Request): string {
  return String(req.headers[CORRELATION_HEADER] ?? "");
}

const SPACE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function spaceHintOf(req: Request): string | undefined {
  const header = req.header("x-adohi-space-id")?.trim();
  if (!header || !SPACE_ID.test(header)) {
    return undefined;
  }
  return header;
}
