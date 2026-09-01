import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "decisions" })
@Index("idx_decisions_space", ["spaceId"])
export class DecisionEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "varchar", length: 200 })
  title!: string;
}
