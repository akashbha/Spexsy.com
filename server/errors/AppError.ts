import type { ApiErrorCode } from '../../shared/contracts/api.js';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode;
  public readonly fields?: Record<string, string[]>;

  constructor(
    statusCode: number,
    code: ApiErrorCode,
    message: string,
    fields?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.fields = fields;
  }
}

export class SlotUnavailableError extends AppError {
  constructor() {
    super(409, 'SLOT_UNAVAILABLE', 'That time is no longer available. Please select another slot.');
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Please check the submitted details.', fields?: Record<string, string[]>) {
    super(400, 'VALIDATION_ERROR', message, fields);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Requested resource was not found.', code: ApiErrorCode = 'NOT_FOUND') {
    super(404, code, message);
  }
}

export class MethodNotAllowedError extends AppError {
  constructor(allowed: string[]) {
    super(405, 'METHOD_NOT_ALLOWED', `Method not allowed. Allowed: ${allowed.join(', ')}.`);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication is required to access this endpoint.') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action.') {
    super(403, 'FORBIDDEN', message);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(maxBytes: number) {
    super(413, 'PAYLOAD_TOO_LARGE', `Request body exceeds the ${maxBytes} byte limit.`);
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor() {
    super(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json.');
  }
}

export class RateLimitError extends AppError {
  constructor() {
    super(429, 'RATE_LIMIT_EXCEEDED', 'Too many requests. Please try again shortly.');
  }
}

export class ConfigurationError extends AppError {
  constructor(message = 'Backend persistence is not configured for this environment.') {
    super(503, 'CONFIGURATION_ERROR', message);
  }
}
