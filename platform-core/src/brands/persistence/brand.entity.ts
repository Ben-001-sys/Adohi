import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { BrandStatus } from "../../common/enums";

@Entity({ name: "brands" })
@Index("uq_brands_slug", ["slug"], { unique: true })
export class BrandEntity extends BaseEntity {
  @Column({ type: "varchar", length: 200 })
  name!: string;

  @Column({ type: "varchar", length: 80 })
  slug!: string;

  @Column({ type: "varchar", length: 32 })
  status!: BrandStatus;
}
