import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { AuditService } from "../audit/audit.service";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { BrandStatus, DEFAULT_BRAND_NAME, DEFAULT_BRAND_SLUG } from "../common/enums";
import { forbidden, notFound, validationError } from "../common/errors";
import { generateId, slugify } from "../common/ids";
import type { Principal } from "../identity/domain/principal";
import { BrandEntity } from "./persistence/brand.entity";

@Injectable()
export class BrandsService {
  constructor(
    @InjectRepository(BrandEntity) private readonly brands: Repository<BrandEntity>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async ensureDefault(): Promise<BrandEntity> {
    const existing = await this.brands.findOne({ where: { slug: DEFAULT_BRAND_SLUG } });
    if (existing) {
      return existing;
    }
    return this.brands.save(
      this.brands.create({
        id: generateId(),
        name: DEFAULT_BRAND_NAME,
        slug: DEFAULT_BRAND_SLUG,
        status: BrandStatus.ACTIVE,
      }),
    );
  }

  async get(id: string): Promise<BrandEntity> {
    const brand = await this.brands.findOne({ where: { id } });
    if (!brand) {
      throw notFound("Brand");
    }
    return brand;
  }

  async create(
    actor: Principal,
    ctx: AuthorizationContext | undefined,
    input: { name: string; slug?: string },
    correlationId: string,
  ): Promise<BrandEntity> {
    if (!ctx?.capabilities.includes("brand.manage")) {
      throw forbidden();
    }
    if (!input.name || input.name.trim().length < 2) {
      throw validationError("Brand name is required");
    }
    const slug = input.slug ? slugify(input.slug) : slugify(input.name);
    return this.dataSource.transaction(async (manager) => {
      const brand = await manager.save(
        manager.create(BrandEntity, {
          id: generateId(),
          name: input.name.trim(),
          slug,
          status: BrandStatus.ACTIVE,
        }),
      );
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "brand.created",
        targetType: "Brand",
        targetId: brand.id,
        context: { brandId: brand.id, spaceId: ctx.space?.id, accountId: ctx.account?.id },
        correlationId,
      });
      return brand;
    });
  }

  async update(
    actor: Principal,
    ctx: AuthorizationContext | undefined,
    id: string,
    input: { name?: string; status?: BrandStatus },
    correlationId: string,
  ): Promise<BrandEntity> {
    if (!ctx?.capabilities.includes("brand.manage")) {
      throw forbidden();
    }
    const brand = await this.get(id);
    if (input.name) {
      brand.name = input.name.trim();
    }
    if (input.status) {
      brand.status = input.status;
    }
    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(brand);
      await this.audit.record(manager, {
        actorPrincipalId: actor.id,
        action: "brand.updated",
        targetType: "Brand",
        targetId: saved.id,
        context: { brandId: saved.id, spaceId: ctx.space?.id, accountId: ctx.account?.id },
        correlationId,
        metadata: { ...input },
      });
      return saved;
    });
  }
}
