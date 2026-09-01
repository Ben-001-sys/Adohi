import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { EntitlementStatus, EntitlementSubjectType } from "../../common/enums";

@Entity({ name: "entitlements" })
@Index("idx_entitlements_subject", ["subjectType", "subjectId"])
export class EntitlementEntity extends BaseEntity {
  @Column({ type: "varchar", length: 32, name: "subject_type" })
  subjectType!: EntitlementSubjectType;

  @Column({ type: "uuid", name: "subject_id" })
  subjectId!: string;

  @Column({ type: "varchar", length: 80 })
  capability!: string;

  @Column({ type: "varchar", length: 32, name: "scope_type", nullable: true })
  scopeType!: string | null;

  @Column({ type: "uuid", name: "scope_id", nullable: true })
  scopeId!: string | null;

  @Column({ type: "varchar", length: 64 })
  source!: string;

  @Column({ type: "varchar", length: 32 })
  status!: EntitlementStatus;

  @Column({ type: "timestamptz", name: "starts_at", nullable: true })
  startsAt!: Date | null;

  @Column({ type: "timestamptz", name: "expires_at", nullable: true })
  expiresAt!: Date | null;
}
