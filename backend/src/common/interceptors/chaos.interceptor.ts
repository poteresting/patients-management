import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Observable, throwError, timer } from 'rxjs';
import { delayWhen } from 'rxjs/operators';

const FAILURE_RATE = 0.15;
const MAX_LATENCY_MS = 400;

@Injectable()
export class ChaosInterceptor implements NestInterceptor {
  constructor(
    private readonly config: ConfigService,
    private readonly rng: () => number = Math.random,
    private readonly latency: (max: number) => number = (max) =>
      Math.floor(Math.random() * max),
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<{ path: string }>();
    const enabled = this.config.get<string>('CHAOS_ENABLED') === 'true';

    const isAuthRoute = req.path === '/auth' || req.path.startsWith('/auth/');
    if (!enabled || isAuthRoute) return next.handle();

    if (this.rng() < FAILURE_RATE) {
      return throwError(
        () => new ServiceUnavailableException('Simulated upstream failure'),
      );
    }
    return next
      .handle()
      .pipe(delayWhen(() => timer(this.latency(MAX_LATENCY_MS))));
  }
}
