import { describe, expect, it } from 'vitest';
import { toApiError } from './api-client';

describe('toApiError', () => {
  it('passes through a well-formed backend envelope', () => {
    const e = toApiError(403, {
      statusCode: 403,
      message: 'Insufficient role',
      error: 'ForbiddenException',
    });
    expect(e.statusCode).toBe(403);
    expect(e.message).toBe('Insufficient role');
    expect(e.error).toBe('ForbiddenException');
  });

  it('synthesizes an envelope when the body is not JSON / null', () => {
    const e = toApiError(500, null);
    expect(e.statusCode).toBe(500);
    expect(typeof e.message).toBe('string');
    expect(e.error).toBeTruthy();
  });

  it('preserves a string[] message (validation errors)', () => {
    const e = toApiError(400, {
      statusCode: 400,
      message: ['email must be an email'],
      error: 'BadRequest',
    });
    expect(e.message).toEqual(['email must be an email']);
  });
});
