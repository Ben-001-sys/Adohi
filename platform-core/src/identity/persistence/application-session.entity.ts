import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "application_sessions" })
@Index("idx_application_sessions_principal", ["principalId"])
export class ApplicationSessionEntity extends BaseEntity {
  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "timestamptz", name: "expires_at" })
  expiresAt!: Date;

  @Column({ type: "text", name: "id_token_hint", nullable: true })
  idTokenHint!: string | null;
}
