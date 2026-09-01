import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module";
import { CONTENT_PROVIDER } from "../common/tokens";
import { ExternalReferencesModule } from "../external-references/external-references.module";
import type { ContentProvider } from "./content-provider";
import { ContentController } from "./content.controller";
import { ContentService } from "./content.service";
import { InMemoryContentProvider } from "./in-memory.content-provider";
import { UnconfiguredContentProvider } from "./unconfigured.content-provider";

@Module({
  imports: [ExternalReferencesModule, AuditModule],
  controllers: [ContentController],
  providers: [
    {
      provide: CONTENT_PROVIDER,
      useFactory: (): ContentProvider => {
        if (process.env.NODE_ENV === "test") {
          return new InMemoryContentProvider();
        }
        const url = process.env.PAYLOAD_API_URL;
        const token = process.env.PAYLOAD_SERVICE_TOKEN;
        if (url && token) {
          const { PayloadContentProvider } = require("./payload-content.provider");
          return new PayloadContentProvider(url, token);
        }
        return new UnconfiguredContentProvider();
      },
    },
    ContentService,
  ],
  exports: [ContentService, CONTENT_PROVIDER],
})
export class ContentModule {}
