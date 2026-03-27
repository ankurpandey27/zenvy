import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import {
  CurrentUser,
  JwtUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BlockUserDto } from '../safety/dto/block-user.dto';
import {
  LikedYouAction,
  RespondLikedYouDto,
} from './dto/respond-liked-you.dto';
import { DiscoverService } from './discover.service';
import { SwipeDto } from './dto/swipe.dto';

@ApiTags('discover')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('discover')
export class DiscoverController {
  constructor(private readonly discoverService: DiscoverService) {}

  @Get('cards')
  cards(@CurrentUser() user: JwtUser, @Query('limit') limit?: number) {
    return this.discoverService.getCards(user.sub, limit ?? 20);
  }

  @Get('liked-you')
  likedYou(@CurrentUser() user: JwtUser) {
    return this.discoverService.getLikedYou(user.sub);
  }

  @Get('curated')
  curated(@CurrentUser() user: JwtUser, @Query('limit') limit?: number) {
    return this.discoverService.getCuratedCards(user.sub, limit ?? 6);
  }

  @Get('cross-paths')
  crossPaths(@CurrentUser() user: JwtUser, @Query('limit') limit?: number) {
    return this.discoverService.getCrossPaths(user.sub, limit ?? 20);
  }

  @Post('swipe')
  swipe(@CurrentUser() user: JwtUser, @Body() dto: SwipeDto) {
    return this.discoverService.swipe(user.sub, dto);
  }

  @Post('liked-you/respond')
  respondLikedYou(
    @CurrentUser() user: JwtUser,
    @Body() dto: RespondLikedYouDto,
  ) {
    if (dto.action === LikedYouAction.ACCEPT) {
      return this.discoverService.acceptIncomingLike(user.sub, dto.profileId);
    }
    return this.discoverService.removeIncomingLike(user.sub, dto.profileId);
  }

  @Post('profile/:profileId/block')
  blockProfile(
    @CurrentUser() user: JwtUser,
    @Param('profileId') profileId: string,
    @Body() dto: BlockUserDto,
  ) {
    return this.discoverService.blockProfileById(
      user.sub,
      profileId,
      dto.reason,
    );
  }
}
