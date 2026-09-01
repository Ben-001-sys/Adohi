import { Inject, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, QueryFailedError, Repository } from "typeorm";
import { AccountEntity } from "../accounts/persistence/account.entity";
import { AuditService } from "../audit/audit.service";
import { BrandEntity } from "../brands/persistence/brand.entity";
import {
  AccountStatus,
  AccountType,
  BrandStatus,
  DEFAULT_BRAND_NAME,
  DEFAULT_BRAND_SLUG,
  IdentityProviderName,
  IdentityReferenceStatus,
  MembershipStatus,
  PlatformRole,
  PrincipalStatus,
  SpaceStatus,
  SpaceType,
} from "../common/enums";
import { notFound, unauthenticated } from "../common/errors";
import { generateId } from "../common/ids";
import { allocateUniqueSpaceSlug } from "../spaces/space-slug";
import { IDENTITY_PROVIDER } from "../common/tokens";
import { MembershipEntity } from "../memberships/persistence/membership.entity";
import { RoleBindingEntity } from "../memberships/persistence/role-binding.entity";
import { SpaceEntity } from "../spaces/persistence/space.entity";
import type { Principal } from "./domain/principal";
import type { IdentityProvider } from "./identity-provider";
import { IdentityReferenceEntity } from "./persistence/identity-reference.entity";
import { PrincipalEntity } from "./persistence/principal.entity";

@Injectable()
export class IdentityService {
  constructor(
    @Inject(IDENTITY_PROVIDER) private readonly identityProvider: IdentityProvider,
    @InjectRepository(PrincipalEntity) private readonly principals: Repository<PrincipalEntity>,
    @InjectRepository(IdentityReferenceEntity)
    private readonly identityRefs: Repository<IdentityReferenceEntity>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  toPrincipal(entity: PrincipalEntity): Principal {
    return {
      id: entity.id,
      status: entity.status,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      metadata: entity.metadata ?? {},
    };
  }

  async requireActivePrincipal(id: string): Promise<Principal> {
    return this.requireActive(id);
  }

  async requireById(id: string): Promise<Principal> {
    const row = await this.principals.findOne({ where: { id } });
    if (!row || row.status === PrincipalStatus.DISABLED) {
      throw notFound("Principal");
    }
    return this.toPrincipal(row);
  }

  async findByEmail(email: string): Promise<Principal | null> {
    const normalized = email.trim().toLowerCase();
    if (!normalized) {
      return null;
    }
    const row = await this.principals
      .createQueryBuilder("principal")
      .where("lower(principal.metadata->>'email') = :email", { email: normalized })
      .andWhere("principal.status != :disabled", { disabled: PrincipalStatus.DISABLED })
      .getOne();
    return row ? this.toPrincipal(row) : null;
  }

  async ensureFromEmail(email: string, correlationId: string): Promise<Principal> {
    const existing = await this.findByEmail(email);
    if (existing) {
      return existing;
    }
    const normalized = email.trim().toLowerCase();
    return this.provision(IdentityProviderName.INVITE, normalized, correlationId, { email: normalized });
  }

  private async attachIdentity(principalId: string, provider: string, subject: string): Promise<void> {
    const existing = await this.identityRefs.findOne({ where: { provider, subject } });
    if (existing) {
      return;
    }
    await this.identityRefs.save(
      this.identityRefs.create({
        id: generateId(),
        principalId,
        provider,
        subject,
        status: IdentityReferenceStatus.ACTIVE,
      }),
    );
  }

  async resolveFromToken(token: string, correlationId: string): Promise<Principal> {
    const identity = await this.identityProvider.validate(token);
    return this.resolveFromExternalIdentity(identity, correlationId);
  }

  async resolveFromExternalIdentity(
    identity: { provider: string; subject: string; existingPrincipalId?: string; email?: string; name?: string },
    correlationId: string,
    metadata?: Record<string, unknown>,
  ): Promise<Principal> {
    if (identity.existingPrincipalId) {
      return this.requireActive(identity.existingPrincipalId);
    }

    const reference = await this.identityRefs.findOne({
      where: { provider: identity.provider, subject: identity.subject },
    });
    if (reference) {
      if (reference.status !== IdentityReferenceStatus.ACTIVE) {
        throw unauthenticated("Identity reference is revoked");
      }
      const principal = await this.requireActive(reference.principalId);
      await this.mergeDisplayMetadata(principal.id, metadata ?? identity);
      return principal;
    }

    const email = identity.email ?? (typeof metadata?.email === "string" ? metadata.email : undefined);
    if (email) {
      const invited = await this.findByEmail(email);
      if (invited) {
        await this.attachIdentity(invited.id, identity.provider, identity.subject);
        await this.mergeDisplayMetadata(invited.id, metadata ?? identity);
        return invited;
      }
    }

    try {
      const principal = await this.provision(
        identity.provider,
        identity.subject,
        correlationId,
        metadata ?? identity,
      );
      return principal;
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      const existing = await this.identityRefs.findOne({
        where: { provider: identity.provider, subject: identity.subject },
      });
      if (!existing) {
        throw unauthenticated("Identity mapping conflict");
      }
      return this.requireActive(existing.principalId);
    }
  }

  private async requireActive(id: string): Promise<Principal> {
    const existing = await this.principals.findOne({ where: { id } });
    if (!existing) {
      throw unauthenticated("Unknown principal");
    }
    if (existing.status !== PrincipalStatus.ACTIVE) {
      throw unauthenticated("Principal is not active");
    }
    return this.toPrincipal(existing);
  }

  private async mergeDisplayMetadata(
    principalId: string,
    source: Record<string, unknown>,
  ): Promise<void> {
    const email = typeof source.email === "string" ? source.email : undefined;
    const name = typeof source.name === "string" ? source.name : undefined;
    if (!email && !name) {
      return;
    }
    const patch: Record<string, unknown> = {};
    if (email) {
      patch.email = email;
    }
    if (name) {
      patch.name = name;
    }
    await this.updateMetadata(principalId, patch);
  }

  async updateMetadata(
    principalId: string,
    patch: Record<string, unknown>,
  ): Promise<Principal> {
    const row = await this.principals.findOne({ where: { id: principalId } });
    if (!row) {
      throw notFound("Principal");
    }
    row.metadata = { ...row.metadata, ...patch };
    return this.toPrincipal(await this.principals.save(row));
  }

  private async provision(
    provider: string,
    subject: string,
    correlationId: string,
    display?: Record<string, unknown>,
  ): Promise<Principal> {
    return this.dataSource.transaction(async (manager) => {
      const displayMeta: Record<string, unknown> = { lastSpaceId: null };
      if (typeof display?.email === "string") {
        displayMeta.email = display.email;
      }
      if (typeof display?.name === "string") {
        displayMeta.name = display.name;
      }
      const principal = manager.create(PrincipalEntity, {
        id: generateId(),
        status: PrincipalStatus.ACTIVE,
        metadata: displayMeta,
      });
      await manager.save(principal);

      const identityRef = manager.create(IdentityReferenceEntity, {
        id: generateId(),
        principalId: principal.id,
        provider,
        subject,
        status: IdentityReferenceStatus.ACTIVE,
      });
      await manager.save(identityRef);

      const brand = await this.ensureBrand(manager);
      const account = manager.create(AccountEntity, {
        id: generateId(),
        name: "Personal Account",
        type: AccountType.PERSONAL,
        status: AccountStatus.ACTIVE,
        ownerPrincipalId: principal.id,
      });
      await manager.save(account);

      const slug = await allocateUniqueSpaceSlug(
        async (value) => Boolean(await manager.findOne(SpaceEntity, { where: { slug: value } })),
        "personal",
      );
      const space = manager.create(SpaceEntity, {
        id: generateId(),
        accountId: account.id,
        brandId: brand.id,
        name: "Personal Space",
        slug,
        type: SpaceType.PERSONAL,
        status: SpaceStatus.ACTIVE,
      });
      await manager.save(space);

      const membership = manager.create(MembershipEntity, {
        id: generateId(),
        principalId: principal.id,
        spaceId: space.id,
        status: MembershipStatus.ACTIVE,
      });
      await manager.save(membership);

      await manager.save(
        manager.create(RoleBindingEntity, {
          id: generateId(),
          principalId: principal.id,
          spaceId: space.id,
          role: PlatformRole.OWNER,
          scope: null,
        }),
      );

      principal.metadata = { ...displayMeta, lastSpaceId: space.id };
      await manager.save(principal);

      const ctx = { accountId: account.id, brandId: brand.id, spaceId: space.id };
      await this.audit.record(manager, {
        actorPrincipalId: principal.id,
        action: "principal.created",
        targetType: "Principal",
        targetId: principal.id,
        context: ctx,
        correlationId,
        metadata: { provider, subject },
      });
      await this.audit.record(manager, {
        actorPrincipalId: principal.id,
        action: "identity_reference.created",
        targetType: "IdentityReference",
        targetId: identityRef.id,
        context: ctx,
        correlationId,
        metadata: { provider, subject },
      });
      await this.audit.record(manager, {
        actorPrincipalId: principal.id,
        action: "account.created",
        targetType: "Account",
        targetId: account.id,
        context: ctx,
        correlationId,
      });
      await this.audit.record(manager, {
        actorPrincipalId: principal.id,
        action: "space.created",
        targetType: "Space",
        targetId: space.id,
        context: ctx,
        correlationId,
      });
      await this.audit.record(manager, {
        actorPrincipalId: principal.id,
        action: "membership.created",
        targetType: "Membership",
        targetId: membership.id,
        context: ctx,
        correlationId,
      });
      await this.audit.record(manager, {
        actorPrincipalId: principal.id,
        action: "role.assigned",
        targetType: "RoleBinding",
        targetId: principal.id,
        context: ctx,
        correlationId,
        metadata: { role: PlatformRole.OWNER },
      });

      return this.toPrincipal(principal);
    });
  }

  private async ensureBrand(manager: EntityManager): Promise<BrandEntity> {
    const existing = await manager.findOne(BrandEntity, {
      where: { slug: DEFAULT_BRAND_SLUG },
    });
    if (existing) {
      return existing;
    }
    return manager.save(
      manager.create(BrandEntity, {
        id: generateId(),
        name: DEFAULT_BRAND_NAME,
        slug: DEFAULT_BRAND_SLUG,
        status: BrandStatus.ACTIVE,
      }),
    );
  }
}

function isUniqueViolation(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) {
    return false;
  }
  const driverError = error.driverError as { code?: string; constraint?: string; detail?: string };
  if (driverError.code !== "23505") {
    return false;
  }
  const constraint = driverError.constraint ?? "";
  const detail = driverError.detail ?? "";
  return (
    constraint.includes("identity_references") ||
    detail.includes("identity_references") ||
    constraint.includes("provider_subject")
  );
}
