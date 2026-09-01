import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AppException, ErrorCode } from "../common/errors";
import { spaceHintOf, type AuthedRequest } from "../common/request-context";
import { IS_PUBLIC_KEY } from "../identity/public.decorator";
import { ContextService } from "./context.service";

@Injectable()
export class ContextGuard implements CanActivate {
  constructor(
    private readonly contextService: ContextService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    if (!request.principal) {
      return true;
    }
    try {
      request.authz = await this.contextService.resolve(request.principal, spaceHintOf(request));
    } catch (error) {
      const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (isPublic && error instanceof AppException && error.code === ErrorCode.INVALID_CONTEXT) {
        return true;
      }
      throw error;
    }
    return true;
  }
}
