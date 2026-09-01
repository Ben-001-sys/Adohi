import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "collections" })
@Index("idx_collections_space", ["spaceId"])
@Index("idx_collections_space_visibility", ["spaceId", "visibility"])
export class CollectionEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "varchar", length: 200 })
  name!: string;

  @Column({ type: "varchar", length: 16, default: "private" })
  visibility!: "private" | "public";
}
