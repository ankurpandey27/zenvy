import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional } from 'class-validator';

import { MediaKind } from '../schemas/media-asset.schema';

export class UploadMediaDto {
  @ApiProperty({ enum: MediaKind, example: MediaKind.PROFILE_PHOTO })
  @IsEnum(MediaKind)
  kind!: MediaKind;

  @ApiProperty({ required: false, example: '66442be3f8c7366f5e5e67a1' })
  @IsOptional()
  @IsMongoId()
  matchId?: string;
}
