import { Module } from "@nestjs/common";
import { AccountsModule } from "../accounts/accounts.module";
import { EntitlementsModule } from "../entitlements/entitlements.module";
import { MembershipsModule } from "../memberships/memberships.module";
import { SpacesModule } from "../spaces/spaces.module";
import { MeController } from "./me.controller";

@Module({
  imports: [AccountsModule, SpacesModule, EntitlementsModule, MembershipsModule],
  controllers: [MeController],
})
export class MeModule {}
