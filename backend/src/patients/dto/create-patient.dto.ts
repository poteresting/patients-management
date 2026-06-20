import { IsDateString, IsEmail, IsString, MinLength } from 'class-validator';

export class CreatePatientDto {
  @IsString() @MinLength(1) firstName!: string;
  @IsString() @MinLength(1) lastName!: string;
  @IsEmail() email!: string;
  @IsString() @MinLength(3) phoneNumber!: string;
  @IsDateString() dob!: string;
}
