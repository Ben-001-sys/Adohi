import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { unauthenticated } from "../common/errors";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import { IS_PUBLIC_KEY } from "./public.decorator";
import { IdentityService } from "./identity.service";
import { readSignedSessionId } from "./session-cookie";
import { SessionService } from "./session.service";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly identity: IdentityService,
    private readonly sessions: SessionService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    if (isPublic) {
      await this.attachIfPresent(request);
      return true;
    }
    const attached = await this.attachIfPresent(request);
    if (!attached) {
      throw unauthenticated();
    }
    return true;
  }

  private async attachIfPresent(request: AuthedRequest): Promise<boolean> {
    const header = request.header("authorization");
    const correlationId = correlationIdOf(request);
    try {
      if (header?.startsWith("Bearer ")) {
        const token = header.slice("Bearer ".length).trim();
        request.principal = await this.identity.resolveFromToken(token, correlationId);
        return true;
      }
      const sessionId = readSignedSessionId(request);
      if (sessionId) {
        const session = await this.sessions.getActiveSession(sessionId);
        if (!session) {
          return false;
        }
        request.principal = await this.identity.requireActivePrincipal(session.principalId);
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }
}
