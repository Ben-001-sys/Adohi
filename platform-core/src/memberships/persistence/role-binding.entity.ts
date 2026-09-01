import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { PlatformRole } from "../../common/enums";

@Entity({ name: "role_bindings" })
@Index("uq_role_bindings_principal_space_role", ["principalId", "spaceId", "role"], {
  unique: true,
})
export class RoleBindingEntity extends BaseEntity {
  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "varchar", length: 32 })
  role!: PlatformRole;

  @Column({ type: "varchar", length: 128, nullable: true })
  scope!: string | null;
}
