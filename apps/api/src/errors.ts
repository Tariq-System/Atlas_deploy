import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';

/**
 * Application error. `code` is a stable machine-readable identifier; the web interface
 * turns it into an English or Arabic message, so the API never depends on a language.
 */
export class AppError extends HttpException {
  constructor(
    status: number,
    public readonly code: string,
    public readonly params: Record<string, unknown> = {},
    message?: string,
  ) {
    super({ statusCode: status, code, params, message: message ?? code }, status);
  }
}

export const badRequest = (code: string, params: Record<string, unknown> = {}) => new AppError(400, code, params);
export const unauthorized = (code = 'unauthorized') => new AppError(401, code);
export const forbidden = (code = 'forbidden', params: Record<string, unknown> = {}) => new AppError(403, code, params);
export const notFound = (code = 'not_found', params: Record<string, unknown> = {}) => new AppError(404, code, params);
export const badGateway = (code: string, params: Record<string, unknown> = {}) => new AppError(502, code, params);
export const unavailable = (code: string, params: Record<string, unknown> = {}) => new AppError(503, code, params);
export const conflict = (code: string, params: Record<string, unknown> = {}) => new AppError(409, code, params);

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: Record<string, unknown> = { statusCode: 500, code: 'internal_error', params: {}, message: 'Internal server error' };

    if (exception instanceof AppError) {
      status = exception.getStatus();
      body = exception.getResponse() as Record<string, unknown>;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const r = exception.getResponse() as any;
      const message = typeof r === 'string' ? r : (r?.message ?? exception.message);
      body = { statusCode: status, code: status === 404 ? 'not_found' : 'http_error', params: {}, message };
    } else if ((exception as any)?.type === 'entity.too.large' || (exception as any)?.status === 413) {
      status = 413;
      body = { statusCode: 413, code: 'payload_too_large', params: {}, message: 'Payload too large' };
    } else if ((exception as any)?.type === 'entity.parse.failed') {
      status = 400;
      body = { statusCode: 400, code: 'invalid_json', params: {}, message: 'Invalid JSON' };
    } else {
      // eslint-disable-next-line no-console
      console.error('[bunyan-api] unhandled error:', exception);
    }
    if (status === 429 && (body.params as any)?.retryAfter) res.setHeader('Retry-After', String((body.params as any).retryAfter));
    res.status(status).json(body);
  }
}
