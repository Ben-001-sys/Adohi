import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { POLICY_DECISION_POINT } from "../common/tokens";
import { CapabilitiesController } from "./capabilities.controller";
import { CapabilitySeed } from "./capability.seed";
import { InProcessCapabilityPolicy } from "./in-process.policy";
import { CapabilityEntity } from "./persistence/capability.entity";

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([CapabilityEntity])],
  providers: [
    CapabilitySeed,
    {
      provide: POLICY_DECISION_POINT,
      useClass: InProcessCapabilityPolicy,
    },
  ],
  controllers: [CapabilitiesController],
  exports: [POLICY_DECISION_POINT, CapabilitySeed],
})
export class AuthorizationModule {}
