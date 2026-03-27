import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class BlockUserDto {
  @ApiProperty({
    required: false,
    example: 'abusive_language',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}
