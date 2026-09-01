import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "tasks" })
@Index("idx_tasks_space", ["spaceId"])
export class TaskEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "uuid", name: "plan_id", nullable: true })
  planId!: string | null;

  @Column({ type: "varchar", length: 200 })
  title!: string;

  @Column({ type: "timestamptz", name: "due_at", nullable: true })
  dueAt!: Date | null;

  @Column({ type: "varchar", length: 32, default: "OPEN" })
  status!: string;

  @Column({ type: "varchar", length: 64, name: "subject_type", nullable: true })
  subjectType!: string | null;

  @Column({ type: "uuid", name: "subject_id", nullable: true })
  subjectId!: string | null;
}
