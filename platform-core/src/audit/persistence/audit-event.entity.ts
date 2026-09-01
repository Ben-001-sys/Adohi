import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from "typeorm";

@Entity({ name: "audit_events" })
@Index("idx_audit_events_target", ["targetType", "targetId"])
@Index("idx_audit_events_actor", ["actorPrincipalId"])
export class AuditEventEntity {
  @PrimaryColumn("uuid")
  id!: string;

  @Column({ type: "uuid", name: "actor_principal_id", nullable: true })
  actorPrincipalId!: string | null;

  @Column({ type: "varchar", length: 80 })
  action!: string;

  @Column({ type: "varchar", length: 64, name: "target_type" })
  targetType!: string;

  @Column({ type: "uuid", name: "target_id" })
  targetId!: string;

  @Column({ type: "jsonb", default: {} })
  context!: Record<string, unknown>;

  @Column({ type: "varchar", length: 500, nullable: true })
  reason!: string | null;

  @Column({ type: "varchar", length: 64, name: "correlation_id" })
  correlationId!: string;

  @CreateDateColumn({ type: "timestamptz", name: "occurred_at" })
  occurredAt!: Date;

  @Column({ type: "jsonb", default: {} })
  metadata!: Record<string, unknown>;
}
