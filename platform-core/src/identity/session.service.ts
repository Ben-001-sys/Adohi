import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomBytes } from "node:crypto";
import { IsNull, LessThan, Repository } from "typeorm";
import { generateId } from "../common/ids";
import { ApplicationSessionEntity } from "./persistence/application-session.entity";
import { OidcLoginStateEntity } from "./persistence/oidc-login-state.entity";
import { SessionHandoffEntity } from "./persistence/session-handoff.entity";

const LOGIN_STATE_TTL_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const HANDOFF_TTL_MS = 2 * 60 * 1000;

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);

  constructor(
    @InjectRepository(ApplicationSessionEntity)
    private readonly sessions: Repository<ApplicationSessionEntity>,
    @InjectRepository(OidcLoginStateEntity)
    private readonly loginStates: Repository<OidcLoginStateEntity>,
    @InjectRepository(SessionHandoffEntity)
    private readonly handoffs: Repository<SessionHandoffEntity>,
  ) {}

  async createLoginState(input: {
    state: string;
    nonce: string;
    codeVerifier: string;
    redirectUri: string;
    returnTo?: string | null;
  }): Promise<void> {
    await this.loginStates.save(
      this.loginStates.create({
        id: generateId(),
        state: input.state,
        nonce: input.nonce,
        codeVerifier: input.codeVerifier,
        redirectUri: input.redirectUri,
        returnTo: input.returnTo ?? null,
        expiresAt: new Date(Date.now() + LOGIN_STATE_TTL_MS),
      }),
    );
  }

  async consumeLoginState(state: string): Promise<OidcLoginStateEntity | null> {
    const row = await this.loginStates.findOne({ where: { state } });
    if (!row) {
      return null;
    }
    await this.loginStates.delete({ id: row.id });
    if (row.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    return row;
  }

  async createSession(principalId: string, idTokenHint?: string): Promise<ApplicationSessionEntity> {
    const row = this.sessions.create({
      id: generateId(),
      principalId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      idTokenHint: idTokenHint ?? null,
    });
    return this.sessions.save(row);
  }

  async getActiveSession(id: string): Promise<ApplicationSessionEntity | null> {
    const row = await this.sessions.findOne({ where: { id } });
    if (!row || row.expiresAt.getTime() <= Date.now()) {
      if (row) {
        await this.sessions.delete({ id: row.id });
      }
      return null;
    }
    return row;
  }

  async revokeSession(id: string): Promise<ApplicationSessionEntity | null> {
    const row = await this.sessions.findOne({ where: { id } });
    if (row) {
      await this.sessions.delete({ id });
      await this.handoffs.delete({ sessionId: id });
    }
    return row ?? null;
  }

  async createHandoff(
    sessionId: string,
    continuation?: { path?: string | null; intent?: string | null },
  ): Promise<string> {
    const token = randomBytes(32).toString("base64url");
    await this.handoffs.save(
      this.handoffs.create({
        id: generateId(),
        token,
        sessionId,
        expiresAt: new Date(Date.now() + HANDOFF_TTL_MS),
        consumedAt: null,
        returnPath: continuation?.path ?? null,
        intent: continuation?.intent ?? null,
      }),
    );
    return token;
  }

  async consumeHandoff(token: string): Promise<ApplicationSessionEntity & { continuation: { path: string; intent: string | null } } | null> {
    const row = await this.handoffs.findOne({ where: { token, consumedAt: IsNull() } });
    if (!row) {
      return null;
    }
    row.consumedAt = new Date();
    await this.handoffs.save(row);
    if (row.expiresAt.getTime() <= Date.now()) {
      return null;
    }
    const session = await this.getActiveSession(row.sessionId);
    if (!session) {
      return null;
    }
    return Object.assign(session, {
      continuation: { path: row.returnPath || "/", intent: row.intent },
    });
  }

  async purgeExpired(): Promise<void> {
    const now = new Date();
    await this.sessions.delete({ expiresAt: LessThan(now) });
    await this.loginStates.delete({ expiresAt: LessThan(now) });
    await this.handoffs.delete({ expiresAt: LessThan(now) });
    this.logger.debug("Purged expired sessions and login states");
  }
}
