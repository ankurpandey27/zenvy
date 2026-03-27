import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsMongoId } from 'class-validator';

export enum LikedYouAction {
  ACCEPT = 'accept',
  REMOVE = 'remove',
}

export class RespondLikedYouDto {
  @ApiProperty({ example: '66442be3f8c7366f5e5e67a1' })
  @IsMongoId()
  profileId!: string;

  @ApiProperty({ enum: LikedYouAction, example: LikedYouAction.ACCEPT })
  @IsEnum(LikedYouAction)
  action!: LikedYouAction;
}
