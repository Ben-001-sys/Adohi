import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuditModule } from "../audit/audit.module";
import { IdentityProviderName } from "../common/enums";
import { IDENTITY_PROVIDER, OIDC_AUTHORIZATION_CLIENT } from "../common/tokens";
import type { IdentityProvider } from "./identity-provider";
import { CompositeIdentityProvider } from "./identity-provider/composite.identity-provider";
import { DevIdentityProvider } from "./identity-provider/dev.identity-provider";
import { UnconfiguredOidcClient } from "./identity-provider/unconfigured-oidc.client";
import { AuthController } from "./auth.controller";
import { IdentityService } from "./identity.service";
import type { OidcAuthorizationClient } from "./oidc-authorization-client";
import { ApplicationSessionEntity } from "./persistence/application-session.entity";
import { IdentityReferenceEntity } from "./persistence/identity-reference.entity";
import { OidcLoginStateEntity } from "./persistence/oidc-login-state.entity";
import { PrincipalEntity } from "./persistence/principal.entity";
import { SessionHandoffEntity } from "./persistence/session-handoff.entity";
import { SessionService } from "./session.service";

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      PrincipalEntity,
      IdentityReferenceEntity,
      ApplicationSessionEntity,
      OidcLoginStateEntity,
      SessionHandoffEntity,
    ]),
    AuditModule,
  ],
  controllers: [AuthController],
  providers: [
    {
      provide: IDENTITY_PROVIDER,
      useFactory: () => {
        const mode = process.env.AUTH_MODE ?? "dev";
        const issuer = process.env.KEYCLOAK_ISSUER;
        const allowDev = mode === "dev" || process.env.NODE_ENV === "test";
        let oidc: IdentityProvider | null = null;
        if (issuer && process.env.NODE_ENV !== "test") {
          const { OidcJwtIdentityProvider } = require("./identity-provider/oidc-jwt.identity-provider");
          const clientId = process.env.KEYCLOAK_CLIENT_ID;
          oidc = new OidcJwtIdentityProvider(issuer, {
            audience: clientId,
            provider: clientId ? IdentityProviderName.KEYCLOAK : IdentityProviderName.OIDC,
          });
        }
        return new CompositeIdentityProvider(mode, oidc, new DevIdentityProvider(allowDev));
      },
    },
    {
      provide: OIDC_AUTHORIZATION_CLIENT,
      useFactory: (): OidcAuthorizationClient => {
        const issuer = process.env.KEYCLOAK_ISSUER;
        const clientId = process.env.KEYCLOAK_CLIENT_ID;
        const clientSecret = process.env.KEYCLOAK_CLIENT_SECRET;
        if (!issuer || !clientId || !clientSecret || process.env.NODE_ENV === "test") {
          return new UnconfiguredOidcClient();
        }
        const { KeycloakOidcClient } = require("./identity-provider/keycloak-oidc.client");
        return new KeycloakOidcClient(issuer, clientId, clientSecret);
      },
    },
    IdentityService,
    SessionService,
  ],
  exports: [IdentityService, IDENTITY_PROVIDER, SessionService, OIDC_AUTHORIZATION_CLIENT],
})
export class IdentityModule {}
