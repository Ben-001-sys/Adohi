import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { ConfigurationModule } from "../configuration/configuration.module";
import { MembershipsController } from "./memberships.controller";
import { MembershipsService } from "./memberships.service";
import { InvitationEntity } from "./persistence/invitation.entity";
import { MembershipEntity } from "./persistence/membership.entity";
import { RoleBindingEntity } from "./persistence/role-binding.entity";
import { SpaceFollowEntity } from "./persistence/space-follow.entity";
import { SpaceEntity } from "../spaces/persistence/space.entity";
import { SpacesModule } from "../spaces/spaces.module";
import { forwardRef } from "@nestjs/common";

@Module({
  imports: [
    TypeOrmModule.forFeature([MembershipEntity, InvitationEntity, RoleBindingEntity, SpaceFollowEntity, SpaceEntity]),
    AuditModule,
    ConfigurationModule,
    forwardRef(() => SpacesModule),
  ],
  providers: [MembershipsService],
  controllers: [MembershipsController],
  exports: [MembershipsService],
})
export class MembershipsModule {}
