import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";

@Entity({ name: "oidc_login_states" })
@Index("uq_oidc_login_states_state", ["state"], { unique: true })
export class OidcLoginStateEntity extends BaseEntity {
  @Column({ type: "varchar", length: 128 })
  state!: string;

  @Column({ type: "varchar", length: 128 })
  nonce!: string;

  @Column({ type: "varchar", length: 128, name: "code_verifier" })
  codeVerifier!: string;

  @Column({ type: "varchar", length: 512, name: "redirect_uri" })
  redirectUri!: string;

  @Column({ type: "varchar", length: 1024, name: "return_to", nullable: true })
  returnTo!: string | null;

  @Column({ type: "timestamptz", name: "expires_at" })
  expiresAt!: Date;
}
