import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

function ctx(role?: string) {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user: role ? { role } : undefined }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as any;
}

describe('RolesGuard', () => {
  it('allows when no roles are required', () => {
    const reflector = {
      getAllAndOverride: () => undefined,
    } as unknown as Reflector;
    expect(new RolesGuard(reflector).canActivate(ctx('user'))).toBe(true);
  });

  it('allows when user role matches', () => {
    const reflector = {
      getAllAndOverride: () => ['admin'],
    } as unknown as Reflector;
    expect(new RolesGuard(reflector).canActivate(ctx('admin'))).toBe(true);
  });

  it('forbids when user role does not match', () => {
    const reflector = {
      getAllAndOverride: () => ['admin'],
    } as unknown as Reflector;
    expect(() => new RolesGuard(reflector).canActivate(ctx('user'))).toThrow(
      ForbiddenException,
    );
  });

  it('forbids when the user is absent', () => {
    const reflector = {
      getAllAndOverride: () => ['admin'],
    } as unknown as Reflector;
    expect(() => new RolesGuard(reflector).canActivate(ctx())).toThrow(
      ForbiddenException,
    );
  });
});
