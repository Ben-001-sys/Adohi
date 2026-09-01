import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "reminders" })
@Index("idx_reminders_space", ["spaceId"])
export class ReminderEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "varchar", length: 200 })
  title!: string;

  @Column({ type: "timestamptz", name: "remind_at" })
  remindAt!: Date;

  @Column({ type: "varchar", length: 64, name: "subject_type", nullable: true })
  subjectType!: string | null;

  @Column({ type: "uuid", name: "subject_id", nullable: true })
  subjectId!: string | null;
}
