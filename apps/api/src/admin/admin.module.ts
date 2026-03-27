import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { User, UserSchema } from '../auth/schemas/user.schema';
import {
  CreditWallet,
  CreditWalletSchema,
} from '../billing/schemas/credit-wallet.schema';
import {
  Subscription,
  SubscriptionSchema,
} from '../billing/schemas/subscription.schema';
import { Message, MessageSchema } from '../chat/schemas/message.schema';
import { Match, MatchSchema } from '../match/schemas/match.schema';
import { Profile, ProfileSchema } from '../profile/schemas/profile.schema';
import {
  RewindState,
  RewindStateSchema,
} from '../rewind/schemas/rewind-state.schema';
import { Report, ReportSchema } from '../safety/schemas/report.schema';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminConfig, AdminConfigSchema } from './schemas/admin-config.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Match.name, schema: MatchSchema },
      { name: CreditWallet.name, schema: CreditWalletSchema },
      { name: Subscription.name, schema: SubscriptionSchema },
      { name: Profile.name, schema: ProfileSchema },
      { name: Message.name, schema: MessageSchema },
      { name: RewindState.name, schema: RewindStateSchema },
      { name: Report.name, schema: ReportSchema },
      { name: AdminConfig.name, schema: AdminConfigSchema },
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
