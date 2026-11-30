// Typed error classes used throughout the app.
// Resolvers catch these, log them, and return a safe user message.
// Error codes map to 04_ARCHITECTURE section 6.

export class AppError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action.') {
    super('E_FORBIDDEN', message);
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'The requested resource was not found.') {
    super('E_NOT_FOUND', message);
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends AppError {
  constructor(message = 'The request is invalid.') {
    super('E_VALIDATION', message);
    this.name = 'ValidationError';
  }
}

export class ConflictError extends AppError {
  constructor(message = 'A conflict prevents this action.') {
    super('E_CONFLICT', message);
    this.name = 'ConflictError';
  }
}

export class InternalError extends AppError {
  constructor(message = 'An internal error occurred. Contact your administrator.') {
    super('E_INTERNAL', message);
    this.name = 'InternalError';
  }
}

// User-safe message for a caught error. Never exposes stack traces.
export function safeMessage(err) {
  if (err instanceof AppError) {
    return `${err.message} (Ref: ${err.code})`;
  }
  return 'An unexpected error occurred. Contact your administrator. (Ref: E_INTERNAL)';
}
