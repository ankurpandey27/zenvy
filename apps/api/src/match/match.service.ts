import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { BillingService } from '../billing/billing.service';
import { Profile, ProfileDocument } from '../profile/schemas/profile.schema';
import { SafetyService } from '../safety/safety.service';
import { Match, MatchDocument, MatchStatus } from './schemas/match.schema';
import { UnlockMatchDto, UnlockMethod } from './dto/unlock-match.dto';

interface MatchCounterpartyPreview {
  userId: string;
  profileId?: string;
  displayName: string;
  maskedName: string;
  age?: number;
  city?: string;
  trustScore?: number;
  photoUrl?: string;
  openingMove?: string;
}

export interface MatchListItem {
  _id: string;
  status: MatchStatus;
  chatUnlocked: boolean;
  pendingExpiresAt: string;
  freeWindowUntil: string;
  freeMessagesUsedA: number;
  freeMessagesUsedB: number;
  unlockedUntil?: string;
  canChatNow: boolean;
  freeMessagesRemaining: number;
  counterparty: MatchCounterpartyPreview;
}

@Injectable()
export class MatchService {
  constructor(
    @InjectModel(Match.name) private readonly matchModel: Model<MatchDocument>,
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
    private readonly billingService: BillingService,
    private readonly safetyService: SafetyService,
  ) {}

  async listMyMatches(userId: string): Promise<MatchListItem[]> {
    const normalizedUserId = new Types.ObjectId(userId);
    const matchesRaw = await this.matchModel
      .find({
        status: { $in: [MatchStatus.PENDING, MatchStatus.ACTIVE] },
        $or: [{ userAId: normalizedUserId }, { userBId: normalizedUserId }],
      })
      .sort({ updatedAt: -1 })
      .lean();

    if (matchesRaw.length === 0) return [];

    const blockedUserIds =
      await this.safetyService.getBlockedUserIdsForUser(userId);
    const blockedSet = new Set(blockedUserIds.map((item) => String(item)));
    const matches = matchesRaw.filter((match) => {
      const counterpartUserId =
        String(match.userAId) === userId
          ? String(match.userBId)
          : String(match.userAId);
      return !blockedSet.has(counterpartUserId);
    });
    if (matches.length === 0) return [];

    const counterpartIds = Array.from(
      new Set(
        matches.map((match) =>
          String(match.userAId) === userId
            ? String(match.userBId)
            : String(match.userAId),
        ),
      ),
    ).map((id) => new Types.ObjectId(id));

    const profiles = await this.profileModel
      .find({
        userId: { $in: counterpartIds },
      })
      .lean();

    const profileByUserId = new Map<string, ProfileDocument>();
    profiles.forEach((profile) => {
      profileByUserId.set(String(profile.userId), profile);
    });

    return matches.map((match) => {
      const counterpartUserId =
        String(match.userAId) === userId
          ? String(match.userBId)
          : String(match.userAId);
      return this.mapMatchToView(
        match,
        userId,
        profileByUserId.get(counterpartUserId),
      );
    });
  }

  async unlockMatch(
    userId: string,
    matchId: string,
    dto: UnlockMatchDto,
  ): Promise<MatchListItem> {
    const match = await this.matchModel.findById(matchId);
    if (!match) throw new NotFoundException('Match not found');

    this.assertParticipant(match, userId);
    await this.assertNotBlocked(match, userId);

    if (match.chatUnlocked) {
      return this.mapMatchToView(
        match,
        userId,
        await this.getCounterpartyProfile(match, userId),
      );
    }
    if (
      match.status === MatchStatus.EXPIRED ||
      match.status === MatchStatus.UNMATCHED
    ) {
      throw new BadRequestException('Cannot unlock closed match');
    }

    if (dto.method === UnlockMethod.UPI) {
      throw new BadRequestException(
        'Use payment link flow via /payments/match-unlock/link for UPI unlock.',
      );
    }

    await this.billingService.consumeUnlockCredit(userId);
    await this.activateMatch(match, userId);

    return this.mapMatchToView(
      match,
      userId,
      await this.getCounterpartyProfile(match, userId),
    );
  }

  async unlockFromPayment(
    userId: string,
    matchId: string,
  ): Promise<MatchListItem> {
    const match = await this.matchModel.findById(matchId);
    if (!match) throw new NotFoundException('Match not found');
    this.assertParticipant(match, userId);
    await this.assertNotBlocked(match, userId);

    if (match.chatUnlocked) {
      return this.mapMatchToView(
        match,
        userId,
        await this.getCounterpartyProfile(match, userId),
      );
    }
    if (
      match.status === MatchStatus.EXPIRED ||
      match.status === MatchStatus.UNMATCHED
    ) {
      throw new BadRequestException('Cannot unlock closed match');
    }

    await this.activateMatch(match, userId);
    return this.mapMatchToView(
      match,
      userId,
      await this.getCounterpartyProfile(match, userId),
    );
  }

  async unmatch(userId: string, matchId: string): Promise<MatchListItem> {
    const match = await this.matchModel.findById(matchId);
    if (!match) throw new NotFoundException('Match not found');

    this.assertParticipant(match, userId);
    match.status = MatchStatus.UNMATCHED;
    await match.save();
    return this.mapMatchToView(
      match,
      userId,
      await this.getCounterpartyProfile(match, userId),
    );
  }

  async blockCounterparty(
    userId: string,
    matchId: string,
    reason?: string,
  ): Promise<{ ok: boolean }> {
    const match = await this.matchModel.findById(matchId);
    if (!match) throw new NotFoundException('Match not found');
    this.assertParticipant(match, userId);

    const counterpartyUserId =
      String(match.userAId) === userId
        ? String(match.userBId)
        : String(match.userAId);
    await this.safetyService.blockUser(
      userId,
      counterpartyUserId,
      reason,
      'match',
    );
    match.status = MatchStatus.UNMATCHED;
    await match.save();
    return { ok: true };
  }

  async getMatchOrThrow(matchId: string): Promise<MatchDocument> {
    const match = await this.matchModel.findById(matchId);
    if (!match) throw new NotFoundException('Match not found');
    return match;
  }

  @Cron('*/1 * * * *')
  async expirePendingMatches(): Promise<void> {
    const now = new Date();
    await this.matchModel.updateMany(
      {
        status: MatchStatus.PENDING,
        chatUnlocked: false,
        pendingExpiresAt: { $lte: now },
      },
      {
        $set: {
          status: MatchStatus.EXPIRED,
        },
      },
    );
  }

  private assertParticipant(match: MatchDocument, userId: string): void {
    const isParticipant =
      String(match.userAId) === userId || String(match.userBId) === userId;
    if (!isParticipant) throw new ForbiddenException('Match access denied');
  }

  private async assertNotBlocked(
    match: MatchDocument,
    userId: string,
  ): Promise<void> {
    const counterpartyId =
      String(match.userAId) === userId
        ? String(match.userBId)
        : String(match.userAId);
    const blocked = await this.safetyService.isEitherBlocked(
      userId,
      counterpartyId,
    );
    if (blocked) {
      throw new ForbiddenException(
        'This match is blocked and can no longer be unlocked.',
      );
    }
  }

  private async getCounterpartyProfile(
    match: MatchDocument,
    userId: string,
  ): Promise<ProfileDocument | null> {
    const counterpartUserId =
      String(match.userAId) === userId
        ? String(match.userBId)
        : String(match.userAId);

    return this.profileModel.findOne({
      userId: new Types.ObjectId(counterpartUserId),
    });
  }

  private async activateMatch(
    match: MatchDocument,
    unlockedByUserId: string,
  ): Promise<void> {
    match.chatUnlocked = true;
    match.status = MatchStatus.ACTIVE;
    match.unlockedByUserId = new Types.ObjectId(unlockedByUserId);
    match.unlockedUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await match.save();
  }

  private mapMatchToView(
    match:
      | MatchDocument
      | (Match & {
          _id: Types.ObjectId;
          pendingExpiresAt: Date;
          freeWindowUntil: Date;
        }),
    userId: string,
    counterpartProfile?: ProfileDocument | null,
  ): MatchListItem {
    const isUserA = String(match.userAId) === userId;
    const usedFreeMessages = isUserA
      ? match.freeMessagesUsedA
      : match.freeMessagesUsedB;
    const freeMessagesRemaining = Math.max(0, 3 - usedFreeMessages);

    const matchClosed =
      match.status === MatchStatus.EXPIRED ||
      match.status === MatchStatus.UNMATCHED;
    const inFreeWindow = new Date(match.freeWindowUntil).getTime() > Date.now();

    const displayName = (
      counterpartProfile?.displayName || 'Matched profile'
    ).trim();
    const counterpart: MatchCounterpartyPreview = {
      userId: counterpartProfile
        ? String(counterpartProfile.userId)
        : isUserA
          ? String(match.userBId)
          : String(match.userAId),
      profileId: counterpartProfile
        ? String(counterpartProfile._id)
        : undefined,
      displayName,
      maskedName: `${displayName.charAt(0).toUpperCase()}*`,
      age: counterpartProfile?.age,
      city: counterpartProfile?.city,
      trustScore: counterpartProfile?.trustScore,
      photoUrl: (counterpartProfile?.photos || [])[0],
      openingMove: counterpartProfile?.openingMove || undefined,
    };

    return {
      _id: String(match._id),
      status: match.status,
      chatUnlocked: match.chatUnlocked,
      pendingExpiresAt: new Date(match.pendingExpiresAt).toISOString(),
      freeWindowUntil: new Date(match.freeWindowUntil).toISOString(),
      freeMessagesUsedA: match.freeMessagesUsedA,
      freeMessagesUsedB: match.freeMessagesUsedB,
      unlockedUntil: match.unlockedUntil?.toISOString(),
      freeMessagesRemaining,
      canChatNow:
        !matchClosed &&
        (match.chatUnlocked || (inFreeWindow && freeMessagesRemaining > 0)),
      counterparty: counterpart,
    };
  }
}
