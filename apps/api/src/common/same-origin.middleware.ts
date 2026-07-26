import type { NextFunction, Request, Response } from 'express';

export function sameOriginMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const host = request.headers.host;
  let hostname = '';
  try {
    hostname = new URL(`http://${host ?? ''}`).hostname;
  } catch {
    // Invalid hosts are rejected below.
  }
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(hostname)) {
    response.status(421).json({
      error: {
        code: 'UNTRUSTED_HOST',
        message: 'This local service accepts loopback hosts only.',
        requestId: String(response.getHeader('x-request-id') ?? ''),
      },
    });
    return;
  }

  const origin = request.headers.origin;
  if (!origin || ['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    next();
    return;
  }

  try {
    const requestOrigin = new URL(origin);
    if (['127.0.0.1', 'localhost', '[::1]'].includes(requestOrigin.hostname)) {
      next();
      return;
    }
  } catch {
    // Invalid origins are rejected below.
  }

  response.status(403).json({
    error: {
      code: 'CROSS_ORIGIN_REQUEST_REJECTED',
      message: 'Cross-origin writes are not allowed.',
      requestId: String(response.getHeader('x-request-id') ?? ''),
    },
  });
}
