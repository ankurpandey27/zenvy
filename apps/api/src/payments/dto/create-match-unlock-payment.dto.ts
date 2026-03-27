import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateMatchUnlockPaymentDto {
  @ApiProperty({ example: '66442be3f8c7366f5e5e67a1' })
  @IsMongoId()
  matchId!: string;

  @ApiProperty({ required: false, example: 'client-generated-idempotency-key' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  idempotencyKey?: string;
}
