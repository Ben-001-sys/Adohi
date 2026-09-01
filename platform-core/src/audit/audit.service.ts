import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { generateId } from "../common/ids";
import { AuditEventEntity } from "./persistence/audit-event.entity";

export type AuditInput = {
  actorPrincipalId?: string | null;
  action: string;
  targetType: string;
  targetId: string;
  context?: Record<string, unknown>;
  reason?: string | null;
  correlationId: string;
  metadata?: Record<string, unknown>;
};

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditEventEntity)
    private readonly audits: Repository<AuditEventEntity>,
  ) {}

  async record(manager: EntityManager, input: AuditInput): Promise<AuditEventEntity> {
    const row = manager.create(AuditEventEntity, {
      id: generateId(),
      actorPrincipalId: input.actorPrincipalId ?? null,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      context: input.context ?? {},
      reason: input.reason ?? null,
      correlationId: input.correlationId,
      metadata: input.metadata ?? {},
    });
    return manager.save(row);
  }

  async query(params: {
    actorPrincipalId?: string;
    targetType?: string;
    targetId?: string;
    spaceId?: string;
    accountId?: string;
    limit?: number;
  }): Promise<AuditEventEntity[]> {
    const qb = this.audits.createQueryBuilder("audit").orderBy("audit.occurredAt", "DESC");
    if (params.actorPrincipalId) {
      qb.andWhere("audit.actorPrincipalId = :actorPrincipalId", {
        actorPrincipalId: params.actorPrincipalId,
      });
    }
    if (params.targetType) {
      qb.andWhere("audit.targetType = :targetType", { targetType: params.targetType });
    }
    if (params.targetId) {
      qb.andWhere("audit.targetId = :targetId", { targetId: params.targetId });
    }
    if (params.spaceId) {
      qb.andWhere("audit.context ->> 'spaceId' = :spaceId", { spaceId: params.spaceId });
    }
    if (params.accountId) {
      qb.andWhere("audit.context ->> 'accountId' = :accountId", { accountId: params.accountId });
    }
    qb.take(Math.min(params.limit ?? 50, 200));
    return qb.getMany();
  }
}
