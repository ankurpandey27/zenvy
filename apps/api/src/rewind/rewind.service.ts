import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { BillingService } from '../billing/billing.service';
import { Profile, ProfileDocument } from '../profile/schemas/profile.schema';
import {
  RewindState,
  RewindStateDocument,
} from './schemas/rewind-state.schema';

export interface RewindStateView {
  userId: string;
  rejectedProfileIds: string[];
  lastRejectedProfileId?: string;
  lastRejectedAt?: string;
  freeDailyUsedAt?: string;
  rewindCredits: number;
}

@Injectable()
export class RewindService {
  constructor(
    @InjectModel(RewindState.name)
    private readonly rewindStateModel: Model<RewindStateDocument>,
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
    private readonly billingService: BillingService,
  ) {}

  async getState(userId: string): Promise<RewindStateView> {
    const state = await this.getOrCreateState(userId);
    const wallet = await this.billingService.getWallet(userId);

    return {
      userId: String(state.userId),
      rejectedProfileIds: state.rejectedProfileIds.map((id) => String(id)),
      lastRejectedProfileId: state.lastRejectedProfileId
        ? String(state.lastRejectedProfileId)
        : undefined,
      lastRejectedAt: state.lastRejectedAt?.toISOString(),
      freeDailyUsedAt: state.freeDailyUsedAt?.toISOString(),
      rewindCredits: wallet.rewindCredits,
    };
  }

  async instantUndo(userId: string): Promise<{ restoredProfileId: string }> {
    const state = await this.getOrCreateState(userId);
    if (!state.lastRejectedProfileId || !state.lastRejectedAt) {
      throw new BadRequestException('No recent rejected profile');
    }

    const elapsedMs = Date.now() - state.lastRejectedAt.getTime();
    if (elapsedMs > 6000)
      throw new BadRequestException('Instant undo window expired');

    const profile = await this.profileModel.findById(
      state.lastRejectedProfileId,
    );
    if (!profile) throw new NotFoundException('Profile unavailable');

    return { restoredProfileId: String(profile._id) };
  }

  async deepRewind(userId: string): Promise<{ restoredProfileId: string }> {
    const state = await this.getOrCreateState(userId);
    if (state.rejectedProfileIds.length === 0)
      throw new BadRequestException('No rejected profiles available');

    const today = new Date();
    const sameDay =
      state.freeDailyUsedAt &&
      state.freeDailyUsedAt.getUTCFullYear() === today.getUTCFullYear() &&
      state.freeDailyUsedAt.getUTCMonth() === today.getUTCMonth() &&
      state.freeDailyUsedAt.getUTCDate() === today.getUTCDate();

    if (!sameDay) {
      state.freeDailyUsedAt = today;
      await state.save();
    } else {
      await this.billingService.consumeRewindCredit(userId);
    }

    const restored =
      state.rejectedProfileIds[state.rejectedProfileIds.length - 1];
    state.rejectedProfileIds = state.rejectedProfileIds.slice(0, -1);
    await state.save();

    return { restoredProfileId: String(restored) };
  }

  private async getOrCreateState(userId: string): Promise<RewindStateDocument> {
    const existing = await this.rewindStateModel.findOne({
      userId: new Types.ObjectId(userId),
    });
    if (existing) return existing;
    return this.rewindStateModel.create({
      userId: new Types.ObjectId(userId),
      rejectedProfileIds: [],
    });
  }
}
