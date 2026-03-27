import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsMongoId,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

import { MessageRetentionMode } from '../schemas/message.schema';

export class SendMessageDto {
  @ApiProperty({ example: '66442be3f8c7366f5e5e67a1' })
  @IsMongoId()
  matchId!: string;

  @ApiProperty({
    required: false,
    example: 'Hey, want to grab coffee this Saturday?',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  text?: string;

  @ApiProperty({ required: false, example: '66442be3f8c7366f5e5e67b1' })
  @IsOptional()
  @IsMongoId()
  attachmentAssetId?: string;

  @ApiProperty({
    required: false,
    enum: MessageRetentionMode,
    example: MessageRetentionMode.NEVER,
  })
  @IsOptional()
  @IsEnum(MessageRetentionMode)
  retentionMode?: MessageRetentionMode;

  @ApiProperty({
    required: false,
    example: 'https://media.giphy.com/media/3o7aD2saalBwwftBIY/giphy.gif',
  })
  @IsOptional()
  @IsUrl()
  gifUrl?: string;
}
