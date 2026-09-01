import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { SavedItemState, ToolMemberType } from "../common/enums";

export class CaptureDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  objectType!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  source!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  externalId?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateSavedDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsEnum(SavedItemState)
  state?: SavedItemState;
}

export class NamedDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;
}

export class UpdateCollectionDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  visibility?: "private" | "public";
}

export class MemberDto {
  @IsEnum(ToolMemberType)
  memberType!: ToolMemberType;

  @IsUUID()
  memberId!: string;
}

export class ListItemDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsEnum(ToolMemberType)
  memberType?: ToolMemberType;

  @IsOptional()
  @IsUUID()
  memberId?: string;
}

export class UpdateListItemDto {
  @IsOptional()
  @IsBoolean()
  checked?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;
}

export class CreatePlanDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  context?: string;
}

export class CreateTaskDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsUUID()
  planId?: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  subjectType?: string;

  @IsOptional()
  @IsUUID()
  subjectId?: string;
}

export class UpdateTaskDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  status?: string;

  @IsOptional()
  @IsDateString()
  dueAt?: string;
}

export class CreateReminderDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsDateString()
  remindAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  subjectType?: string;

  @IsOptional()
  @IsUUID()
  subjectId?: string;
}

export class CreateDecisionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;
}

export class CandidateDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  label!: string;

  @IsOptional()
  @IsEnum(ToolMemberType)
  memberType?: ToolMemberType;

  @IsOptional()
  @IsUUID()
  memberId?: string;
}

export class CriterionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  label!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  weight?: number;
}

export class CreateNoteDto {
  @IsString()
  @MinLength(1)
  body!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  subjectType?: string;

  @IsOptional()
  @IsUUID()
  subjectId?: string;
}

export class CreateOwnedItemDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  subjectType?: string;

  @IsOptional()
  @IsUUID()
  subjectId?: string;
}

export class LibraryItemRefDto {
  @IsEnum(ToolMemberType)
  memberType!: ToolMemberType;

  @IsUUID()
  memberId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;
}

export class LibraryAttachDto {
  @IsString()
  @MinLength(1)
  @MaxLength(32)
  targetType!: string;

  @IsUUID()
  targetId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LibraryItemRefDto)
  items!: LibraryItemRefDto[];
}

export class CreateShareDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  targetType!: string;

  @IsUUID()
  targetId!: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
