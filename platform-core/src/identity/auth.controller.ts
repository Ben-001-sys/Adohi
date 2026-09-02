import { Body, Controller, Get, Inject, Logger, Post, Query, Req, Res } from "@nestjs/common";
import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { AuditService } from "../audit/audit.service";
import { DataSource } from "typeorm";
import { IdentityProviderName } from "../common/enums";
import { generateId } from "../common/ids";
import { correlationIdOf } from "../common/request-context";
import { OIDC_AUTHORIZATION_CLIENT } from "../common/tokens";
import type { OidcAuthorizationClient } from "./oidc-authorization-client";
import { Public } from "./public.decorator";
import {
  clearSessionCookie,
  readSignedSessionId,
  serializeSessionCookie,
} from "./session-cookie";
import { IdentityService } from "./identity.service";
import { SessionService } from "./session.service";
import { DevSessionDto, SessionHandoffDto } from "./auth.dto";
import {
  appendHandoff,
  continuationFromReturnTo,
  continueDestinationUrl,
  frontendHomeUrl,
  frontendPublicBaseUrl,
  sanitizeFrontendReturnTo,
} from "./frontend-return";

@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    @Inject(OIDC_AUTHORIZATION_CLIENT) private readonly oidc: OidcAuthorizationClient,
    private readonly sessions: SessionService,
    private readonly identity: IdentityService,
    private readonly audit: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  @Public()
  @Get("keycloak")
  async startLogin(
    @Req() request: Request,
    @Res() response: Response,
    @Query("returnTo") returnTo?: string,
  ): Promise<void> {
    const correlationId = correlationIdOf(request);
    const redirectUri = this.redirectUri();
    const state = randomBytes(24).toString("base64url");
    const nonce = randomBytes(24).toString("base64url");
    const codeVerifier = randomBytes(32).toString("base64url");
    const codeChallenge = createHash("sha256").update(codeVerifier).digest("base64url");
    const safeReturnTo = sanitizeFrontendReturnTo(returnTo);
    this.logger.log({ event: "auth.start", correlationId, hasReturnTo: Boolean(safeReturnTo) });
    await this.sessions.createLoginState({
      state,
      nonce,
      codeVerifier,
      redirectUri,
      returnTo: safeReturnTo,
    });
    await this.auditStandalone(correlationId, "auth.start", "Auth");
    const url = await this.oidc.authorizationUrl({ state, nonce, codeChallenge, redirectUri });
    response.redirect(url);
  }

  @Public()
  @Get("keycloak/callback")
  async callback(
    @Req() request: Request,
    @Res() response: Response,
    @Query("code") code?: string,
    @Query("state") state?: string,
    @Query("error") error?: string,
  ): Promise<void> {
    const correlationId = correlationIdOf(request);
    let pendingReturnTo: string | null = null;
    try {
      if (error) {
        const pending = state ? await this.sessions.consumeLoginState(state) : null;
        const continuation = continuationFromReturnTo(pending?.returnTo);
        const destination = new URL(continueDestinationUrl(continuation.path.split("?")[0] || "/"));
        destination.searchParams.set("auth", "cancelled");
        this.logger.log({ event: "auth.cancelled", correlationId, intent: continuation.intent });
        await this.auditStandalone(correlationId, "auth.cancelled", "Auth");
        response.redirect(destination.toString());
        return;
      }
      if (!code || !state) {
        throw new Error("missing");
      }
      const pending = await this.sessions.consumeLoginState(state);
      if (!pending) {
        throw new Error("state");
      }
      pendingReturnTo = pending.returnTo;
      const exchanged = await this.oidc.exchangeCode(code, pending.codeVerifier, pending.redirectUri);
      const identity = await this.oidc.validateIdToken(exchanged.idToken, {
        nonce: pending.nonce,
        audience: process.env.KEYCLOAK_CLIENT_ID ?? "adohi-core",
      });
      const principal = await this.identity.resolveFromExternalIdentity(identity, correlationId, {
        email: identity.email,
        name: identity.name,
      });
      const session = await this.sessions.createSession(principal.id, exchanged.idToken);
      this.logger.log({ event: "auth.success", correlationId, principalId: principal.id });
      await this.auditStandalone(correlationId, "auth.success", "Principal", principal.id);
      response.setHeader("Set-Cookie", serializeSessionCookie(session.id, session.expiresAt));
      const returnTo = sanitizeFrontendReturnTo(pending.returnTo ?? undefined);
      if (returnTo) {
        const continuation = continuationFromReturnTo(returnTo);
        const token = await this.sessions.createHandoff(session.id, continuation);
        this.logger.log({
          event: "auth.continuation",
          correlationId,
          principalId: principal.id,
          intent: continuation.intent,
          pathKind: continuation.path.split("/").filter(Boolean)[0] ?? "home",
        });
        response.redirect(appendHandoff(returnTo, token));
        return;
      }
      response.redirect(this.publicUrl("/api/v1/me"));
    } catch {
      this.logger.warn({ event: "auth.fail", correlationId });
      await this.auditStandalone(correlationId, "auth.fail", "Auth");
      const continuation = continuationFromReturnTo(pendingReturnTo);
      if (continuation.path && continuation.path !== "/") {
        const login = new URL("/login", `${frontendPublicBaseUrl()}/`);
        login.searchParams.set("error", "session");
        login.searchParams.set("next", continuation.path);
        response.redirect(login.toString());
        return;
      }
      response.status(401).json({
        error: {
          code: "UNAUTHENTICATED",
          message: "Authentication failed",
          details: {},
        },
        correlationId,
      });
    }
  }

  @Public()
  @Post("session/handoff")
  async exchangeHandoff(
    @Req() request: Request,
    @Res() response: Response,
    @Body() body: SessionHandoffDto,
  ): Promise<void> {
    const correlationId = correlationIdOf(request);
    const session = await this.sessions.consumeHandoff(body.token);
    if (!session) {
      this.logger.warn({ event: "auth.handoff_fail", correlationId });
      response.status(401).json({
        error: {
          code: "UNAUTHENTICATED",
          message: "Sign-in could not be completed",
          details: {},
        },
        correlationId,
      });
      return;
    }
    const principal = await this.identity.requireById(session.principalId);
    this.logger.log({
      event: "auth.handoff",
      correlationId,
      principalId: session.principalId,
      intent: session.continuation.intent,
      firstRun: this.identity.isFirstRun(principal),
    });
    response.setHeader("Set-Cookie", serializeSessionCookie(session.id, session.expiresAt));
    response.status(200).json({
      ok: true,
      expiresAt: session.expiresAt.toISOString(),
      continue: session.continuation,
      firstRun: this.identity.isFirstRun(principal),
    });
  }

  @Public()
  @Post("dev/session")
  async createDevSession(
    @Req() request: Request,
    @Res() response: Response,
    @Body() body: DevSessionDto,
  ): Promise<void> {
    const correlationId = correlationIdOf(request);
    if (!this.devSessionsEnabled()) {
      response.status(401).json({
        error: {
          code: "UNAUTHENTICATED",
          message: "Local sign-in is not available",
          details: {},
        },
        correlationId,
      });
      return;
    }
    const principal = await this.identity.resolveFromExternalIdentity(
      {
        provider: IdentityProviderName.DEV,
        subject: body.subject,
        name: body.name,
      },
      correlationId,
      { name: body.name },
    );
    const session = await this.sessions.createSession(principal.id);
    this.logger.log({ event: "auth.dev_session", correlationId, principalId: principal.id });
    await this.auditStandalone(correlationId, "auth.dev_session", "Principal", principal.id);
    response.setHeader("Set-Cookie", serializeSessionCookie(session.id, session.expiresAt));
    response.status(201).json({
      ok: true,
      principalId: principal.id,
      expiresAt: session.expiresAt.toISOString(),
      firstRun: this.identity.isFirstRun(principal),
    });
  }

  @Public()
  @Get("logout")
  async logoutGet(
    @Req() request: Request,
    @Res() response: Response,
    @Query("returnTo") returnTo?: string,
  ): Promise<void> {
    await this.logout(request, response, returnTo);
  }

  @Public()
  @Post("logout")
  async logoutPost(
    @Req() request: Request,
    @Res() response: Response,
    @Query("returnTo") returnTo?: string,
  ): Promise<void> {
    await this.logout(request, response, returnTo);
  }

  private async logout(request: Request, response: Response, returnTo?: string): Promise<void> {
    const correlationId = correlationIdOf(request);
    const sessionId = readSignedSessionId(request);
    const session = sessionId ? await this.sessions.revokeSession(sessionId) : null;
    this.logger.log({ event: "auth.logout", correlationId, principalId: session?.principalId });
    await this.auditStandalone(correlationId, "auth.logout", "Auth", session?.principalId);
    response.setHeader("Set-Cookie", clearSessionCookie());
    response.redirect(frontendHomeUrl(returnTo));
  }

  private redirectUri(): string {
    return (
      process.env.KEYCLOAK_REDIRECT_URI ??
      `${this.publicUrl("")}/auth/keycloak/callback`.replace(/([^:])\/{2,}/g, "$1/")
    );
  }

  private publicUrl(path: string): string {
    const base = (process.env.CORE_PUBLIC_URL ?? "http://127.0.0.1:3020").replace(/\/$/, "");
    return `${base}${path.startsWith("/") ? path : `/${path}`}`;
  }

  private devSessionsEnabled(): boolean {
    return process.env.AUTH_MODE === "dev" || process.env.NODE_ENV === "test";
  }

  private async auditStandalone(
    correlationId: string,
    action: string,
    targetType: string,
    targetId?: string,
  ): Promise<void> {
    try {
      await this.dataSource.transaction(async (manager) => {
        await this.audit.record(manager, {
          action,
          targetType,
          targetId: targetId ?? generateId(),
          correlationId,
        });
      });
    } catch {
      this.logger.warn({ event: "auth.audit_failed", action, correlationId });
    }
  }
}
