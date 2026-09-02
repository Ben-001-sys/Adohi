import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, IsNull, Repository } from "typeorm";
import { AuditService } from "../audit/audit.service";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { ConfigurationScopeType, ConfigurationStatus } from "../common/enums";
import { forbidden, notFound } from "../common/errors";
import { generateId } from "../common/ids";
import type { Principal } from "../identity/domain/principal";
import { validateConfigurationValue } from "./configuration.registry";
import { ConfigurationEntity } from "./persistence/configuration.entity";

@Injectable()
export class ConfigurationService {
  constructor(
    @InjectRepository(ConfigurationEntity)
    private readonly configurations: Repository<ConfigurationEntity>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async get(
    ctx: AuthorizationContext,
    query: { key: string; scopeType: ConfigurationScopeType; scopeId?: string },
  ): Promise<ConfigurationEntity> {
    this.assertScopeVisible(ctx, query.scopeType, query.scopeId);
    const row = await this.configurations.findOne({
      where: {
        key: query.key,
        scopeType: query.scopeType,
        scopeId: query.scopeId ?? IsNull(),
      },
    });
    if (!row) {
      throw notFound("Configuration");
    }
    return row;
  }

  async set(
    actor: Principal,
    ctx: AuthorizationContext,
    input: {
      key: string;
      value: unknown;
      scopeType: ConfigurationScopeType;
      scopeId?: string;
    },
    correlationId: string,
  ): Promise<ConfigurationEntity> {
    if (!ctx.capabilities.includes("configuration.manage")) {
      throw forbidden();
    }
    this.assertScopeVisible(ctx, input.scopeType, input.scopeId);
    validateConfigurationValue(input.key, input.scopeType, input.value);
    return this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(ConfigurationEntity, {
        where: {
          key: input.key,
          scopeType: input.scopeType,
          scopeId: input.scopeId ?? IsNull(),
        },
      });
      let saved: ConfigurationEntity;
      if (existing) {
        existing.value = input.value;
        existing.version += 1;
        existing.status = ConfigurationStatus.ACTIVE;
        saved = await manager.save(existing);
      } else {
        saved = await manager.save(
          manager.create(ConfigurationEntity, {
            id: generateId(),
            key: input.key,
            value: input.value,
            scopeType: input.scopeType,
            scopeId: input.scopeId ?? null,
            version: 1,
            status: ConfigurationStatus.ACTIVE,
          }),
        );
      }
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "configuration.updated",
        targetType: "Configuration",
        targetId: saved.id,
        context: {
          spaceId: ctx.space?.id,
          accountId: ctx.account?.id,
          brandId: ctx.brand?.id,
        },
        correlationId,
        metadata: { key: input.key, version: saved.version, scopeType: input.scopeType },
      });
      return saved;
    });
  }

  async valueFor(
    key: string,
    scopeType: ConfigurationScopeType,
    scopeId: string,
    fallback: string,
  ): Promise<string> {
    const row = await this.configurations.findOne({
      where: { key, scopeType, scopeId, status: ConfigurationStatus.ACTIVE },
    });
    return typeof row?.value === "string" && row.value.length ? row.value : fallback;
  }

  async spaceIdsWith(key: string, value: string): Promise<string[]> {
    const rows = await this.configurations.find({
      where: { key, scopeType: ConfigurationScopeType.SPACE, status: ConfigurationStatus.ACTIVE },
    });
    return rows
      .filter((row) => row.scopeId && configValueEquals(row.value, value))
      .map((row) => row.scopeId as string);
  }

  async spaceVisibility(spaceId: string): Promise<"private" | "unlisted" | "public"> {
    const value = await this.valueFor("space.visibility", ConfigurationScopeType.SPACE, spaceId, "private");
    if (configValueEquals(value, "public")) return "public";
    if (configValueEquals(value, "unlisted")) return "unlisted";
    return "private";
  }

  async spaceJoinPolicy(spaceId: string): Promise<"invite_only" | "anyone" | "approval_required"> {
    const value = await this.valueFor("space.join_policy", ConfigurationScopeType.SPACE, spaceId, "invite_only");
    if (configValueEquals(value, "anyone")) return "anyone";
    if (configValueEquals(value, "approval_required")) return "approval_required";
    return "invite_only";
  }

  async spaceDescription(spaceId: string): Promise<string> {
    const row = await this.configurations.findOne({
      where: {
        key: "space.description",
        scopeType: ConfigurationScopeType.SPACE,
        scopeId: spaceId,
        status: ConfigurationStatus.ACTIVE,
      },
    });
    return typeof row?.value === "string" ? row.value : "";
  }

  private assertScopeVisible(
    ctx: AuthorizationContext,
    scopeType: ConfigurationScopeType,
    scopeId?: string,
  ): void {
    if (scopeType === ConfigurationScopeType.PLATFORM) {
      return;
    }
    if (scopeType === ConfigurationScopeType.SPACE && ctx.space?.id === scopeId) {
      return;
    }
    if (scopeType === ConfigurationScopeType.ACCOUNT && ctx.account?.id === scopeId) {
      return;
    }
    if (scopeType === ConfigurationScopeType.BRAND && ctx.brand?.id === scopeId) {
      return;
    }
    throw forbidden();
  }
}

function configValueEquals(stored: unknown, expected: string): boolean {
  if (stored === expected) return true;
  if (typeof stored === "string" && stored.trim() === expected) return true;
  return false;
}
