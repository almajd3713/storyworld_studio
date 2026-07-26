import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiError } from './api-error';

type ValidationBody = {
  message?: string | string[];
  error?: string;
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<Request>();
    const requestId = String(
      request.headers['x-request-id'] ?? response.getHeader('x-request-id') ?? '',
    );

    if (exception instanceof ApiError) {
      response.status(exception.status).json({
        error: {
          code: exception.code,
          message: exception.message,
          requestId,
          ...(exception.fieldErrors ? { fieldErrors: exception.fieldErrors } : {}),
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      const structured = typeof body === 'object' && body !== null ? (body as ValidationBody) : {};
      const messages = Array.isArray(structured.message)
        ? structured.message
        : structured.message
          ? [structured.message]
          : [];
      response.status(exception.getStatus()).json({
        error: {
          code: exception.getStatus() === 400 ? 'VALIDATION_ERROR' : 'HTTP_ERROR',
          message: messages[0] ?? exception.message,
          requestId,
          ...(messages.length > 1 ? { fieldErrors: { request: messages } } : {}),
        },
      });
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'The operation could not be completed.',
        requestId,
      },
    });
  }
}
