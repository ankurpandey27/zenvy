import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  MediaAsset,
  MediaAssetSchema,
} from '../media/schemas/media-asset.schema';
import { Match, MatchSchema } from '../match/schemas/match.schema';
import { SafetyModule } from '../safety/safety.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { Message, MessageSchema } from './schemas/message.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Message.name, schema: MessageSchema },
      { name: Match.name, schema: MatchSchema },
      { name: MediaAsset.name, schema: MediaAssetSchema },
    ]),
    SafetyModule,
  ],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
