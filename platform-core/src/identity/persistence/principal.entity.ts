import { Column, Entity } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { PrincipalStatus } from "../../common/enums";

@Entity({ name: "principals" })
export class PrincipalEntity extends BaseEntity {
  @Column({ type: "varchar", length: 32 })
  status!: PrincipalStatus;

  @Column({ type: "jsonb", default: {} })
  metadata!: Record<string, unknown>;
}
