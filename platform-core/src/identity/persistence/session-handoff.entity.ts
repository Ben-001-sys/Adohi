import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "session_handoffs" })
@Index("uq_session_handoffs_token", ["token"], { unique: true })
export class SessionHandoffEntity extends BaseEntity {
  @Column({ type: "varchar", length: 128 })
  token!: string;

  @Column({ type: "uuid", name: "session_id" })
  sessionId!: string;

  @Column({ type: "timestamptz", name: "expires_at" })
  expiresAt!: Date;

  @Column({ type: "timestamptz", name: "consumed_at", nullable: true })
  consumedAt!: Date | null;
}
