import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

export enum UnlockMethod {
  UPI = 'upi',
  CREDIT = 'credit',
}

export class UnlockMatchDto {
  @ApiProperty({ enum: UnlockMethod, example: UnlockMethod.UPI })
  @IsEnum(UnlockMethod)
  method!: UnlockMethod;
}
