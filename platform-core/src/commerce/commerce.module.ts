import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { COMMERCE_PROVIDER } from "../common/tokens";
import { ExternalReferencesModule } from "../external-references/external-references.module";
import { ToolsModule } from "../tools/tools.module";
import { RelationshipsModule } from "../relationships/relationships.module";
import { COMMERCE_ENTITIES } from "./commerce.entities";
import { CommerceController, OpenApiController } from "./commerce.controller";
import { CommerceService } from "./commerce.service";
import type { CommerceProvider } from "./commerce-provider";
import { InMemoryCommerceProvider } from "./in-memory.commerce-provider";
import { OutboxService } from "./outbox.service";
import { UnconfiguredCommerceProvider } from "./unconfigured.commerce-provider";

function createProvider(): CommerceProvider {
  if (process.env.NODE_ENV === "test" && process.env.VENDURE_LIVE_TEST !== "true") {
    return new InMemoryCommerceProvider();
  }
  const shop = process.env.VENDURE_SHOP_API_URL;
  const admin = process.env.VENDURE_ADMIN_API_URL;
  const username = process.env.VENDURE_SUPERADMIN_USERNAME;
  const password = process.env.VENDURE_SUPERADMIN_PASSWORD;
  if (shop && admin && username && password) {
    const { VendureAdapter } = require("./vendure/vendure.adapter") as typeof import("./vendure/vendure.adapter");
    return new VendureAdapter(shop, admin, username, password);
  }
  if (process.env.NODE_ENV === "test") {
    return new InMemoryCommerceProvider();
  }
  return new UnconfiguredCommerceProvider();
}

@Module({
  imports: [TypeOrmModule.forFeature(COMMERCE_ENTITIES), ExternalReferencesModule, AuditModule, ToolsModule, forwardRef(() => RelationshipsModule)],
  controllers: [CommerceController, OpenApiController],
  providers: [
    { provide: COMMERCE_PROVIDER, useFactory: createProvider },
    CommerceService,
    OutboxService,
  ],
  exports: [CommerceService, COMMERCE_PROVIDER],
})
export class CommerceModule {}
