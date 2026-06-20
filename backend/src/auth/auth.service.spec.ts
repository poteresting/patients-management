import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService.validateUser', () => {
  const hash = bcrypt.hashSync('password123', 10);
  const prisma = { user: { findUnique: jest.fn() } } as any;
  const jwt = new JwtService({ secret: 'test' });
  const service = new AuthService(prisma, jwt, { get: () => '15m' } as any);

  beforeEach(() => jest.clearAllMocks());

  it('returns the user (sans hash) on correct credentials', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: '1',
      email: 'a@b.c',
      passwordHash: hash,
      role: 'admin',
    });
    await expect(service.validateUser('a@b.c', 'password123')).resolves.toEqual(
      {
        id: '1',
        email: 'a@b.c',
        role: 'admin',
      },
    );
  });

  it('throws Unauthorized on wrong password', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: '1',
      email: 'a@b.c',
      passwordHash: hash,
      role: 'admin',
    });
    await expect(service.validateUser('a@b.c', 'nope')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('throws Unauthorized on unknown email', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.validateUser('x@y.z', 'password123'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
