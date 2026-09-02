import { AccountEntity } from "../../accounts/persistence/account.entity";
import { AuditEventEntity } from "../../audit/persistence/audit-event.entity";
import { CapabilityEntity } from "../../authorization/persistence/capability.entity";
import { BrandEntity } from "../../brands/persistence/brand.entity";
import { ConfigurationEntity } from "../../configuration/persistence/configuration.entity";
import { EntitlementEntity } from "../../entitlements/persistence/entitlement.entity";
import { ExternalReferenceEntity } from "../../external-references/persistence/external-reference.entity";
import { ApplicationSessionEntity } from "../../identity/persistence/application-session.entity";
import { IdentityReferenceEntity } from "../../identity/persistence/identity-reference.entity";
import { OidcLoginStateEntity } from "../../identity/persistence/oidc-login-state.entity";
import { PrincipalEntity } from "../../identity/persistence/principal.entity";
import { SessionHandoffEntity } from "../../identity/persistence/session-handoff.entity";
import { InvitationEntity } from "../../memberships/persistence/invitation.entity";
import { MembershipEntity } from "../../memberships/persistence/membership.entity";
import { RoleBindingEntity } from "../../memberships/persistence/role-binding.entity";
import { SpaceFollowEntity } from "../../memberships/persistence/space-follow.entity";
import { RelationshipEntity } from "../../relationships/persistence/relationship.entity";
import { SpaceEntity } from "../../spaces/persistence/space.entity";
import { TOOL_ENTITIES } from "../../tools/tools.entities";
import { COMMERCE_ENTITIES } from "../../commerce/commerce.entities";

export const ENTITIES = [
  PrincipalEntity,
  IdentityReferenceEntity,
  ApplicationSessionEntity,
  OidcLoginStateEntity,
  SessionHandoffEntity,
  AccountEntity,
  BrandEntity,
  SpaceEntity,
  MembershipEntity,
  SpaceFollowEntity,
  InvitationEntity,
  RoleBindingEntity,
  RelationshipEntity,
  CapabilityEntity,
  EntitlementEntity,
  ConfigurationEntity,
  AuditEventEntity,
  ExternalReferenceEntity,
  ...TOOL_ENTITIES,
  ...COMMERCE_ENTITIES,
];
