import { Column, Entity } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { ToolMemberType } from "../../common/enums";

@Entity({ name: "list_items" })
export class ListItemEntity extends BaseEntity {
  @Column({ type: "uuid", name: "list_id" })
  listId!: string;

  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 200 })
  title!: string;

  @Column({ type: "boolean", default: false })
  checked!: boolean;

  @Column({ type: "int", default: 0 })
  position!: number;

  @Column({ type: "varchar", length: 32, name: "member_type", nullable: true })
  memberType!: ToolMemberType | null;

  @Column({ type: "uuid", name: "member_id", nullable: true })
  memberId!: string | null;
}
