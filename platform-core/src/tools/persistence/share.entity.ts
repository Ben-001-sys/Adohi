import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "shares" })
@Index("uq_shares_token", ["token"], { unique: true })
@Index("idx_shares_space", ["spaceId"])
export class ShareEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "varchar", length: 64 })
  token!: string;

  @Column({ type: "varchar", length: 64, name: "target_type" })
  targetType!: string;

  @Column({ type: "uuid", name: "target_id" })
  targetId!: string;

  @Column({ type: "timestamptz", name: "expires_at", nullable: true })
  expiresAt!: Date | null;
}
