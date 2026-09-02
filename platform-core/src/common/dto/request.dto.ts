import { Type } from "class-transformer";
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from "class-validator";
import {
  AccountStatus,
  AccountType,
  BrandStatus,
  ConfigurationScopeType,
  PlatformRole,
  SpaceStatus,
  SpaceType,
} from "../enums";

export class CreateAccountDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsEnum(AccountType)
  type!: AccountType;
}

export class UpdateAccountDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;
}

export class CreateBrandDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  slug?: string;
}

export class UpdateBrandDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEnum(BrandStatus)
  status?: BrandStatus;
}

export class CreateSpaceDto {
  @IsUUID()
  accountId!: string;

  @IsOptional()
  @IsUUID()
  brandId?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  slug?: string;

  @IsEnum(SpaceType)
  type!: SpaceType;
}

export class UpdateSpaceDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEnum(SpaceStatus)
  status?: SpaceStatus;
}

export class SwitchContextDto {
  @IsUUID()
  spaceId!: string;
}

export class CreateInvitationDto {
  @ValidateIf((input: CreateInvitationDto) => !input.inviteeEmail)
  @IsUUID()
  inviteePrincipalId?: string;

  @ValidateIf((input: CreateInvitationDto) => !input.inviteePrincipalId)
  @IsEmail()
  @MaxLength(255)
  inviteeEmail?: string;

  @IsOptional()
  @IsEnum(PlatformRole)
  role?: PlatformRole;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(720)
  expiresInHours?: number;
}

export class AssignRoleDto {
  @IsUUID()
  principalId!: string;

  @IsEnum(PlatformRole)
  role!: PlatformRole;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  scope?: string;
}

export class TransferOwnershipDto {
  @IsUUID()
  principalId!: string;
}

export class GrantCollaboratorDto {
  @IsUUID()
  principalId!: string;
}

export class SetConfigurationDto {
  @IsString()
  key!: string;

  @IsOptional()
  value!: unknown;

  @IsEnum(ConfigurationScopeType)
  scopeType!: ConfigurationScopeType;

  @IsOptional()
  @IsUUID()
  scopeId?: string;
}
