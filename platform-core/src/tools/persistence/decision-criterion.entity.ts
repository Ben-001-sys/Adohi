import { Column, Entity } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "decision_criteria" })
export class DecisionCriterionEntity extends BaseEntity {
  @Column({ type: "uuid", name: "decision_id" })
  decisionId!: string;

  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 200 })
  label!: string;

  @Column({ type: "int", default: 1 })
  weight!: number;
}
