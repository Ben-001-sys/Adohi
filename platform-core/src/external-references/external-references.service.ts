import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { IsNull, Repository } from "typeorm";
import { generateId } from "../common/ids";
import { ExternalReferenceEntity } from "./persistence/external-reference.entity";

@Injectable()
export class ExternalReferencesService {
  constructor(
    @InjectRepository(ExternalReferenceEntity)
    private readonly refs: Repository<ExternalReferenceEntity>,
  ) {}

  async upsert(input: {
    ownerType: string;
    ownerId: string;
    provider: string;
    externalType: string;
    externalId: string;
    scope?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<ExternalReferenceEntity> {
    const existing = await this.refs.findOne({
      where: {
        provider: input.provider,
        externalType: input.externalType,
        externalId: input.externalId,
        scope: input.scope ?? IsNull(),
      },
    });
    if (existing) {
      existing.ownerType = input.ownerType;
      existing.ownerId = input.ownerId;
      existing.metadata = input.metadata ?? existing.metadata;
      return this.refs.save(existing);
    }
    return this.refs.save(
      this.refs.create({
        id: generateId(),
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        provider: input.provider,
        externalType: input.externalType,
        externalId: input.externalId,
        scope: input.scope ?? null,
        metadata: input.metadata ?? {},
      }),
    );
  }

  async findByOwner(ownerType: string, ownerId: string): Promise<ExternalReferenceEntity[]> {
    return this.refs.find({ where: { ownerType, ownerId } });
  }

  async findById(id: string): Promise<ExternalReferenceEntity | null> {
    return this.refs.findOne({ where: { id } });
  }

  async findByOwnerType(
    ownerType: string,
    ownerId: string,
    provider: string,
    externalType: string,
  ): Promise<ExternalReferenceEntity[]> {
    return this.refs.find({ where: { ownerType, ownerId, provider, externalType } });
  }

  async findScope(ownerType: string, ownerId: string, provider: string, externalType: string) {
    return this.refs.findOne({ where: { ownerType, ownerId, provider, externalType } });
  }

  async findByNaturalKey(input: {
    provider: string;
    externalType: string;
    externalId: string;
    scope?: string | null;
  }): Promise<ExternalReferenceEntity | null> {
    return this.refs.findOne({
      where: {
        provider: input.provider,
        externalType: input.externalType,
        externalId: input.externalId,
        scope: input.scope ?? IsNull(),
      },
    });
  }

  async ensure(input: {
    ownerType: string;
    ownerId: string;
    provider: string;
    externalType: string;
    externalId: string;
    scope?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<ExternalReferenceEntity> {
    const existing = await this.findByNaturalKey(input);
    if (existing) {
      if (input.metadata) {
        existing.metadata = { ...existing.metadata, ...input.metadata };
        return this.refs.save(existing);
      }
      return existing;
    }
    return this.refs.save(
      this.refs.create({
        id: generateId(),
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        provider: input.provider,
        externalType: input.externalType,
        externalId: input.externalId,
        scope: input.scope ?? null,
        metadata: input.metadata ?? {},
      }),
    );
  }
}
