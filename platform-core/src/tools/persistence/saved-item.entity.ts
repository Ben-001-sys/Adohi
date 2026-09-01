import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { SavedItemState } from "../../common/enums";

@Entity({ name: "saved_items" })
@Index("idx_saved_items_space", ["spaceId"])
export class SavedItemEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "varchar", length: 64, name: "object_type" })
  objectType!: string;

  @Column({ type: "varchar", length: 128 })
  source!: string;

  @Column({ type: "varchar", length: 255, name: "external_id", nullable: true })
  externalId!: string | null;

  @Column({ type: "varchar", length: 200 })
  title!: string;

  @Column({ type: "jsonb", default: {} })
  metadata!: Record<string, unknown>;

  @Column({ type: "varchar", length: 32 })
  state!: SavedItemState;
}
