import { Column, Entity } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import { AccountStatus, AccountType } from "../../common/enums";

@Entity({ name: "accounts" })
export class AccountEntity extends BaseEntity {
  @Column({ type: "varchar", length: 200 })
  name!: string;

  @Column({ type: "varchar", length: 32 })
  type!: AccountType;

  @Column({ type: "varchar", length: 32 })
  status!: AccountStatus;

  @Column({ type: "uuid", name: "owner_principal_id" })
  ownerPrincipalId!: string;
}
