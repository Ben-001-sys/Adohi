import { MembershipStatus } from "../common/enums";
import type {
  AuthorizationContext,
  PolicyDecision,
  PolicyDecisionPoint,
  PolicyResource,
} from "./authorization-context";

const SPACE_SCOPED = new Set([
  "space.view",
  "space.manage",
  "space.members.view",
  "space.members.manage",
  "configuration.manage",
  "audit.view",
  "content.view",
  "content.manage",
  "content.publish",
  "tools.manage",
  "share.create",
  "commerce.enabled",
  "commerce.products.manage",
  "commerce.inventory.manage",
  "commerce.orders.manage",
  "commerce.promotions.manage",
  "commerce.channels.manage",
  "commerce.analytics",
]);

export class InProcessCapabilityPolicy implements PolicyDecisionPoint {
  evaluate(
    ctx: AuthorizationContext,
    action: string,
    _resource: PolicyResource,
  ): PolicyDecision {
    if (SPACE_SCOPED.has(action)) {
      if (!ctx.space || !ctx.membership) {
        return { allow: false, reason: "No active space context" };
      }
      if (ctx.membership.status !== MembershipStatus.ACTIVE) {
        return { allow: false, reason: "Membership is not active" };
      }
    }
    if (!ctx.capabilities.includes(action)) {
      return { allow: false, reason: "Missing capability" };
    }
    return { allow: true };
  }
}
