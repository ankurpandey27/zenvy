import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';

export enum PurchasePlan {
  INTENT_PASS = 'intent-pass',
  REWIND_MINI = 'rewind-mini',
  REWIND_MAX = 'rewind-max',
  AI_STARTER = 'ai-starter',
}

export class PurchaseCreditsDto {
  @ApiProperty({ enum: PurchasePlan, example: PurchasePlan.INTENT_PASS })
  @IsEnum(PurchasePlan)
  plan!: PurchasePlan;
}
