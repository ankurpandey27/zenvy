import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { BillingModule } from '../billing/billing.module';
import { Profile, ProfileSchema } from '../profile/schemas/profile.schema';
import { RewindController } from './rewind.controller';
import { RewindService } from './rewind.service';
import { RewindState, RewindStateSchema } from './schemas/rewind-state.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: RewindState.name, schema: RewindStateSchema },
      { name: Profile.name, schema: ProfileSchema },
    ]),
    BillingModule,
  ],
  controllers: [RewindController],
  providers: [RewindService],
  exports: [RewindService, MongooseModule],
})
export class RewindModule {}
