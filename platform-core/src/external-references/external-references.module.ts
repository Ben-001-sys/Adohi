import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ExternalReferencesService } from "./external-references.service";
import { ExternalReferenceEntity } from "./persistence/external-reference.entity";

@Module({
  imports: [TypeOrmModule.forFeature([ExternalReferenceEntity])],
  providers: [ExternalReferencesService],
  exports: [ExternalReferencesService],
})
export class ExternalReferencesModule {}
