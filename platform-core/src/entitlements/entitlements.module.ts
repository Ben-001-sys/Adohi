import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { EntitlementsService } from "./entitlements.service";
import { EntitlementEntity } from "./persistence/entitlement.entity";

@Module({
  imports: [TypeOrmModule.forFeature([EntitlementEntity])],
  providers: [EntitlementsService],
  exports: [EntitlementsService],
})
export class EntitlementsModule {}
