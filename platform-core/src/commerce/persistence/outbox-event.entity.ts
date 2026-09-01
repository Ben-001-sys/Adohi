import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "outbox_events" })
@Index("idx_outbox_events_status", ["status"])
export class OutboxEventEntity extends BaseEntity {
  @Column({ type: "varchar", length: 128 })
  type!: string;

  @Column({ type: "jsonb" })
  payload!: Record<string, unknown>;

  @Column({ type: "varchar", length: 32, default: "pending" })
  status!: "pending" | "published" | "failed";

  @Column({ type: "int", default: 0 })
  attempts!: number;

  @Column({ type: "timestamptz", name: "published_at", nullable: true })
  publishedAt!: Date | null;
}
