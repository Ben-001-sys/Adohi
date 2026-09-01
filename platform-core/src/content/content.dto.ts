import { Type } from "class-transformer";
import {
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";

export class ContentMetaDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  image?: string | null;
}

export class LayoutBlockDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(64)
  blockType!: string;

  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;
}

export class CreateContentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  type!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  slug?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LayoutBlockDto)
  layout?: LayoutBlockDto[];

  @IsOptional()
  hero?: unknown;

  @IsOptional()
  @ValidateNested()
  @Type(() => ContentMetaDto)
  meta?: ContentMetaDto;
}

export class UpdateContentDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  slug?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LayoutBlockDto)
  layout?: LayoutBlockDto[];

  @IsOptional()
  hero?: unknown;

  @IsOptional()
  @ValidateNested()
  @Type(() => ContentMetaDto)
  meta?: ContentMetaDto;

  @IsOptional()
  @IsIn(["draft", "review", "published"])
  editorialState?: "draft" | "review" | "published";
}
