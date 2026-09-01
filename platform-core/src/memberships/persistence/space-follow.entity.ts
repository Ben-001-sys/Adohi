import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "space_follows" })
@Index("uq_space_follows_principal_space", ["principalId", "spaceId"], { unique: true })
export class SpaceFollowEntity extends BaseEntity {
  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;
}
