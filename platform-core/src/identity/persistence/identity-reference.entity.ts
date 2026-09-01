import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { IdentityProviderName, IdentityReferenceStatus } from "../../common/enums";

@Entity({ name: "identity_references" })
@Index("uq_identity_references_provider_subject", ["provider", "subject"], { unique: true })
export class IdentityReferenceEntity extends BaseEntity {
  @Column({ type: "uuid", name: "principal_id" })
  principalId!: string;

  @Column({ type: "varchar", length: 64 })
  provider!: IdentityProviderName | string;

  @Column({ type: "varchar", length: 255 })
  subject!: string;

  @Column({ type: "varchar", length: 32 })
  status!: IdentityReferenceStatus;
}
