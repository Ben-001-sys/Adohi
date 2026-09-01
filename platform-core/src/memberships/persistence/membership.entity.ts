import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { MembershipStatus } from "../../common/enums";

@Entity({ name: "memberships" })
@Index("uq_memberships_principal_space", ["principalId", "spaceId"], { unique: true })
export class MembershipEntity extends BaseEntity {
  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 32 })
  status!: MembershipStatus;
}
