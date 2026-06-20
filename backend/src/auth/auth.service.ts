import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import type { CookieOptions } from 'express';
import * as ms from 'ms';
import type { StringValue } from 'ms';
import { PrismaService } from '../prisma/prisma.service';

export const ACCESS_TOKEN_COOKIE = 'access_token';

export type AuthedUser = { id: string; email: string; role: Role };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async validateUser(email: string, password: string): Promise<AuthedUser> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    return { id: user.id, email: user.email, role: user.role };
  }

  signToken(user: AuthedUser): string {
    const expiresIn = (this.config.get<string>('JWT_EXPIRES_IN') ??
      '15m') as StringValue;
    return this.jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      { expiresIn },
    );
  }

  getCookieMaxAgeMs(): number {
    const expiresIn = this.config.get<string>('JWT_EXPIRES_IN') ?? '15m';
    return ms(expiresIn as ms.StringValue);
  }

  getCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      sameSite: (this.config.get<string>('COOKIE_SAMESITE') ??
        'lax') as CookieOptions['sameSite'],
      secure: this.config.get<string>('COOKIE_SECURE') === 'true',
    };
  }
}
