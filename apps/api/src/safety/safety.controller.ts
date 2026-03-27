import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import {
  CurrentUser,
  JwtUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BlockUserDto } from './dto/block-user.dto';
import { CreateReportDto } from './dto/create-report.dto';
import { SafetyService } from './safety.service';

@ApiTags('safety')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('safety')
export class SafetyController {
  constructor(private readonly safetyService: SafetyService) {}

  @Get('blocked')
  blocked(@CurrentUser() user: JwtUser) {
    return this.safetyService.listBlockedUsers(user.sub);
  }

  @Get('reports/me')
  reports(@CurrentUser() user: JwtUser) {
    return this.safetyService.listMyReports(user.sub);
  }

  @Post('block/user/:userId')
  block(
    @CurrentUser() user: JwtUser,
    @Param('userId') blockedUserId: string,
    @Body() dto: BlockUserDto,
  ) {
    return this.safetyService.blockUser(
      user.sub,
      blockedUserId,
      dto.reason,
      'manual',
    );
  }

  @Post('report')
  report(@CurrentUser() user: JwtUser, @Body() dto: CreateReportDto) {
    return this.safetyService.createReport({
      reporterUserId: user.sub,
      targetUserId: dto.targetUserId,
      matchId: dto.matchId,
      source: dto.source,
      reasonCategory: dto.reasonCategory,
      detail: dto.detail,
    });
  }

  @Delete('block/user/:userId')
  async unblock(
    @CurrentUser() user: JwtUser,
    @Param('userId') blockedUserId: string,
  ) {
    await this.safetyService.unblockUser(user.sub, blockedUserId);
    return { ok: true };
  }
}
