import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { ConfigurationModule } from "../configuration/configuration.module";
import { ContentModule } from "../content/content.module";
import { ExternalReferencesModule } from "../external-references/external-references.module";
import { SpaceEntity } from "../spaces/persistence/space.entity";
import { TOOL_ENTITIES } from "./tools.entities";
import { ToolsController } from "./tools.controller";
import { ToolsService } from "./tools.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([...TOOL_ENTITIES, SpaceEntity]),
    AuditModule,
    ExternalReferencesModule,
    ContentModule,
    ConfigurationModule,
  ],
  controllers: [ToolsController],
  providers: [ToolsService],
  exports: [ToolsService],
})
export class ToolsModule {}
