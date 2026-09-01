import { Controller, Get, Inject, Req } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import type { AuthedRequest } from "../common/request-context";
import { CapabilityEntity } from "./persistence/capability.entity";
import { POLICY_DECISION_POINT } from "../common/tokens";
import type { PolicyDecisionPoint } from "./authorization-context";

@Controller()
export class CapabilitiesController {
  constructor(
    @InjectRepository(CapabilityEntity)
    private readonly capabilities: Repository<CapabilityEntity>,
    @Inject(POLICY_DECISION_POINT) private readonly pdp: PolicyDecisionPoint,
  ) {}

  @Get("capabilities")
  async list() {
    const rows = await this.capabilities.find({ order: { key: "ASC" } });
    return { capabilities: rows.map((row) => ({ key: row.key, description: row.description })) };
  }

  @Get("entitlements/resolve")
  resolve(@Req() req: AuthedRequest) {
    return {
      roles: req.authz?.roles ?? [],
      capabilities: req.authz?.capabilities ?? [],
      entitlements: req.authz?.entitlements ?? [],
      allowed: (req.authz?.capabilities ?? []).map((capability) => ({
        capability,
        decision: this.pdp.evaluate(req.authz!, capability, { type: "capability", id: capability }),
      })),
    };
  }
}
