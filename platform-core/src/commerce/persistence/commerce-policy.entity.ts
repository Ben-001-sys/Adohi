import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "commerce_policies" })
@Index("uq_commerce_policies_space_kind_version", ["spaceId", "kind", "version"], { unique: true })
export class CommercePolicyEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 32 })
  kind!: string;

  @Column({ type: "int" })
  version!: number;

  @Column({ type: "jsonb" })
  document!: Record<string, unknown>;

  @Column({ type: "varchar", length: 32, default: "ACTIVE" })
  status!: string;
}
