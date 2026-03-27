import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { ReportReasonCategory, ReportSource } from '../schemas/report.schema';

export class CreateReportDto {
  @ApiProperty()
  @IsMongoId()
  targetUserId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  matchId?: string;

  @ApiProperty({ enum: ReportSource })
  @IsEnum(ReportSource)
  source!: ReportSource;

  @ApiProperty({ enum: ReportReasonCategory })
  @IsEnum(ReportReasonCategory)
  reasonCategory!: ReportReasonCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  detail?: string;
}
