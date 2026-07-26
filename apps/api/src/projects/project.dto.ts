import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ minLength: 1, maxLength: 120 })
  @Transform(({ value }) => (typeof value === 'string' ? value.normalize('NFC').trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;
}

export class UpdateProjectDto extends CreateProjectDto {}

export class ListProjectsQueryDto {
  @ApiPropertyOptional({ type: Number, default: 50, minimum: 1, maximum: 100 })
  @Transform(({ value }) => (value === undefined ? 50 : Number(value)))
  @IsNumber()
  @Min(1)
  @Max(100)
  limit = 50;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  cursor?: string;
}

export class CreateSnapshotDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string;
}

export class UpdateSettingsDto {
  @ApiPropertyOptional({ enum: ['system', 'light', 'dark'] })
  @IsOptional()
  @IsIn(['system', 'light', 'dark'])
  theme?: 'system' | 'light' | 'dark';

  @ApiPropertyOptional({ minimum: 0.8, maximum: 1.5 })
  @IsOptional()
  @IsNumber()
  @Min(0.8)
  @Max(1.5)
  textScale?: number;
}
