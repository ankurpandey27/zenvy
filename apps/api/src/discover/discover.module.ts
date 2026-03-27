import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { User, UserSchema } from '../auth/schemas/user.schema';
import { BillingModule } from '../billing/billing.module';
import { QueueService } from '../infra/queue.service';
import { RedisService } from '../infra/redis.service';
import { Match, MatchSchema } from '../match/schemas/match.schema';
import { Profile, ProfileSchema } from '../profile/schemas/profile.schema';
import {
  RewindState,
  RewindStateSchema,
} from '../rewind/schemas/rewind-state.schema';
import { SafetyModule } from '../safety/safety.module';
import { DiscoverController } from './discover.controller';
import { DiscoverService } from './discover.service';
import { Swipe, SwipeSchema } from './schemas/swipe.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Profile.name, schema: ProfileSchema },
      { name: Swipe.name, schema: SwipeSchema },
      { name: Match.name, schema: MatchSchema },
      { name: RewindState.name, schema: RewindStateSchema },
    ]),
    BillingModule,
    SafetyModule,
  ],
  controllers: [DiscoverController],
  providers: [DiscoverService, RedisService, QueueService],
  exports: [DiscoverService],
})
export class DiscoverModule {}
