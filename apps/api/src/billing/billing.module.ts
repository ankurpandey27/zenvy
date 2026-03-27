import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import {
  CreditWallet,
  CreditWalletSchema,
} from './schemas/credit-wallet.schema';
import {
  Subscription,
  SubscriptionSchema,
} from './schemas/subscription.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CreditWallet.name, schema: CreditWalletSchema },
      { name: Subscription.name, schema: SubscriptionSchema },
    ]),
  ],
  controllers: [BillingController],
  providers: [BillingService],
  exports: [BillingService, MongooseModule],
})
export class BillingModule {}
