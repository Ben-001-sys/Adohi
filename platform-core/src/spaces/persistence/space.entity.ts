import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { SpaceStatus, SpaceType } from "../../common/enums";

@Entity({ name: "spaces" })
@Index("uq_spaces_account_slug", ["accountId", "slug"], { unique: true })
@Index("uq_spaces_slug", ["slug"], { unique: true })
export class SpaceEntity extends BaseEntity {
  @Column({ type: "uuid", name: "account_id" })
  accountId!: string;

  @Column({ type: "uuid", name: "brand_id" })
  brandId!: string;

  @Column({ type: "varchar", length: 200 })
  name!: string;

  @Column({ type: "varchar", length: 80 })
  slug!: string;

  @Column({ type: "varchar", length: 32 })
  type!: SpaceType;

  @Column({ type: "varchar", length: 32 })
  status!: SpaceStatus;
}
