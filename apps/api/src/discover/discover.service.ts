import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { User, UserDocument } from '../auth/schemas/user.schema';
import { BillingService } from '../billing/billing.service';
import { QueueService } from '../infra/queue.service';
import { RedisService } from '../infra/redis.service';
import {
  Match,
  MatchDocument,
  MatchStatus,
} from '../match/schemas/match.schema';
import {
  Profile,
  ProfileDocument,
  ProfileGender,
} from '../profile/schemas/profile.schema';
import {
  normalizeLocationToken,
  sameLocationValue,
} from '../location/location.utils';
import {
  RewindState,
  RewindStateDocument,
} from '../rewind/schemas/rewind-state.schema';
import { SafetyService } from '../safety/safety.service';
import { SwipeAction, SwipeDto } from './dto/swipe.dto';
import { Swipe, SwipeDocument } from './schemas/swipe.schema';

interface DiscoverCard {
  profileId: string;
  userId: string;
  gender: ProfileGender;
  age: number;
  city: string;
  intents: string[];
  interests: string[];
  trustScore: number;
  maskedName: string;
  teaserBio: string;
  primaryPhotoUrl?: string;
  photos: string[];
  compatibilityScore: number;
  matchReasons: string[];
  openingMove?: string;
  distanceKm?: number;
  crossPathMeters?: number;
  crossPathAt?: string;
}

interface PreferenceSignal {
  topInterestSet: Set<string>;
  topIntentSet: Set<string>;
  topCitySet: Set<string>;
  topDistrictSet: Set<string>;
  topStateSet: Set<string>;
}

interface ProfileCandidate {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  displayName: string;
  age: number;
  city: string;
  country?: string;
  countryCode?: string;
  state?: string;
  stateCode?: string;
  district?: string;
  pincode?: string;
  preferredAgeMin?: number;
  preferredAgeMax?: number;
  preferredCities?: string[];
  gender: ProfileGender;
  lookingFor: ProfileGender[];
  intents: string[];
  interests: string[];
  bio: string;
  trustScore: number;
  jobTitle?: string;
  company?: string;
  education?: string;
  languages?: string[];
  values?: string[];
  personalityTags?: string[];
  openingMove?: string;
  openingMoves?: string[];
  profileCompleteness?: number;
  onboardingCompleted?: boolean;
  userLastActiveAt?: Date;
  photos?: string[];
  prompts?: string[];
  locationLat?: number;
  locationLng?: number;
  locationUpdatedAt?: Date;
  maxDistanceKm?: number;
  ageDealbreaker?: boolean;
  distanceDealbreaker?: boolean;
  showPeopleOutsidePreferences?: boolean;
  travelModeEnabled?: boolean;
  travelModeCity?: string;
  crossPathEnabled?: boolean;
  crossPathRadiusKm?: number;
  updatedAt?: Date;
}

interface CandidateQualitySignal {
  desirability: number;
  positiveRate: number;
  exposure: number;
}

interface ScoredCandidate {
  score: number;
  reasons: string[];
  card: DiscoverCard;
  trustScore: number;
  updatedAtMs: number;
}

@Injectable()
export class DiscoverService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
    @InjectModel(Swipe.name) private readonly swipeModel: Model<SwipeDocument>,
    @InjectModel(Match.name) private readonly matchModel: Model<MatchDocument>,
    @InjectModel(RewindState.name)
    private readonly rewindStateModel: Model<RewindStateDocument>,
    private readonly redisService: RedisService,
    private readonly queueService: QueueService,
    private readonly safetyService: SafetyService,
    private readonly billingService: BillingService,
  ) {}

  async getCards(
    userId: string,
    limit = 20,
  ): Promise<{ cards: DiscoverCard[]; cached: boolean }> {
    const normalizedLimit = Math.min(Math.max(limit, 1), 50);
    const user = await this.userModel.findById(userId);
    if (!user) throw new NotFoundException('User not found');
    if (!user.verified)
      throw new BadRequestException(
        'Verification required before discover access',
      );

    const cacheKey = `discover:v4:${userId}:${normalizedLimit}`;
    const cached = await this.redisService.get<DiscoverCard[]>(cacheKey);
    if (cached) return { cards: cached, cached: true };

    const userObjectId = new Types.ObjectId(userId);
    const [swipedProfileIds, ownProfile, signal, blockedUserIds] =
      await Promise.all([
        this.swipeModel
          .find({ fromUserId: userObjectId })
          .select({ toProfileId: 1, _id: 0 })
          .lean(),
        this.profileModel.findOne({
          userId: userObjectId,
        }),
        this.buildPreferenceSignal(userId),
        this.safetyService.getBlockedUserIdsForUser(userId),
      ]);

    const excluded = swipedProfileIds.map((s) => s.toProfileId);
    if (!ownProfile) return { cards: [], cached: false };
    const hiddenFromOthers = await this.swipeModel
      .find({
        toProfileId: ownProfile._id,
        hiddenAfterMatch: true,
      })
      .select({ fromUserId: 1, _id: 0 })
      .lean();
    const hiddenUserIds = hiddenFromOthers.map((row) => row.fromUserId);
    const excludedUserIds = this.mergeObjectIds([
      ...blockedUserIds,
      ...hiddenUserIds,
    ]);

    const ageMin = ownProfile.preferredAgeMin || 18;
    const ageMax = ownProfile.preferredAgeMax || 100;
    const candidateLimit = Math.min(220, normalizedLimit * 12);
    const ageDealbreaker = ownProfile.ageDealbreaker ?? false;
    const distanceDealbreaker = ownProfile.distanceDealbreaker ?? false;
    const showPeopleOutsidePreferences =
      ownProfile.showPeopleOutsidePreferences ?? true;

    const rank = async (
      input: ProfileCandidate[],
      options?: { relaxCandidateCity?: boolean; relaxDistanceCap?: boolean },
    ) => {
      const compatible = input.filter((candidate) =>
        this.isMutuallyCompatible(ownProfile, candidate, options),
      );
      const qualitySignal = await this.buildCandidateQualitySignal(
        compatible.map((candidate) => candidate._id),
      );
      return compatible
        .map((candidate) =>
          this.rankCandidate(
            ownProfile,
            candidate,
            signal,
            qualitySignal.get(String(candidate._id)),
          ),
        )
        .sort((a, b) => {
          if (b.score !== a.score) return b.score - a.score;
          if (b.trustScore !== a.trustScore) return b.trustScore - a.trustScore;
          return b.updatedAtMs - a.updatedAtMs;
        })
        .slice(0, normalizedLimit)
        .map((entry) => entry.card);
    };

    const strictCandidates = await this.fetchCandidates({
      ownProfile,
      userObjectId,
      excluded,
      excludedUserIds,
      ageMin,
      ageMax,
      candidateLimit,
      relaxPreferredCities: false,
    });
    let ranked = await rank(strictCandidates);

    if (
      ranked.length < Math.min(6, normalizedLimit) &&
      (showPeopleOutsidePreferences || !ageDealbreaker || !distanceDealbreaker)
    ) {
      const relaxedAgeMin = ageDealbreaker ? ageMin : Math.max(18, ageMin - 4);
      const relaxedAgeMax = ageDealbreaker ? ageMax : Math.min(100, ageMax + 4);
      const fallbackCandidates = await this.fetchCandidates({
        ownProfile,
        userObjectId,
        excluded,
        excludedUserIds,
        ageMin: relaxedAgeMin,
        ageMax: relaxedAgeMax,
        candidateLimit,
        relaxPreferredCities:
          Boolean(ownProfile.preferredCities?.length) &&
          showPeopleOutsidePreferences,
      });
      ranked = this.dedupeCards([
        ...ranked,
        ...(await rank(fallbackCandidates, {
          relaxCandidateCity: showPeopleOutsidePreferences,
          relaxDistanceCap: !distanceDealbreaker,
        })),
      ]).slice(0, normalizedLimit);
    }

    await this.redisService.set(cacheKey, ranked, 20);
    return { cards: ranked, cached: false };
  }

  async getCuratedCards(userId: string, limit = 6): Promise<DiscoverCard[]> {
    const { cards } = await this.getCards(
      userId,
      Math.min(Math.max(limit * 3, 12), 30),
    );
    const curated = cards
      .filter(
        (card) =>
          card.trustScore >= 82 ||
          card.compatibilityScore >= 72 ||
          card.matchReasons.length >= 3,
      )
      .sort((a, b) => {
        if (b.compatibilityScore !== a.compatibilityScore) {
          return b.compatibilityScore - a.compatibilityScore;
        }
        return b.trustScore - a.trustScore;
      });

    return (curated.length ? curated : cards).slice(
      0,
      Math.min(Math.max(limit, 1), 10),
    );
  }

  async swipe(
    userId: string,
    dto: SwipeDto,
  ): Promise<{ matched: boolean; matchId?: string }> {
    const existing = await this.swipeModel.findOne({
      fromUserId: new Types.ObjectId(userId),
      idempotencyKey: dto.idempotencyKey,
    });
    if (existing) return { matched: false };

    const targetProfile = await this.profileModel.findById(dto.profileId);
    if (!targetProfile) throw new NotFoundException('Profile not found');

    const ownProfile = await this.profileModel.findOne({
      userId: new Types.ObjectId(userId),
    });
    if (!ownProfile)
      throw new BadRequestException('Complete profile setup first');

    const blocked = await this.safetyService.isEitherBlocked(
      userId,
      String(targetProfile.userId),
    );
    if (blocked) {
      throw new BadRequestException(
        'You cannot interact with this profile due to a block rule.',
      );
    }

    const createdSwipe = await this.swipeModel.create({
      fromUserId: new Types.ObjectId(userId),
      toProfileId: targetProfile._id,
      action: dto.action,
      idempotencyKey: dto.idempotencyKey,
    });

    if (dto.action === SwipeAction.LEFT) {
      await this.recordRejection(userId, targetProfile.id);
      await this.invalidateDiscoverCache(userId);
      return { matched: false };
    }

    const reciprocal = await this.swipeModel.findOne({
      fromUserId: targetProfile.userId,
      toProfileId: ownProfile._id,
      action: { $in: [SwipeAction.RIGHT, SwipeAction.SUPER] },
    });

    if (!reciprocal) {
      await this.invalidateDiscoverCache(userId);
      return { matched: false };
    }

    const [myActiveCount, theirActiveCount] = await Promise.all([
      this.countActiveMatches(userId),
      this.countActiveMatches(String(targetProfile.userId)),
    ]);

    if (myActiveCount >= 3 || theirActiveCount >= 3) {
      await this.swipeModel.deleteOne({ _id: createdSwipe._id });
      throw new BadRequestException(
        'Active match limit reached. Unmatch/expire one match to continue.',
      );
    }

    const ordered = [new Types.ObjectId(userId), targetProfile.userId].sort(
      (a, b) => String(a).localeCompare(String(b)),
    );
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    let match = await this.matchModel.findOne({
      userAId: ordered[0],
      userBId: ordered[1],
    });

    if (!match) {
      match = await this.matchModel.create({
        userAId: ordered[0],
        userBId: ordered[1],
        status: MatchStatus.PENDING,
        chatUnlocked: false,
        pendingExpiresAt: expiresAt,
        freeWindowUntil: expiresAt,
      });

      await this.queueService.enqueueMatchExpiry(
        { matchId: match.id, dueAt: expiresAt.toISOString() },
        expiresAt.getTime() - Date.now(),
      );
    }

    await Promise.all([
      this.hideOutgoingSwipesAfterMatch(userId, String(targetProfile._id)),
      this.hideOutgoingSwipesAfterMatch(
        String(targetProfile.userId),
        String(ownProfile._id),
      ),
    ]);

    await Promise.all([
      this.invalidateDiscoverCache(userId),
      this.invalidateDiscoverCache(String(targetProfile.userId)),
    ]);
    return { matched: true, matchId: match.id };
  }

  async getLikedYou(userId: string): Promise<DiscoverCard[]> {
    const subscription = await this.billingService.getSubscription(userId);
    if (!subscription) {
      throw new BadRequestException(
        'Liked You is available on active paid plan only.',
      );
    }

    const ownProfile = await this.profileModel.findOne({
      userId: new Types.ObjectId(userId),
    });
    if (!ownProfile) return [];

    const [incoming, mySwipes, blockedUserIds, activeMatches, signal] =
      await Promise.all([
        this.swipeModel
          .find({
            toProfileId: ownProfile._id,
            action: { $in: [SwipeAction.RIGHT, SwipeAction.SUPER] },
            hiddenAfterMatch: { $ne: true },
          })
          .sort({ createdAt: -1 })
          .select({ fromUserId: 1, _id: 0 })
          .lean(),
        this.swipeModel
          .find({
            fromUserId: new Types.ObjectId(userId),
          })
          .select({ toProfileId: 1, _id: 0 })
          .lean(),
        this.safetyService.getBlockedUserIdsForUser(userId),
        this.matchModel
          .find({
            status: { $in: [MatchStatus.PENDING, MatchStatus.ACTIVE] },
            $or: [
              { userAId: new Types.ObjectId(userId) },
              { userBId: new Types.ObjectId(userId) },
            ],
          })
          .select({ userAId: 1, userBId: 1, _id: 0 })
          .lean(),
        this.buildPreferenceSignal(userId),
      ]);

    const mySwipedProfileIds = new Set(
      mySwipes.map((swipe) => String(swipe.toProfileId)),
    );
    const blockedUserSet = new Set(blockedUserIds.map((id) => String(id)));

    const matchedUserSet = new Set<string>();
    activeMatches.forEach((match) => {
      const userA = String(match.userAId);
      const userB = String(match.userBId);
      if (userA !== userId) matchedUserSet.add(userA);
      if (userB !== userId) matchedUserSet.add(userB);
    });

    const incomingUserIds = Array.from(
      new Set(incoming.map((item) => String(item.fromUserId))),
    ).filter(
      (incomingUserId) =>
        !blockedUserSet.has(incomingUserId) &&
        !matchedUserSet.has(incomingUserId),
    );

    if (incomingUserIds.length === 0) return [];

    const profiles = await this.profileModel
      .find({
        userId: {
          $in: incomingUserIds.map((id) => new Types.ObjectId(id)),
        },
        discoverable: true,
        onboardingCompleted: true,
      })
      .lean();

    const filtered = profiles
      .filter((candidate) => !mySwipedProfileIds.has(String(candidate._id)))
      .filter((candidate) => this.isMutuallyCompatible(ownProfile, candidate));

    const qualitySignal = await this.buildCandidateQualitySignal(
      filtered.map((candidate) => candidate._id),
    );

    return filtered
      .map((candidate) =>
        this.rankCandidate(
          ownProfile,
          candidate,
          signal,
          qualitySignal.get(String(candidate._id)),
        ),
      )
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.card);
  }

  async getCrossPaths(userId: string, limit = 20): Promise<DiscoverCard[]> {
    const normalizedLimit = Math.min(Math.max(limit, 1), 40);
    const ownProfile = await this.profileModel.findOne({
      userId: new Types.ObjectId(userId),
    });
    if (!ownProfile?.crossPathEnabled) return [];
    if (
      typeof ownProfile.locationLat !== 'number' ||
      typeof ownProfile.locationLng !== 'number'
    ) {
      return [];
    }

    const [swipes, blockedUserIds, activeMatches, signal] = await Promise.all([
      this.swipeModel
        .find({ fromUserId: new Types.ObjectId(userId) })
        .select({ toProfileId: 1, _id: 0 })
        .lean(),
      this.safetyService.getBlockedUserIdsForUser(userId),
      this.matchModel
        .find({
          status: { $in: [MatchStatus.PENDING, MatchStatus.ACTIVE] },
          $or: [
            { userAId: new Types.ObjectId(userId) },
            { userBId: new Types.ObjectId(userId) },
          ],
        })
        .select({ userAId: 1, userBId: 1, _id: 0 })
        .lean(),
      this.buildPreferenceSignal(userId),
    ]);

    const blockedSet = new Set(blockedUserIds.map((id) => String(id)));
    const swipedProfileSet = new Set(
      swipes.map((row) => String(row.toProfileId)),
    );
    const matchedUserSet = new Set<string>();
    activeMatches.forEach((match) => {
      const userA = String(match.userAId);
      const userB = String(match.userBId);
      if (userA !== userId) matchedUserSet.add(userA);
      if (userB !== userId) matchedUserSet.add(userB);
    });

    const baseRadiusKm = Math.max(
      1,
      Math.min(15, ownProfile.crossPathRadiusKm || 2),
    );
    const fallbackDistanceKm = Math.max(
      baseRadiusKm,
      Math.min(200, ownProfile.maxDistanceKm || 80),
    );
    const latDelta = fallbackDistanceKm / 111;
    const lngDelta =
      fallbackDistanceKm /
      (111 * Math.max(0.2, Math.cos((ownProfile.locationLat * Math.PI) / 180)));

    const candidates = await this.profileModel
      .find({
        userId: { $ne: new Types.ObjectId(userId) },
        discoverable: true,
        onboardingCompleted: true,
        crossPathEnabled: true,
        locationLat: {
          $gte: ownProfile.locationLat - latDelta,
          $lte: ownProfile.locationLat + latDelta,
        },
        locationLng: {
          $gte: ownProfile.locationLng - lngDelta,
          $lte: ownProfile.locationLng + lngDelta,
        },
        locationUpdatedAt: {
          $gte: new Date(Date.now() - 24 * 60 * 60 * 1000),
        },
      })
      .sort({ locationUpdatedAt: -1, trustScore: -1 })
      .limit(280)
      .lean();

    const filtered = candidates
      .filter((candidate) => !swipedProfileSet.has(String(candidate._id)))
      .filter((candidate) => !blockedSet.has(String(candidate.userId)))
      .filter((candidate) => !matchedUserSet.has(String(candidate.userId)))
      .filter((candidate) => this.isMutuallyCompatible(ownProfile, candidate))
      .map((candidate) => {
        const distanceKm = this.distanceKmBetween(
          ownProfile.locationLat,
          ownProfile.locationLng,
          candidate.locationLat,
          candidate.locationLng,
        );
        return { candidate, distanceKm };
      })
      .filter((entry) => entry.distanceKm !== null)
      .filter((entry) => (entry.distanceKm as number) <= baseRadiusKm)
      .sort((a, b) => {
        if ((a.distanceKm as number) !== (b.distanceKm as number)) {
          return (a.distanceKm as number) - (b.distanceKm as number);
        }
        return (
          new Date(b.candidate.locationUpdatedAt || 0).getTime() -
          new Date(a.candidate.locationUpdatedAt || 0).getTime()
        );
      })
      .slice(0, normalizedLimit);

    const qualitySignal = await this.buildCandidateQualitySignal(
      filtered.map((entry) => entry.candidate._id),
    );

    return filtered.map((entry) => {
      const ranked = this.rankCandidate(
        ownProfile,
        entry.candidate,
        signal,
        qualitySignal.get(String(entry.candidate._id)),
      );
      const distance = Number((entry.distanceKm as number).toFixed(2));
      return {
        ...ranked.card,
        distanceKm: distance,
        crossPathMeters: Math.round((entry.distanceKm as number) * 1000),
        crossPathAt: entry.candidate.locationUpdatedAt
          ? new Date(entry.candidate.locationUpdatedAt).toISOString()
          : undefined,
        matchReasons: [
          `Crossed paths ${distance} km away`,
          ...ranked.card.matchReasons,
        ].slice(0, 3),
      };
    });
  }

  async acceptIncomingLike(
    userId: string,
    profileId: string,
  ): Promise<{ matched: boolean; matchId?: string }> {
    return this.swipe(userId, {
      profileId,
      action: SwipeAction.RIGHT,
      idempotencyKey: `liked-you-accept:${profileId}:${Date.now()}`,
    });
  }

  async removeIncomingLike(
    userId: string,
    profileId: string,
  ): Promise<{ removed: boolean }> {
    await this.swipe(userId, {
      profileId,
      action: SwipeAction.LEFT,
      idempotencyKey: `liked-you-remove:${profileId}:${Date.now()}`,
    });
    return { removed: true };
  }

  async blockProfileById(
    userId: string,
    profileId: string,
    reason?: string,
  ): Promise<{ ok: boolean }> {
    const targetProfile = await this.profileModel.findById(profileId);
    if (!targetProfile) throw new NotFoundException('Profile not found');

    await this.safetyService.blockUser(
      userId,
      String(targetProfile.userId),
      reason,
      'discover',
    );

    await this.matchModel.updateMany(
      {
        $or: [
          {
            userAId: new Types.ObjectId(userId),
            userBId: targetProfile.userId,
          },
          {
            userAId: targetProfile.userId,
            userBId: new Types.ObjectId(userId),
          },
        ],
      },
      { $set: { status: MatchStatus.UNMATCHED } },
    );

    await Promise.all([
      this.invalidateDiscoverCache(userId),
      this.invalidateDiscoverCache(String(targetProfile.userId)),
    ]);
    return { ok: true };
  }

  private async recordRejection(
    userId: string,
    profileId: string,
  ): Promise<void> {
    const now = new Date();
    await this.rewindStateModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId) },
      {
        $set: {
          userId: new Types.ObjectId(userId),
          lastRejectedProfileId: new Types.ObjectId(profileId),
          lastRejectedAt: now,
        },
        $push: {
          rejectedProfileIds: {
            $each: [new Types.ObjectId(profileId)],
            $slice: -200,
          },
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
  }

  private async countActiveMatches(userId: string): Promise<number> {
    return this.matchModel.countDocuments({
      status: { $in: [MatchStatus.PENDING, MatchStatus.ACTIVE] },
      $or: [
        { userAId: new Types.ObjectId(userId) },
        { userBId: new Types.ObjectId(userId) },
      ],
    });
  }

  private async buildPreferenceSignal(
    userId: string,
  ): Promise<PreferenceSignal> {
    const positiveSwipes = await this.swipeModel
      .find({
        fromUserId: new Types.ObjectId(userId),
        action: { $in: [SwipeAction.RIGHT, SwipeAction.SUPER] },
      })
      .sort({ createdAt: -1 })
      .limit(60)
      .select({ toProfileId: 1 })
      .lean();

    if (positiveSwipes.length === 0) {
      return {
        topInterestSet: new Set<string>(),
        topIntentSet: new Set<string>(),
        topCitySet: new Set<string>(),
        topDistrictSet: new Set<string>(),
        topStateSet: new Set<string>(),
      };
    }

    const likedProfiles = await this.profileModel
      .find({
        _id: { $in: positiveSwipes.map((s) => s.toProfileId) },
      })
      .select({ interests: 1, intents: 1, city: 1, district: 1, state: 1 })
      .lean();

    const interestFreq = new Map<string, number>();
    const intentFreq = new Map<string, number>();
    const cityFreq = new Map<string, number>();
    const districtFreq = new Map<string, number>();
    const stateFreq = new Map<string, number>();

    likedProfiles.forEach((profile) => {
      (profile.interests || []).forEach((interest) => {
        interestFreq.set(
          interest.toLowerCase(),
          (interestFreq.get(interest.toLowerCase()) || 0) + 1,
        );
      });
      (profile.intents || []).forEach((intent) => {
        intentFreq.set(
          intent.toLowerCase(),
          (intentFreq.get(intent.toLowerCase()) || 0) + 1,
        );
      });
      if (profile.city) {
        const city = normalizeLocationToken(profile.city);
        cityFreq.set(city, (cityFreq.get(city) || 0) + 1);
      }
      if (profile.district) {
        const district = normalizeLocationToken(profile.district);
        districtFreq.set(district, (districtFreq.get(district) || 0) + 1);
      }
      if (profile.state) {
        const state = normalizeLocationToken(profile.state);
        stateFreq.set(state, (stateFreq.get(state) || 0) + 1);
      }
    });

    return {
      topInterestSet: this.topKeySet(interestFreq, 8),
      topIntentSet: this.topKeySet(intentFreq, 4),
      topCitySet: this.topKeySet(cityFreq, 3),
      topDistrictSet: this.topKeySet(districtFreq, 3),
      topStateSet: this.topKeySet(stateFreq, 3),
    };
  }

  private topKeySet(map: Map<string, number>, limit: number): Set<string> {
    return new Set(
      Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([key]) => key),
    );
  }

  private async buildCandidateQualitySignal(
    profileIds: Types.ObjectId[],
  ): Promise<Map<string, CandidateQualitySignal>> {
    const uniqueIds = Array.from(
      new Set(profileIds.map((id) => String(id))),
    ).map((id) => new Types.ObjectId(id));
    if (uniqueIds.length === 0) return new Map();

    const grouped = await this.swipeModel.aggregate<{
      _id: { profileId: Types.ObjectId; action: SwipeAction };
      count: number;
    }>([
      {
        $match: {
          toProfileId: { $in: uniqueIds },
          action: {
            $in: [SwipeAction.LEFT, SwipeAction.RIGHT, SwipeAction.SUPER],
          },
        },
      },
      {
        $group: {
          _id: {
            profileId: '$toProfileId',
            action: '$action',
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const counters = new Map<
      string,
      { positive: number; negative: number; exposure: number }
    >();
    grouped.forEach((item) => {
      const profileId = String(item._id.profileId);
      const current = counters.get(profileId) || {
        positive: 0,
        negative: 0,
        exposure: 0,
      };
      if (
        item._id.action === SwipeAction.RIGHT ||
        item._id.action === SwipeAction.SUPER
      ) {
        current.positive += item.count;
      } else {
        current.negative += item.count;
      }
      current.exposure += item.count;
      counters.set(profileId, current);
    });

    const signal = new Map<string, CandidateQualitySignal>();
    uniqueIds.forEach((id) => {
      const stats = counters.get(String(id)) || {
        positive: 0,
        negative: 0,
        exposure: 0,
      };
      const total = stats.positive + stats.negative;
      const desirability = total > 0 ? stats.positive / total : 0.5;
      signal.set(String(id), {
        desirability,
        positiveRate: total > 0 ? stats.positive / total : 0.5,
        exposure: stats.exposure,
      });
    });

    return signal;
  }

  private rankCandidate(
    ownProfile: ProfileDocument,
    candidate: ProfileCandidate,
    signal: PreferenceSignal,
    quality?: CandidateQualitySignal,
  ): ScoredCandidate {
    let score = 18;
    const reasons: string[] = [];

    const ownIntents = ownProfile.intents || [];
    const ownInterests = ownProfile.interests || [];
    const candidateIntents = candidate.intents || [];
    const candidateInterests = candidate.interests || [];

    const intentOverlap = this.overlapCount(ownIntents, candidateIntents);
    if (intentOverlap > 0) {
      score += Math.min(24, intentOverlap * 12);
      reasons.push(`Shared relationship intent`);
    }

    const interestOverlap = this.overlapCount(ownInterests, candidateInterests);
    if (interestOverlap > 0) {
      score += Math.min(20, interestOverlap * 7);
      const topShared = this.sharedItems(ownInterests, candidateInterests, 2);
      reasons.push(
        topShared.length
          ? `Common interests: ${topShared.join(', ')}`
          : 'Common interests',
      );
    }

    const activeCity = this.getDiscoveryCity(ownProfile);

    if (sameLocationValue(ownProfile.district, candidate.district)) {
      score += 16;
      reasons.push('Same district');
    } else if (sameLocationValue(ownProfile.state, candidate.state)) {
      score += 10;
      reasons.push('Same state');
    } else if (sameLocationValue(ownProfile.country, candidate.country)) {
      score += 4;
    }

    if (sameLocationValue(activeCity, candidate.city)) {
      score += 12;
      reasons.push('Same city');
    } else if (
      ownProfile.preferredCities?.length &&
      ownProfile.preferredCities.some((city) =>
        sameLocationValue(city, candidate.city),
      )
    ) {
      score += 8;
    }

    if (ownProfile.pincode && candidate.pincode) {
      if (ownProfile.pincode === candidate.pincode) {
        score += 14;
        reasons.push('Same locality');
      } else if (
        ownProfile.pincode.slice(0, 3) === candidate.pincode.slice(0, 3)
      ) {
        score += 5;
      }
    }

    const trusted = Math.max(0, Math.min(candidate.trustScore || 0, 100));
    score += Math.round(trusted * 0.18);
    if (trusted >= 85) {
      reasons.push('Highly verified profile');
    }

    const likedInterestBoost = candidateInterests.filter((interest) =>
      signal.topInterestSet.has(interest.toLowerCase()),
    ).length;
    score += Math.min(10, likedInterestBoost * 3);

    const likedIntentBoost = candidateIntents.filter((intent) =>
      signal.topIntentSet.has(intent.toLowerCase()),
    ).length;
    score += Math.min(7, likedIntentBoost * 3);

    if (signal.topCitySet.has(normalizeLocationToken(candidate.city))) {
      score += 5;
    }
    if (signal.topDistrictSet.has(normalizeLocationToken(candidate.district))) {
      score += 6;
    }
    if (signal.topStateSet.has(normalizeLocationToken(candidate.state))) {
      score += 4;
    }

    const ownValues = ownProfile.values || [];
    const valueOverlap = this.overlapCount(ownValues, candidate.values || []);
    if (valueOverlap > 0) {
      score += Math.min(8, valueOverlap * 3);
      reasons.push('Shared values');
    }

    const personalityOverlap = this.overlapCount(
      ownProfile.personalityTags || [],
      candidate.personalityTags || [],
    );
    if (personalityOverlap > 0) {
      score += Math.min(6, personalityOverlap * 2);
    }

    const distanceKm = this.distanceKmBetween(
      ownProfile.locationLat,
      ownProfile.locationLng,
      candidate.locationLat,
      candidate.locationLng,
    );
    if (distanceKm !== null) {
      if (distanceKm <= 2) {
        score += 12;
        reasons.push('Very close to you');
      } else if (distanceKm <= 8) {
        score += 8;
        reasons.push('Nearby match');
      } else if (distanceKm <= 20) {
        score += 4;
      }
    }

    const desirability = quality?.desirability ?? 0.5;
    score += Math.round(desirability * 10);
    if ((quality?.exposure || 0) < 5) {
      score += 3;
    }
    if ((quality?.exposure || 0) > 120 && desirability < 0.18) {
      score -= 6;
    }
    if (desirability >= 0.62) {
      reasons.push('Strong community response');
    }

    const completeness = this.profileCompleteness(candidate);
    score += Math.round(completeness * 10);
    const modelCompleteness = Math.max(
      0,
      Math.min(candidate.profileCompleteness || 0, 100),
    );
    score += Math.round(modelCompleteness * 0.07);
    if (modelCompleteness >= 80) {
      reasons.push('Detailed profile');
    }

    const freshnessBoost = this.freshnessBoost(candidate.updatedAt);
    score += freshnessBoost;

    const activityBoost = this.activityBoost(candidate.userLastActiveAt);
    score += activityBoost;
    if (activityBoost >= 5) {
      reasons.push('Recently active');
    }

    score += this.explorationBoost(
      String(candidate._id),
      String(ownProfile.userId),
    );

    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    const fallbackReason =
      reasons.length > 0 ? reasons : ['Aligned with your preferences'];

    const displayName = (candidate.displayName || 'Profile').trim();

    return {
      score: clamped,
      reasons: fallbackReason.slice(0, 3),
      trustScore: trusted,
      updatedAtMs: candidate.updatedAt
        ? new Date(candidate.updatedAt).getTime()
        : 0,
      card: {
        profileId: String(candidate._id),
        userId: String(candidate.userId),
        gender: candidate.gender ?? ProfileGender.NON_BINARY,
        age: candidate.age,
        city: candidate.city,
        intents: candidate.intents || [],
        interests: (candidate.interests || []).slice(0, 3),
        trustScore: trusted,
        maskedName: `${displayName.charAt(0).toUpperCase()}*`,
        teaserBio: (candidate.bio || '').slice(0, 120),
        primaryPhotoUrl: (candidate.photos || [])[0],
        photos: (candidate.photos || []).slice(0, 6),
        compatibilityScore: clamped,
        matchReasons: fallbackReason.slice(0, 3),
        openingMove: candidate.openingMove?.trim() || undefined,
        distanceKm:
          distanceKm === null ? undefined : Number(distanceKm.toFixed(1)),
      },
    };
  }

  private isMutuallyCompatible(
    ownProfile: ProfileDocument,
    candidate: ProfileCandidate,
    options?: { relaxCandidateCity?: boolean; relaxDistanceCap?: boolean },
  ): boolean {
    const ownGender = ownProfile.gender;
    const candidateGender = candidate.gender;
    const activeCity = this.getDiscoveryCity(ownProfile);

    if (ownProfile.lookingFor?.length) {
      const ownLooksFor = ownProfile.lookingFor;
      if (!ownLooksFor.includes(candidateGender)) return false;
    }

    if (candidate.lookingFor?.length) {
      const skipReciprocalGenderCheck =
        ownGender === ProfileGender.NON_BINARY &&
        ownProfile.lookingFor?.length === 3;
      if (
        !skipReciprocalGenderCheck &&
        !candidate.lookingFor.includes(ownGender)
      ) {
        return false;
      }
    }

    const ownAge = ownProfile.age;
    const candidateMin = candidate.preferredAgeMin || 18;
    const candidateMax = candidate.preferredAgeMax || 100;
    if (ownAge < candidateMin || ownAge > candidateMax) return false;

    if (candidate.preferredCities?.length && !options?.relaxCandidateCity) {
      const matchesAllowedCity = candidate.preferredCities.some((city) =>
        sameLocationValue(city, activeCity),
      );
      if (!matchesAllowedCity) return false;
    }

    const ownDistanceCapBase = Math.max(1, ownProfile.maxDistanceKm || 80);
    const ownDistanceCap = options?.relaxDistanceCap
      ? Math.round(ownDistanceCapBase * 1.6)
      : ownDistanceCapBase;
    const distance = this.distanceKmBetween(
      ownProfile.locationLat,
      ownProfile.locationLng,
      candidate.locationLat,
      candidate.locationLng,
    );
    if (distance !== null && distance > ownDistanceCap) return false;

    const candidateDistanceCapBase = Math.max(1, candidate.maxDistanceKm || 80);
    const candidateDistanceCap = options?.relaxDistanceCap
      ? Math.round(candidateDistanceCapBase * 1.6)
      : candidateDistanceCapBase;
    const reciprocalDistance = this.distanceKmBetween(
      candidate.locationLat,
      candidate.locationLng,
      ownProfile.locationLat,
      ownProfile.locationLng,
    );
    if (
      reciprocalDistance !== null &&
      reciprocalDistance > candidateDistanceCap
    ) {
      return false;
    }

    return true;
  }

  private overlapCount(one: string[], two: string[]): number {
    const setTwo = new Set(two.map((entry) => entry.toLowerCase()));
    return one.filter((entry) => setTwo.has(entry.toLowerCase())).length;
  }

  private sharedItems(one: string[], two: string[], limit: number): string[] {
    const setTwo = new Set(two.map((entry) => entry.toLowerCase()));
    return one
      .filter((entry) => setTwo.has(entry.toLowerCase()))
      .slice(0, limit);
  }

  private profileCompleteness(profile: ProfileCandidate): number {
    const checks = [
      Boolean(profile.bio?.trim()),
      Boolean(profile.jobTitle?.trim()),
      Boolean(profile.company?.trim()),
      Boolean(profile.education?.trim()),
      Boolean(profile.openingMove?.trim()),
      (profile.photos || []).length > 0,
      (profile.prompts || []).length > 0,
      (profile.languages || []).length > 0,
      (profile.interests || []).length > 0,
      (profile.values || []).length > 0,
      (profile.personalityTags || []).length > 0,
    ];
    const completed = checks.filter(Boolean).length;
    return completed / checks.length;
  }

  private freshnessBoost(updatedAt?: Date): number {
    if (!updatedAt) return 0;
    const days = (Date.now() - new Date(updatedAt).getTime()) / 86400000;
    if (days <= 2) return 8;
    if (days <= 7) return 5;
    if (days <= 14) return 2;
    return 0;
  }

  private activityBoost(lastActiveAt?: Date): number {
    if (!lastActiveAt) return 0;
    const hours = (Date.now() - new Date(lastActiveAt).getTime()) / 3600000;
    if (hours <= 8) return 7;
    if (hours <= 24) return 5;
    if (hours <= 72) return 3;
    if (hours <= 168) return 1;
    return 0;
  }

  private explorationBoost(candidateId: string, userId: string): number {
    const seed = `${candidateId}:${userId}`;
    const hash = seed.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return hash % 4;
  }

  private getDiscoveryCity(
    profile: Pick<
      ProfileDocument,
      'city' | 'travelModeEnabled' | 'travelModeCity'
    >,
  ): string {
    if (profile.travelModeEnabled && profile.travelModeCity?.trim()) {
      return profile.travelModeCity.trim();
    }
    return profile.city;
  }

  private distanceKmBetween(
    latA?: number,
    lngA?: number,
    latB?: number,
    lngB?: number,
  ): number | null {
    if (
      typeof latA !== 'number' ||
      typeof lngA !== 'number' ||
      typeof latB !== 'number' ||
      typeof lngB !== 'number'
    ) {
      return null;
    }
    const toRad = (value: number) => (value * Math.PI) / 180;
    const dLat = toRad(latB - latA);
    const dLng = toRad(lngB - lngA);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(latA)) *
        Math.cos(toRad(latB)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const earthRadiusKm = 6371;
    return earthRadiusKm * c;
  }

  private async hideOutgoingSwipesAfterMatch(
    userId: string,
    keepProfileId: string,
  ): Promise<void> {
    await this.swipeModel.updateMany(
      {
        fromUserId: new Types.ObjectId(userId),
        action: { $in: [SwipeAction.RIGHT, SwipeAction.SUPER] },
        toProfileId: { $ne: new Types.ObjectId(keepProfileId) },
        hiddenAfterMatch: { $ne: true },
      },
      {
        $set: {
          hiddenAfterMatch: true,
          hiddenAfterMatchAt: new Date(),
        },
      },
    );
  }

  private mergeObjectIds(items: Types.ObjectId[]): Types.ObjectId[] {
    const seen = new Set<string>();
    const merged: Types.ObjectId[] = [];
    items.forEach((item) => {
      const id = String(item);
      if (seen.has(id)) return;
      seen.add(id);
      merged.push(item);
    });
    return merged;
  }

  private dedupeCards(cards: DiscoverCard[]): DiscoverCard[] {
    const seen = new Set<string>();
    return cards.filter((card) => {
      if (seen.has(card.profileId)) return false;
      seen.add(card.profileId);
      return true;
    });
  }

  private async invalidateDiscoverCache(userId: string): Promise<void> {
    await Promise.all([
      this.redisService.del(`discover:v4:${userId}:5`),
      this.redisService.del(`discover:v4:${userId}:10`),
      this.redisService.del(`discover:v4:${userId}:20`),
      this.redisService.del(`discover:v4:${userId}:50`),
    ]);
  }

  private async fetchCandidates({
    ownProfile,
    userObjectId,
    excluded,
    excludedUserIds,
    ageMin,
    ageMax,
    candidateLimit,
    relaxPreferredCities,
  }: {
    ownProfile: ProfileDocument;
    userObjectId: Types.ObjectId;
    excluded: Types.ObjectId[];
    excludedUserIds: Types.ObjectId[];
    ageMin: number;
    ageMax: number;
    candidateLimit: number;
    relaxPreferredCities: boolean;
  }): Promise<ProfileCandidate[]> {
    return this.profileModel.aggregate<ProfileCandidate>([
      {
        $match: {
          userId: { $nin: [userObjectId, ...excludedUserIds] },
          _id: { $nin: excluded },
          discoverable: true,
          onboardingCompleted: true,
          age: { $gte: ageMin, $lte: ageMax },
          ...(ownProfile.lookingFor?.length
            ? { gender: { $in: ownProfile.lookingFor } }
            : {}),
          ...(ownProfile.preferredCities?.length && !relaxPreferredCities
            ? { city: { $in: ownProfile.preferredCities } }
            : {}),
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      { $match: { 'user.verified': true, 'user.active': true } },
      { $sort: { trustScore: -1, updatedAt: -1 } },
      { $limit: candidateLimit },
      {
        $addFields: {
          userLastActiveAt: '$user.lastActiveAt',
        },
      },
      {
        $project: {
          user: 0,
        },
      },
    ]);
  }
}
