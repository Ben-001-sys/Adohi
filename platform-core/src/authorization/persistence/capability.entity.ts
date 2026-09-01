import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "capabilities" })
@Index("uq_capabilities_key", ["key"], { unique: true })
export class CapabilityEntity extends BaseEntity {
  @Column({ type: "varchar", length: 80 })
  key!: string;

  @Column({ type: "varchar", length: 200 })
  description!: string;
}
