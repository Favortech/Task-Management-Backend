import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import type { Logger } from '../../../application/ports/logger';
import { NotFoundError, ValidationError, type FieldError } from '../../../domain/errors';

interface ErrorBody {
  error: {
    message: string;
    details?: FieldError[];
  };
}

function isBodyParserError(error: unknown): error is { type: string; status: number } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  );
}

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error, _req, res, _next) => {
    if (error instanceof ZodError) {
      const details = error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
      res.status(400).json({ error: { message: 'Validation failed', details } } satisfies ErrorBody);
      return;
    }

    if (error instanceof ValidationError) {
      res.status(400).json({ error: { message: error.message, details: error.details } } satisfies ErrorBody);
      return;
    }

    if (error instanceof NotFoundError) {
      res.status(404).json({ error: { message: error.message } } satisfies ErrorBody);
      return;
    }

    if (isBodyParserError(error)) {
      const message =
        error.type === 'entity.parse.failed' ? 'Request body must be valid JSON' : 'Request body could not be processed';
      res.status(error.status).json({ error: { message } } satisfies ErrorBody);
      return;
    }

    // Anything else is unexpected. Log it, but don't leak internals to the client.
    logger.error('Unhandled error:', error);
    res
      .status(500)
      .json({ error: { message: 'Something went wrong on our side. Please try again later.' } } satisfies ErrorBody);
  };
}
