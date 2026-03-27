import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsString } from 'class-validator';

export class UpdateConfigDto {
  @ApiProperty({ example: 'pricing.unlock' })
  @IsString()
  key!: string;

  @ApiProperty({ example: { inrPerMatch: 20, intentPassInr: 149 } })
  @IsObject()
  value!: Record<string, unknown>;
}
