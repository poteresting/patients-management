import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class QueryPatientsDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 10;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsIn(['firstName', 'lastName', 'dob', 'createdAt']) sortBy:
    | 'firstName'
    | 'lastName'
    | 'dob'
    | 'createdAt' = 'lastName';
  @IsOptional() @IsIn(['asc', 'desc']) sortDir: 'asc' | 'desc' = 'asc';
}
