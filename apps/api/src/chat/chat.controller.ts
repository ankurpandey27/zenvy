import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import {
  CurrentUser,
  JwtUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';

@ApiTags('chat')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get(':matchId/messages')
  messages(@CurrentUser() user: JwtUser, @Param('matchId') matchId: string) {
    return this.chatService.listMessages(user.sub, matchId);
  }

  @Post('send')
  send(@CurrentUser() user: JwtUser, @Body() dto: SendMessageDto) {
    return this.chatService.sendMessage(user.sub, dto);
  }
}
