export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export class PermanentProviderError extends Error {
  constructor(message, code = 'PROVIDER_AUTH_ERROR', rawCode = undefined) {
    super(message);
    this.name = 'PermanentProviderError';
    this.code = code;
    this.rawCode = rawCode;
    this.permanent = true;
  }
}

export class TransientProviderError extends Error {
  constructor(message, code = 'PROVIDER_TRANSIENT_ERROR', rawCode = undefined) {
    super(message);
    this.name = 'TransientProviderError';
    this.code = code;
    this.rawCode = rawCode;
    this.permanent = false;
  }
}
