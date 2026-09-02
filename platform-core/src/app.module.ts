import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LoggerModule } from "nestjs-pino";
import { AccountsModule } from "./accounts/accounts.module";
import { AuditModule } from "./audit/audit.module";
import { AuthorizationModule } from "./authorization/authorization.module";
import { CapabilityGuard } from "./authorization/capability.guard";
import { BrandsModule } from "./brands/brands.module";
import { AppExceptionFilter } from "./common/http-exception.filter";
import { CorrelationMiddleware } from "./common/correlation.middleware";
import { typeOrmOptions } from "./common/database/typeorm.options";
import { ConfigurationModule } from "./configuration/configuration.module";
import { ContentModule } from "./content/content.module";
import { CommerceModule } from "./commerce/commerce.module";
import { EntitlementsModule } from "./entitlements/entitlements.module";
import { ExternalReferencesModule } from "./external-references/external-references.module";
import { HealthModule } from "./health/health.module";
import { AuthGuard } from "./identity/auth.guard";
import { IdentityModule } from "./identity/identity.module";
import { MeModule } from "./identity/me.module";
import { MembershipsModule } from "./memberships/memberships.module";
import { RelationshipsModule } from "./relationships/relationships.module";
import { ContextGuard } from "./spaces/context.guard";
import { SpacesModule } from "./spaces/spaces.module";
import { ToolsModule } from "./tools/tools.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule.forRoot({
      pinoHttp: {
        autoLogging: process.env.NODE_ENV !== "test",
        transport:
          process.env.NODE_ENV === "development"
            ? { target: "pino-pretty", options: { singleLine: true } }
            : undefined,
      },
    }),
    TypeOrmModule.forRoot(typeOrmOptions()),
    AuditModule,
    IdentityModule,
    MeModule,
    AuthorizationModule,
    AccountsModule,
    BrandsModule,
    EntitlementsModule,
    MembershipsModule,
    RelationshipsModule,
    SpacesModule,
    ConfigurationModule,
    ContentModule,
    CommerceModule,
    ToolsModule,
    ExternalReferencesModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: ContextGuard },
    { provide: APP_GUARD, useClass: CapabilityGuard },
    { provide: APP_FILTER, useClass: AppExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationMiddleware).forRoutes("*");
  }
}
