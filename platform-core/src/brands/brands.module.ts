import { Module, OnModuleInit } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { BrandsController } from "./brands.controller";
import { BrandsService } from "./brands.service";
import { BrandEntity } from "./persistence/brand.entity";

@Module({
  imports: [TypeOrmModule.forFeature([BrandEntity]), AuditModule],
  providers: [BrandsService],
  controllers: [BrandsController],
  exports: [BrandsService],
})
export class BrandsModule implements OnModuleInit {
  constructor(private readonly brands: BrandsService) {}

  async onModuleInit(): Promise<void> {
    await this.brands.ensureDefault();
  }
}
