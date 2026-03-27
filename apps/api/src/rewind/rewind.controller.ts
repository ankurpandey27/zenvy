import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import {
  CurrentUser,
  JwtUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RewindService } from './rewind.service';

@ApiTags('rewind')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('rewind')
export class RewindController {
  constructor(private readonly rewindService: RewindService) {}

  @Get('state')
  state(@CurrentUser() user: JwtUser) {
    return this.rewindService.getState(user.sub);
  }

  @Post('instant-undo')
  instantUndo(@CurrentUser() user: JwtUser) {
    return this.rewindService.instantUndo(user.sub);
  }

  @Post('deep')
  deep(@CurrentUser() user: JwtUser) {
    return this.rewindService.deepRewind(user.sub);
  }
}
