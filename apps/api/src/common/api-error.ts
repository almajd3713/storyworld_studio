import type { HttpStatus } from '@nestjs/common';

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: HttpStatus,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
