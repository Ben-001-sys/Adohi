import { Injectable, NestMiddleware } from "@nestjs/common";
import type { NextFunction, Request, Response } from "express";
import { generateId } from "./ids";

export const CORRELATION_HEADER = "x-correlation-id";

@Injectable()
export class CorrelationMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.header(CORRELATION_HEADER);
    const correlationId = incoming && incoming.trim().length > 0 ? incoming : generateId();
    req.headers[CORRELATION_HEADER] = correlationId;
    res.setHeader("X-Correlation-Id", correlationId);
    next();
  }
}
