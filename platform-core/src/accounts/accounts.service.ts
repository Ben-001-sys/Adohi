import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
import { AuditService } from "../audit/audit.service";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { AccountStatus, AccountType, MembershipStatus } from "../common/enums";
import { forbidden, notFound } from "../common/errors";
import { generateId } from "../common/ids";
import type { Principal } from "../identity/domain/principal";
import { MembershipEntity } from "../memberships/persistence/membership.entity";
import { SpaceEntity } from "../spaces/persistence/space.entity";
import { assertAccountName, assertAccountType } from "./account.rules";
import { AccountEntity } from "./persistence/account.entity";

@Injectable()
export class AccountsService {
  constructor(
    @InjectRepository(AccountEntity) private readonly accounts: Repository<AccountEntity>,
    @InjectRepository(MembershipEntity) private readonly memberships: Repository<MembershipEntity>,
    @InjectRepository(SpaceEntity) private readonly spaces: Repository<SpaceEntity>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async create(
    actor: Principal,
    input: { name: string; type: AccountType },
    correlationId: string,
  ): Promise<AccountEntity> {
    assertAccountName(input.name);
    assertAccountType(input.type);
    return this.dataSource.transaction(async (manager) => {
      const account = await manager.save(
        manager.create(AccountEntity, {
          id: generateId(),
          name: input.name.trim(),
          type: input.type,
          status: AccountStatus.ACTIVE,
          ownerPrincipalId: actor.id,
        }),
      );
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "account.created",
        targetType: "Account",
        targetId: account.id,
        context: { accountId: account.id },
        correlationId,
      });
      return account;
    });
  }

  async listAccessible(actor: Principal): Promise<AccountEntity[]> {
    const owned = await this.accounts.find({ where: { ownerPrincipalId: actor.id } });
    const memberships = await this.memberships.find({
      where: { principalId: actor.id, status: MembershipStatus.ACTIVE },
    });
    const spaceIds = memberships.map((item) => item.spaceId);
    if (spaceIds.length === 0) {
      return owned;
    }
    const spaces = await this.spaces.find({ where: { id: In(spaceIds) } });
    const accountIds = [...new Set(spaces.map((space) => space.accountId))];
    const viaMembership = await this.accounts.find({ where: { id: In(accountIds) } });
    const byId = new Map<string, AccountEntity>();
    for (const account of [...owned, ...viaMembership]) {
      byId.set(account.id, account);
    }
    return [...byId.values()];
  }

  async get(actor: Principal, ctx: AuthorizationContext | undefined, id: string): Promise<AccountEntity> {
    const account = await this.accounts.findOne({ where: { id } });
    if (!account) {
      throw notFound("Account");
    }
    if (!(await this.canView(actor, ctx, account))) {
      throw forbidden();
    }
    return account;
  }

  async update(
    actor: Principal,
    ctx: AuthorizationContext | undefined,
    id: string,
    input: { name?: string; status?: AccountStatus },
    correlationId: string,
  ): Promise<AccountEntity> {
    const account = await this.accounts.findOne({ where: { id } });
    if (!account) {
      throw notFound("Account");
    }
    if (!this.canManage(actor, ctx, account)) {
      throw forbidden();
    }
    if (input.name) {
      assertAccountName(input.name);
      account.name = input.name.trim();
    }
    if (input.status) {
      account.status = input.status;
    }
    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(account);
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "account.updated",
        targetType: "Account",
        targetId: saved.id,
        context: { accountId: saved.id, spaceId: ctx?.space?.id },
        correlationId,
        metadata: { ...input },
      });
      return saved;
    });
  }

  canManage(actor: Principal, ctx: AuthorizationContext | undefined, account: AccountEntity): boolean {
    if (account.ownerPrincipalId === actor.id) {
      return true;
    }
    return Boolean(
      ctx?.account?.id === account.id && ctx.capabilities.includes("account.manage"),
    );
  }

  private async canView(
    actor: Principal,
    ctx: AuthorizationContext | undefined,
    account: AccountEntity,
  ): Promise<boolean> {
    if (account.ownerPrincipalId === actor.id) {
      return true;
    }
    if (ctx?.account?.id === account.id) {
      return true;
    }
    const spaces = await this.spaces.find({ where: { accountId: account.id } });
    if (spaces.length === 0) {
      return false;
    }
    const membership = await this.memberships.findOne({
      where: {
        principalId: actor.id,
        spaceId: In(spaces.map((space) => space.id)),
        status: MembershipStatus.ACTIVE,
      },
    });
    return Boolean(membership);
  }
}
