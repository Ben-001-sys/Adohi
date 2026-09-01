import { Body, Controller, Get, Put, Query, Req } from "@nestjs/common";
import { CapabilityKey, ConfigurationScopeType } from "../common/enums";
import { mapConfiguration } from "../common/dto/mappers";
import { SetConfigurationDto } from "../common/dto/request.dto";
import { validationError } from "../common/errors";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import { RequireCapability } from "../authorization/require-capability.decorator";
import { ConfigurationService } from "./configuration.service";

@Controller("configuration")
export class ConfigurationController {
  constructor(private readonly configuration: ConfigurationService) {}

  @Get()
  async get(
    @Req() req: AuthedRequest,
    @Query("key") key?: string,
    @Query("scopeType") scopeType?: ConfigurationScopeType,
    @Query("scopeId") scopeId?: string,
  ) {
    if (!key || !scopeType) {
      throw validationError("key and scopeType are required");
    }
    return mapConfiguration(
      await this.configuration.get(req.authz!, { key, scopeType, scopeId }),
    );
  }

  @Put()
  @RequireCapability(CapabilityKey.CONFIGURATION_MANAGE)
  async set(@Req() req: AuthedRequest, @Body() body: SetConfigurationDto) {
    return mapConfiguration(
      await this.configuration.set(req.principal!, req.authz!, body, correlationIdOf(req)),
    );
  }
}
