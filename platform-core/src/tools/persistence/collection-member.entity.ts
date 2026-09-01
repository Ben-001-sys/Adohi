import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { ToolMemberType } from "../../common/enums";

@Entity({ name: "collection_members" })
@Index("uq_collection_members", ["collectionId", "memberType", "memberId"], { unique: true })
export class CollectionMemberEntity extends BaseEntity {
  @Column({ type: "uuid", name: "collection_id" })
  collectionId!: string;

  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 32, name: "member_type" })
  memberType!: ToolMemberType;

  @Column({ type: "uuid", name: "member_id" })
  memberId!: string;
}
