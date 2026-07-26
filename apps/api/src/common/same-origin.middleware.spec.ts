import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { sameOriginMiddleware } from './same-origin.middleware';

function invoke(headers: Record<string, string>, method = 'POST') {
  const request = { headers, method } as unknown as Request;
  const response = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
    getHeader: vi.fn().mockReturnValue('request-id'),
  } as unknown as Response;
  const next = vi.fn() as NextFunction;

  sameOriginMiddleware(request, response, next);
  return { next, response };
}

describe('sameOriginMiddleware', () => {
  it('allows the loopback development proxy across ports', () => {
    const { next, response } = invoke({
      host: '127.0.0.1:3333',
      origin: 'http://127.0.0.1:5173',
    });

    expect(next).toHaveBeenCalledOnce();
    expect(response.status).not.toHaveBeenCalled();
  });

  it('rejects a non-loopback write origin', () => {
    const { next, response } = invoke({
      host: '127.0.0.1:3333',
      origin: 'https://example.com',
    });

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(403);
  });

  it('rejects a non-loopback host even without an origin', () => {
    const { next, response } = invoke({ host: 'example.com' });

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(421);
  });
});
