import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { InvitationStatus, PlatformRole } from "../../common/enums";

@Entity({ name: "invitations" })
@Index("idx_invitations_space", ["spaceId"])
export class InvitationEntity extends BaseEntity {
  @Column({ type: "uuid", name: "space_id" })
  spaceId!: string;

  @Column({ type: "uuid", name: "invited_by_principal_id" })
  invitedByPrincipalId!: string;

  @Column({ type: "uuid", name: "invitee_principal_id" })
  inviteePrincipalId!: string;

  @Column({ type: "varchar", length: 255, name: "invitee_email", nullable: true })
  inviteeEmail!: string | null;

  @Column({ type: "varchar", length: 128 })
  token!: string;

  @Column({ type: "varchar", length: 32, name: "intended_role" })
  intendedRole!: PlatformRole;

  @Column({ type: "timestamptz", name: "expires_at" })
  expiresAt!: Date;

  @Column({ type: "varchar", length: 32 })
  status!: InvitationStatus;
}
