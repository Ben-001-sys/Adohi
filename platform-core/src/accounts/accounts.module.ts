import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { MembershipEntity } from "../memberships/persistence/membership.entity";
import { SpaceEntity } from "../spaces/persistence/space.entity";
import { AccountsController } from "./accounts.controller";
import { AccountsService } from "./accounts.service";
import { AccountEntity } from "./persistence/account.entity";

@Module({
  imports: [TypeOrmModule.forFeature([AccountEntity, MembershipEntity, SpaceEntity]), AuditModule],
  providers: [AccountsService],
  controllers: [AccountsController],
  exports: [AccountsService],
})
export class AccountsModule {}
