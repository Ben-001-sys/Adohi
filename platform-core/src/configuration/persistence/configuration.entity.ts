import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { ConfigurationScopeType, ConfigurationStatus } from "../../common/enums";

@Entity({ name: "configurations" })
@Index("uq_configurations_key_scope", ["key", "scopeType", "scopeId"], { unique: true })
export class ConfigurationEntity extends BaseEntity {
  @Column({ type: "varchar", length: 80 })
  key!: string;

  @Column({ type: "jsonb" })
  value!: unknown;

  @Column({ type: "varchar", length: 32, name: "scope_type" })
  scopeType!: ConfigurationScopeType;

  @Column({ type: "uuid", name: "scope_id", nullable: true })
  scopeId!: string | null;

  @Column({ type: "int" })
  version!: number;

  @Column({ type: "varchar", length: 32 })
  status!: ConfigurationStatus;
}
