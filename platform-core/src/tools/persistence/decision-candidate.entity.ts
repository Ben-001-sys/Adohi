import { Column, Entity } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { ToolMemberType } from "../../common/enums";

@Entity({ name: "decision_candidates" })
export class DecisionCandidateEntity extends BaseEntity {
  @Column({ type: "uuid", name: "decision_id" })
  decisionId!: string;

  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 200 })
  label!: string;

  @Column({ type: "varchar", length: 32, name: "member_type", nullable: true })
  memberType!: ToolMemberType | null;

  @Column({ type: "uuid", name: "member_id", nullable: true })
  memberId!: string | null;
}
