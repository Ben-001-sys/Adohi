import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { EntitlementStatus, EntitlementSubjectType } from "../common/enums";
import { generateId } from "../common/ids";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { EntitlementEntity } from "./persistence/entitlement.entity";
import { isEntitlementEffective } from "./entitlement.rules";

@Injectable()
export class EntitlementsService {
  constructor(
    @InjectRepository(EntitlementEntity)
    private readonly entitlements: Repository<EntitlementEntity>,
  ) {}

  async grant(
    manager: EntityManager,
    input: {
      subjectType: EntitlementSubjectType;
      subjectId: string;
      capability: string;
      source: string;
      scopeType?: string | null;
      scopeId?: string | null;
      startsAt?: Date | null;
      expiresAt?: Date | null;
    },
  ): Promise<EntitlementEntity> {
    const row = manager.create(EntitlementEntity, {
      id: generateId(),
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      capability: input.capability,
      source: input.source,
      scopeType: input.scopeType ?? null,
      scopeId: input.scopeId ?? null,
      status: EntitlementStatus.ACTIVE,
      startsAt: input.startsAt ?? null,
      expiresAt: input.expiresAt ?? null,
    });
    return manager.save(row);
  }

  async listForContext(ctx: AuthorizationContext): Promise<EntitlementEntity[]> {
    const subjectIds: Array<{ type: EntitlementSubjectType; id: string }> = [
      { type: EntitlementSubjectType.PRINCIPAL, id: ctx.principal.id },
    ];
    if (ctx.account) {
      subjectIds.push({ type: EntitlementSubjectType.ACCOUNT, id: ctx.account.id });
    }
    if (ctx.space) {
      subjectIds.push({ type: EntitlementSubjectType.SPACE, id: ctx.space.id });
    }
    if (ctx.membership) {
      subjectIds.push({ type: EntitlementSubjectType.MEMBERSHIP, id: ctx.membership.id });
    }
    const rows = await this.entitlements
      .createQueryBuilder("e")
      .where(
        subjectIds
          .map((_, index) => `(e.subjectType = :t${index} AND e.subjectId = :i${index})`)
          .join(" OR "),
        Object.fromEntries(
          subjectIds.flatMap((item, index) => [
            [`t${index}`, item.type],
            [`i${index}`, item.id],
          ]),
        ),
      )
      .getMany();
    const now = new Date();
    return rows.filter((row) =>
      isEntitlementEffective(row.status, now, row.startsAt, row.expiresAt),
    );
  }

  async extraCapabilities(ctx: AuthorizationContext): Promise<string[]> {
    const rows = await this.listForContext(ctx);
    return [...new Set(rows.map((row) => row.capability))];
  }
}
