import { ExceptionFilter, Catch, ArgumentsHost, HttpException } from '@nestjs/common';
import { Response } from 'express';

const STATUS_TO_ERROR: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'UNPROCESSABLE',
  500: 'INTERNAL_ERROR',
};

@Catch(HttpException)
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const status = exception.getStatus();
    const res = exception.getResponse() as any;

    const message = typeof res === 'string' ? res
      : Array.isArray(res.message) ? res.message.join('; ')
      : res.message ?? exception.message;

    response.status(status).json({
      statusCode: status,
      error: STATUS_TO_ERROR[status] ?? 'INTERNAL_ERROR',
      message,
    });
  }
}
