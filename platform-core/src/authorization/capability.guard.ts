import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { forbidden, invalidContext } from "../common/errors";
import type { AuthedRequest } from "../common/request-context";
import { POLICY_DECISION_POINT } from "../common/tokens";
import { Inject } from "@nestjs/common";
import type { PolicyDecisionPoint } from "./authorization-context";
import { REQUIRE_CAPABILITY_KEY } from "./require-capability.decorator";

@Injectable()
export class CapabilityGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(POLICY_DECISION_POINT) private readonly pdp: PolicyDecisionPoint,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const capability = this.reflector.getAllAndOverride<string>(REQUIRE_CAPABILITY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!capability) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    if (!request.authz) {
      throw invalidContext();
    }
    const decision = this.pdp.evaluate(request.authz, capability, {
      type: "capability",
      id: capability,
    });
    if (!decision.allow) {
      throw forbidden(decision.reason ?? "Not allowed to perform this action");
    }
    return true;
  }
}
