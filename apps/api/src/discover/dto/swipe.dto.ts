import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsString } from 'class-validator';

export enum SwipeAction {
  LEFT = 'left',
  RIGHT = 'right',
  SUPER = 'super',
}

export class SwipeDto {
  @ApiProperty({ example: '66442be3f8c7366f5e5e67a1' })
  @IsMongoId()
  profileId!: string;

  @ApiProperty({ enum: SwipeAction, example: SwipeAction.RIGHT })
  @IsEnum(SwipeAction)
  action!: SwipeAction;

  @ApiProperty({ example: 'client-idempotency-key' })
  @IsString()
  idempotencyKey!: string;
}
