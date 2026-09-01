export const ErrorCode = {
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  INVALID_CONTEXT: "INVALID_CONTEXT",
  INVALID_STATE: "INVALID_STATE",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  CONFLICT: "CONFLICT",
  UNPROCESSABLE: "UNPROCESSABLE",
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_CONTEXT: 403,
  INVALID_STATE: 409,
  VALIDATION_ERROR: 400,
  CONFLICT: 409,
  UNPROCESSABLE: 422,
};

export class AppException extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "AppException";
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    this.details = details;
  }
}

export function unauthenticated(message = "Authentication required"): AppException {
  return new AppException(ErrorCode.UNAUTHENTICATED, message);
}

export function forbidden(message = "Not allowed to perform this action"): AppException {
  return new AppException(ErrorCode.FORBIDDEN, message);
}

export function notFound(target: string): AppException {
  return new AppException(ErrorCode.NOT_FOUND, `${target} not found`);
}

export function invalidContext(message = "Requested context is not valid"): AppException {
  return new AppException(ErrorCode.INVALID_CONTEXT, message);
}

export function invalidState(message: string): AppException {
  return new AppException(ErrorCode.INVALID_STATE, message);
}

export function conflict(message: string): AppException {
  return new AppException(ErrorCode.CONFLICT, message);
}

export function validationError(message: string, details?: Record<string, unknown>): AppException {
  return new AppException(ErrorCode.VALIDATION_ERROR, message, details);
}

export function unprocessable(message: string, details?: Record<string, unknown>): AppException {
  return new AppException(ErrorCode.UNPROCESSABLE, message, details);
}
