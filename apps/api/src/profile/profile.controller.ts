import {
  Body,
  Controller,
  Delete,
  Get,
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
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ProfileService } from './profile.service';

@ApiTags('profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get('me')
  me(@CurrentUser() user: JwtUser) {
    return this.profileService.getMyProfile(user.sub);
  }

  @Patch('me')
  update(@CurrentUser() user: JwtUser, @Body() dto: UpdateProfileDto) {
    return this.profileService.upsertProfile(user.sub, dto);
  }

  @Delete('me')
  remove(@CurrentUser() user: JwtUser) {
    return this.profileService.deleteMyProfile(user.sub);
  }

  @Post('verify-demo')
  verifyDemo(@CurrentUser() user: JwtUser) {
    return this.profileService.verifyUser(user.sub);
  }
}
