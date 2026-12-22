import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { RolesGuard } from './roles.guard.js';
import { JwtPayload } from './jwt-auth.guard.js';

const cases: Array<[string, string[], boolean]> = [
  ['cliente', ['cliente'], true],
  ['cliente', ['prestador', 'admin'], false],
  ['prestador', ['prestador', 'admin'], true],
  ['profissional', ['profissional', 'admin'], true],
  ['profissional', ['cliente'], false],
  ['admin', ['admin'], true],
  ['admin', ['prestador'], false],
];

describe('RolesGuard endpoint permission matrix', () => {
  it.each(cases)('%s access to %j is %s', (perfil, allowed, expected) => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(allowed),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const user: JwtPayload = {
      sub: 'user-id',
      email: 'user@example.com',
      perfil,
    };
    const context = {
      getHandler: vi.fn(),
      getClass: vi.fn(),
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;

    if (expected) {
      expect(guard.canActivate(context)).toBe(true);
    } else {
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    }
  });
});
