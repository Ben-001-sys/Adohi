import { Controller, Get, Query, Req } from "@nestjs/common";
import { CapabilityKey } from "../common/enums";
import { mapAudit } from "../common/dto/mappers";
import type { AuthedRequest } from "../common/request-context";
import { RequireCapability } from "../authorization/require-capability.decorator";
import { AuditService } from "./audit.service";

@Controller("audit-events")
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @RequireCapability(CapabilityKey.AUDIT_VIEW)
  async query(
    @Req() req: AuthedRequest,
    @Query("targetType") targetType?: string,
    @Query("targetId") targetId?: string,
  ) {
    const rows = await this.audit.query({
      targetType,
      targetId,
      spaceId: req.authz?.space?.id,
    });
    return { events: rows.map(mapAudit) };
  }
}
