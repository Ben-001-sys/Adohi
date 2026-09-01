import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { ObjectLinkKind } from "../../common/enums";

@Entity({ name: "object_links" })
@Index("uq_object_links", ["fromType", "fromId", "toType", "toId", "kind"], { unique: true })
export class ObjectLinkEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 64, name: "from_type" })
  fromType!: string;

  @Column({ type: "uuid", name: "from_id" })
  fromId!: string;

  @Column({ type: "varchar", length: 64, name: "to_type" })
  toType!: string;

  @Column({ type: "uuid", name: "to_id" })
  toId!: string;

  @Column({ type: "varchar", length: 32 })
  kind!: ObjectLinkKind;
}
