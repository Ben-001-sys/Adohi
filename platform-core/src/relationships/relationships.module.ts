import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { CommerceSessionEntity } from "../commerce/persistence/commerce-session.entity";
import { ConfigurationModule } from "../configuration/configuration.module";
import { MembershipsModule } from "../memberships/memberships.module";
import { SpaceEntity } from "../spaces/persistence/space.entity";
import { CollectionEntity } from "../tools/persistence/collection.entity";
import { RelationshipEntity } from "./persistence/relationship.entity";
import { RelationshipsController } from "./relationships.controller";
import { RelationshipsService } from "./relationships.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([RelationshipEntity, SpaceEntity, CollectionEntity, CommerceSessionEntity]),
    AuditModule,
    ConfigurationModule,
    forwardRef(() => MembershipsModule),
  ],
  providers: [RelationshipsService],
  controllers: [RelationshipsController],
  exports: [RelationshipsService],
})
export class RelationshipsModule {}
