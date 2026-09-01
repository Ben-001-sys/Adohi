import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "notes" })
@Index("idx_notes_space", ["spaceId"])
export class NoteEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "text" })
  body!: string;

  @Column({ type: "varchar", length: 64, name: "subject_type", nullable: true })
  subjectType!: string | null;

  @Column({ type: "uuid", name: "subject_id", nullable: true })
  subjectId!: string | null;
}
