import type { AccountEntity } from "../accounts/persistence/account.entity";
import type { BrandEntity } from "../brands/persistence/brand.entity";
import type { Principal } from "../identity/domain/principal";
import type { MembershipEntity } from "../memberships/persistence/membership.entity";
import type { SpaceEntity } from "../spaces/persistence/space.entity";
import type { PlatformRole } from "../common/enums";

export type AuthorizationContext = {
  principal: Principal;
  account: AccountEntity | null;
  brand: BrandEntity | null;
  space: SpaceEntity | null;
  membership: MembershipEntity | null;
  roles: PlatformRole[];
  capabilities: string[];
  entitlements: Array<{ id: string; capability: string; source: string }>;
  following?: boolean;
};

export type PolicyResource = {
  type: string;
  id?: string;
};

export type PolicyDecision = {
  allow: boolean;
  reason?: string;
};

export interface PolicyDecisionPoint {
  evaluate(
    ctx: AuthorizationContext,
    action: string,
    resource: PolicyResource,
  ): PolicyDecision;
}
