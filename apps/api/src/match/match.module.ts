import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { BillingModule } from '../billing/billing.module';
import { Profile, ProfileSchema } from '../profile/schemas/profile.schema';
import { SafetyModule } from '../safety/safety.module';
import { MatchController } from './match.controller';
import { MatchService } from './match.service';
import { Match, MatchSchema } from './schemas/match.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Match.name, schema: MatchSchema },
      { name: Profile.name, schema: ProfileSchema },
    ]),
    BillingModule,
    SafetyModule,
  ],
  controllers: [MatchController],
  providers: [MatchService],
  exports: [MatchService, MongooseModule],
})
export class MatchModule {}
