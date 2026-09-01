import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "commerce_sessions" })
@Index("uq_commerce_sessions_principal_space", ["principalId", "spaceId"], { unique: true })
export class CommerceSessionEntity extends BaseEntity {
  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "text", name: "shop_token", nullable: true })
  shopToken!: string | null;

  @Column({ type: "varchar", length: 64, name: "order_code", nullable: true })
  orderCode!: string | null;

  @Column({ type: "varchar", length: 128, name: "channel_token" })
  channelToken!: string;
}
