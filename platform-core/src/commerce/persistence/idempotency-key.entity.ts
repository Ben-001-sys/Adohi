import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "idempotency_keys" })
@Index("uq_idempotency_keys", ["principalId", "operation", "key"], { unique: true })
export class IdempotencyKeyEntity extends BaseEntity {
  @Column({ type: "varchar", length: 128 })
  key!: string;

  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "varchar", length: 64 })
  operation!: string;

  @Column({ type: "varchar", length: 64, name: "request_hash" })
  requestHash!: string;

  @Column({ type: "jsonb" })
  response!: Record<string, unknown>;
}
