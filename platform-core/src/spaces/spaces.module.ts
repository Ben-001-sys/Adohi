import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AccountsModule } from "../accounts/accounts.module";
import { AccountEntity } from "../accounts/persistence/account.entity";
import { AuditModule } from "../audit/audit.module";
import { BrandsModule } from "../brands/brands.module";
import { BrandEntity } from "../brands/persistence/brand.entity";
import { ConfigurationModule } from "../configuration/configuration.module";
import { ContentModule } from "../content/content.module";
import { EntitlementsModule } from "../entitlements/entitlements.module";
import { MembershipsModule } from "../memberships/memberships.module";
import { MembershipEntity } from "../memberships/persistence/membership.entity";
import { RelationshipsModule } from "../relationships/relationships.module";
import { ToolsModule } from "../tools/tools.module";
import { ContextService } from "./context.service";
import { SpaceEntity } from "./persistence/space.entity";
import { SpacesController } from "./spaces.controller";
import { SpacesService } from "./spaces.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([SpaceEntity, AccountEntity, BrandEntity, MembershipEntity]),
    AccountsModule,
    BrandsModule,
    AuditModule,
    EntitlementsModule,
    ConfigurationModule,
    ContentModule,
    ToolsModule,
    forwardRef(() => RelationshipsModule),
    forwardRef(() => MembershipsModule),
  ],
  providers: [SpacesService, ContextService],
  controllers: [SpacesController],
  exports: [SpacesService, ContextService],
})
export class SpacesModule {}
