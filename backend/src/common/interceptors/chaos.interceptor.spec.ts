import { ServiceUnavailableException } from '@nestjs/common';
import { of } from 'rxjs';
import { ChaosInterceptor } from './chaos.interceptor';

function ctx(path: string) {
  return { switchToHttp: () => ({ getRequest: () => ({ path }) }) } as any;
}
const next = { handle: () => of('ok') };

describe('ChaosInterceptor', () => {
  it('passes through when disabled', (done) => {
    const i = new ChaosInterceptor(
      { get: () => 'false' } as any,
      () => 0.0,
      () => 0,
    );
    i.intercept(ctx('/patients'), next).subscribe((v) => {
      expect(v).toBe('ok');
      done();
    });
  });

  it('skips chaos for /auth even when enabled and rng would fail', (done) => {
    const i = new ChaosInterceptor(
      { get: () => 'true' } as any,
      () => 0.0,
      () => 0,
    );
    i.intercept(ctx('/auth/login'), next).subscribe((v) => {
      expect(v).toBe('ok');
      done();
    });
  });

  it('throws when enabled, non-auth, and rng below failure threshold', (done) => {
    const i = new ChaosInterceptor(
      { get: () => 'true' } as any,
      () => 0.0,
      () => 0,
    );
    i.intercept(ctx('/patients'), next).subscribe({
      error: (e) => {
        expect(e).toBeInstanceOf(ServiceUnavailableException);
        done();
      },
    });
  });

  it('does NOT skip chaos for auth-lookalike path /authorize', (done) => {
    const i = new ChaosInterceptor(
      { get: () => 'true' } as any,
      () => 0.0,
      () => 0,
    );
    i.intercept(ctx('/authorize'), next).subscribe({
      error: (e) => {
        expect(e).toBeInstanceOf(ServiceUnavailableException);
        done();
      },
    });
  });
});
