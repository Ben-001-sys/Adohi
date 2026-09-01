import type { Repository } from "typeorm";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { forbidden, invalidContext, notFound } from "../common/errors";

export function requireSpace(ctx: AuthorizationContext) {
  if (!ctx.space) {
    throw invalidContext();
  }
  return ctx.space;
}

export async function requireOwned<T extends { id: string; spaceId: string }>(
  repo: Repository<T>,
  id: string,
  spaceId: string,
  label: string,
): Promise<T> {
  const row = await repo.findOne({ where: { id } as never });
  if (!row) {
    throw notFound(label);
  }
  if (row.spaceId !== spaceId) {
    throw forbidden();
  }
  return row;
}
