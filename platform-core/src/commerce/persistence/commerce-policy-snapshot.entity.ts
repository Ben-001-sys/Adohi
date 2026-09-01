import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "commerce_policy_snapshots" })
@Index("idx_commerce_policy_snapshots_order", ["orderReferenceId"])
export class CommercePolicySnapshotEntity extends BaseEntity {
  @Column({ type: "uuid", name: "order_reference_id" })
  orderReferenceId!: string;

  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 32 })
  kind!: string;

  @Column({ type: "int" })
  version!: number;

  @Column({ type: "jsonb" })
  document!: Record<string, unknown>;
}
