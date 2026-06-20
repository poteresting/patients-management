import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthedUser } from '../../auth/auth.service';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthedUser =>
    ctx.switchToHttp().getRequest().user,
);
