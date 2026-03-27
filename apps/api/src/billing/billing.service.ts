import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { PurchaseCreditsDto, PurchasePlan } from './dto/purchase-credits.dto';
import {
  CreditWallet,
  CreditWalletDocument,
} from './schemas/credit-wallet.schema';
import {
  Subscription,
  SubscriptionDocument,
  SubscriptionPlanId,
  SubscriptionStatus,
} from './schemas/subscription.schema';

@Injectable()
export class BillingService {
  constructor(
    @InjectModel(CreditWallet.name)
    private readonly walletModel: Model<CreditWalletDocument>,
    @InjectModel(Subscription.name)
    private readonly subscriptionModel: Model<SubscriptionDocument>,
  ) {}

  async getWallet(userId: string): Promise<CreditWalletDocument> {
    const normalizedUserId = new Types.ObjectId(userId);
    const existing = await this.walletModel.findOne({
      userId: normalizedUserId,
    });
    if (existing) return existing;

    return this.walletModel.create({
      userId: normalizedUserId,
      unlockCredits: 0,
      rewindCredits: 0,
      rolloverCredits: 0,
    });
  }

  async purchase(
    userId: string,
    dto: PurchaseCreditsDto,
  ): Promise<CreditWalletDocument> {
    const wallet = await this.getWallet(userId);

    switch (dto.plan) {
      case PurchasePlan.INTENT_PASS:
        wallet.unlockCredits += 8;
        wallet.rewindCredits += 2;
        break;
      case PurchasePlan.REWIND_MINI:
        wallet.rewindCredits += 5;
        break;
      case PurchasePlan.REWIND_MAX:
        wallet.rewindCredits += 12;
        break;
      case PurchasePlan.AI_STARTER:
        // AI usage billing placeholder in MVP.
        break;
      default:
        throw new BadRequestException('Invalid plan');
    }

    await wallet.save();
    await this.ensureActiveSubscription(userId);
    return wallet;
  }

  async getSubscription(userId: string): Promise<SubscriptionDocument | null> {
    return this.subscriptionModel.findOne({
      userId: new Types.ObjectId(userId),
      status: SubscriptionStatus.ACTIVE,
      renewsAt: { $gte: new Date() },
    });
  }

  async ensureActiveSubscription(
    userId: string,
    planId: SubscriptionPlanId = SubscriptionPlanId.MATCH_PACK_149,
  ): Promise<SubscriptionDocument> {
    const now = new Date();
    const renewsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    return this.subscriptionModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId) },
      {
        userId: new Types.ObjectId(userId),
        status: SubscriptionStatus.ACTIVE,
        planId,
        priceInr: planId === SubscriptionPlanId.MATCH_PLUS_299 ? 299 : 149,
        includedUnlockCredits:
          planId === SubscriptionPlanId.MATCH_PLUS_299 ? 16 : 8,
        includedRewindCredits:
          planId === SubscriptionPlanId.MATCH_PLUS_299 ? 5 : 2,
        aiPromptAssistEnabled: true,
        startedAt: now,
        renewsAt,
        autoRenew: true,
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }

  async consumeUnlockCredit(userId: string): Promise<void> {
    const wallet = await this.getWallet(userId);
    if (wallet.unlockCredits <= 0)
      throw new BadRequestException('No unlock credits available');
    wallet.unlockCredits -= 1;
    await wallet.save();
  }

  async consumeRewindCredit(userId: string): Promise<void> {
    const wallet = await this.getWallet(userId);
    if (wallet.rewindCredits <= 0)
      throw new BadRequestException('No rewind credits available');
    wallet.rewindCredits -= 1;
    await wallet.save();
  }
}
