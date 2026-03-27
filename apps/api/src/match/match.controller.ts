import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import {
  CurrentUser,
  JwtUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BlockUserDto } from '../safety/dto/block-user.dto';
import { UnlockMatchDto } from './dto/unlock-match.dto';
import { MatchService } from './match.service';

@ApiTags('matches')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('matches')
export class MatchController {
  constructor(private readonly matchService: MatchService) {}

  @Get()
  list(@CurrentUser() user: JwtUser) {
    return this.matchService.listMyMatches(user.sub);
  }

  @Post(':id/unlock')
  unlock(
    @CurrentUser() user: JwtUser,
    @Param('id') matchId: string,
    @Body() dto: UnlockMatchDto,
  ) {
    return this.matchService.unlockMatch(user.sub, matchId, dto);
  }

  @Patch(':id/unmatch')
  unmatch(@CurrentUser() user: JwtUser, @Param('id') matchId: string) {
    return this.matchService.unmatch(user.sub, matchId);
  }

  @Post(':id/block')
  block(
    @CurrentUser() user: JwtUser,
    @Param('id') matchId: string,
    @Body() dto: BlockUserDto,
  ) {
    return this.matchService.blockCounterparty(user.sub, matchId, dto.reason);
  }
}
