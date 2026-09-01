import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "owned_items" })
@Index("idx_owned_items_space", ["spaceId"])
export class OwnedItemEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "varchar", length: 200 })
  title!: string;

  @Column({ type: "jsonb", default: {} })
  metadata!: Record<string, unknown>;
}
