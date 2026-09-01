import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "external_references" })
@Index("uq_external_references_natural", ["provider", "externalType", "externalId", "scope"], {
  unique: true,
})
export class ExternalReferenceEntity extends BaseEntity {
  @Column({ type: "varchar", length: 64, name: "owner_type" })
  ownerType!: string;

  @Column({ type: "uuid", name: "owner_id" })
  ownerId!: string;

  @Column({ type: "varchar", length: 64 })
  provider!: string;

  @Column({ type: "varchar", length: 64, name: "external_type" })
  externalType!: string;

  @Column({ type: "varchar", length: 255, name: "external_id" })
  externalId!: string;

  @Column({ type: "varchar", length: 128, nullable: true })
  scope!: string | null;

  @Column({ type: "jsonb", default: {} })
  metadata!: Record<string, unknown>;
}
