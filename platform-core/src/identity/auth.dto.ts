import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class SessionHandoffDto {
  @IsString()
  @MinLength(16)
  @MaxLength(128)
  token!: string;
}

export class DevSessionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  subject!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;
}
