import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "commerce_stores" })
@Index("uq_commerce_stores_space", ["spaceId"], { unique: true })
export class CommerceStoreEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 200 })
  name!: string;

  @Column({ type: "varchar", length: 32, default: "ACTIVE" })
  status!: string;

  @Column({ type: "varchar", length: 128, name: "channel_token", default: "__default_channel__" })
  channelToken!: string;
}
