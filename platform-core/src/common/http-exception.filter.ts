import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { QueryFailedError } from "typeorm";
import { AppException, ErrorCode } from "./errors";

@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(AppExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const correlationId = String(request.headers["x-correlation-id"] ?? "");

    if (exception instanceof AppException) {
      response.status(exception.status).json({
        error: {
          code: exception.code,
          message: exception.message,
          details: exception.details ?? {},
        },
        correlationId,
      });
      return;
    }

    if (exception instanceof HttpException) {
      const payload = exception.getResponse();
      const message =
        typeof payload === "object" && payload && "message" in payload
          ? (payload as { message: string | string[] }).message
          : exception.message;
      const details = Array.isArray(message) ? { messages: message } : {};
      const text = Array.isArray(message) ? "Validation failed" : String(message);
      const status = exception.getStatus();
      const code =
        status === 400
          ? ErrorCode.VALIDATION_ERROR
          : status === 401
            ? ErrorCode.UNAUTHENTICATED
            : status === 403
              ? ErrorCode.FORBIDDEN
              : status === 404
                ? ErrorCode.NOT_FOUND
              : status === 409
                ? ErrorCode.CONFLICT
                : status === 422
                  ? ErrorCode.UNPROCESSABLE
                  : ErrorCode.VALIDATION_ERROR;
      response.status(status).json({
        error: { code, message: text, details },
        correlationId,
      });
      return;
    }

    if (exception instanceof QueryFailedError) {
      const driverError = exception.driverError as { code?: string };
      if (driverError.code === "23505") {
        response.status(409).json({
          error: { code: ErrorCode.CONFLICT, message: "Resource already exists", details: {} },
          correlationId,
        });
        return;
      }
    }

    this.logger.error(
      exception instanceof Error ? exception.stack ?? exception.message : String(exception),
    );
    response.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred",
        details: {},
      },
      correlationId,
    });
  }
}
