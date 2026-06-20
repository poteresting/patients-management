import { plainToInstance } from 'class-transformer';
import {
  IsBooleanString,
  IsIn,
  IsNotEmpty,
  IsString,
  validateSync,
} from 'class-validator';

class EnvVars {
  @IsString() @IsNotEmpty() DATABASE_URL!: string;
  @IsString() @IsNotEmpty() JWT_SECRET!: string;
  @IsString() @IsNotEmpty() JWT_EXPIRES_IN!: string;
  @IsBooleanString() CHAOS_ENABLED!: string;
  @IsBooleanString() COOKIE_SECURE!: string;
  @IsIn(['lax', 'none', 'strict']) COOKIE_SAMESITE!: string;
  @IsString() @IsNotEmpty() CORS_ORIGIN!: string;
}

export function validateEnv(config: Record<string, unknown>) {
  const validated = plainToInstance(EnvVars, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0)
    throw new Error(`Invalid environment: ${errors.toString()}`);
  return config;
}
