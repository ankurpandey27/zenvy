import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage, Types } from 'mongoose';
import { hash } from 'bcryptjs';

import { User, UserDocument, UserRole } from '../auth/schemas/user.schema';
import {
  CreditWallet,
  CreditWalletDocument,
} from '../billing/schemas/credit-wallet.schema';
import {
  Subscription,
  SubscriptionDocument,
  SubscriptionPlanId,
  SubscriptionStatus,
} from '../billing/schemas/subscription.schema';
import { Message, MessageDocument } from '../chat/schemas/message.schema';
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
  RewindState,
  RewindStateDocument,
} from '../rewind/schemas/rewind-state.schema';
import {
  Report,
  ReportDocument,
  ReportStatus,
} from '../safety/schemas/report.schema';
import { UpdateConfigDto } from './dto/update-config.dto';
import {
  AdminConfig,
  AdminConfigDocument,
} from './schemas/admin-config.schema';
import { AdminUserFiltersDto } from './dto/admin-user-filters.dto';
import { ReviewReportDto } from './dto/review-report.dto';

interface DemoSeedProfile {
  key: string;
  email: string;
  phone: string;
  password: string;
  displayName: string;
  age: number;
  city: string;
  preferredAgeMin: number;
  preferredAgeMax: number;
  preferredCities: string[];
  gender: ProfileGender;
  lookingFor: ProfileGender[];
  intents: string[];
  interests: string[];
  bio: string;
  trustScore: number;
  jobTitle: string;
  company: string;
  education: string;
  heightCm: number;
  languages: string[];
  lifestyleTags: string[];
  photos: string[];
  prompts: string[];
  wallet: {
    unlockCredits: number;
    rewindCredits: number;
    rolloverCredits: number;
  };
  subscription: {
    planId: SubscriptionPlanId;
    priceInr: number;
    includedUnlockCredits: number;
    includedRewindCredits: number;
  };
}

interface SeedCredential {
  label: string;
  email: string;
  password: string;
}

interface AdminUserDirectoryItem {
  _id: Types.ObjectId | string;
  email?: string;
  phone?: string;
  role?: string;
  verified?: boolean;
  active?: boolean;
  createdAt?: Date;
  profile?: {
    displayName?: string;
    city?: string;
    district?: string;
    state?: string;
    country?: string;
    pincode?: string;
    trustScore?: number;
  } | null;
  subscription?: {
    planId?: string;
    status?: string;
    renewsAt?: Date | string;
  } | null;
}

interface GeoMetric {
  label: string;
  count: number;
}

interface SeedLocationMeta {
  country: string;
  countryCode: string;
  state: string;
  stateCode: string;
  district: string;
  pincode: string;
  lat: number;
  lng: number;
}

interface AdminReportRecord {
  _id: string;
  status: string;
  source: string;
  reasonCategory: string;
  detail?: string;
  resolutionAction?: string;
  createdAt?: Date;
  reviewedAt?: Date;
  reporter?: {
    _id?: string;
    email?: string;
    phone?: string;
  } | null;
  target?: {
    _id?: string;
    email?: string;
    phone?: string;
    verified?: boolean;
    active?: boolean;
  } | null;
}

const CITY_LOCATION_CATALOG: Record<string, SeedLocationMeta> = {
  Bengaluru: {
    country: 'India',
    countryCode: 'IN',
    state: 'Karnataka',
    stateCode: 'KA',
    district: 'Bangalore Urban',
    pincode: '560001',
    lat: 12.9716,
    lng: 77.5946,
  },
  Mumbai: {
    country: 'India',
    countryCode: 'IN',
    state: 'Maharashtra',
    stateCode: 'MH',
    district: 'Mumbai',
    pincode: '400001',
    lat: 19.076,
    lng: 72.8777,
  },
  Delhi: {
    country: 'India',
    countryCode: 'IN',
    state: 'Delhi',
    stateCode: 'DL',
    district: 'Central Delhi',
    pincode: '110001',
    lat: 28.6139,
    lng: 77.209,
  },
  Pune: {
    country: 'India',
    countryCode: 'IN',
    state: 'Maharashtra',
    stateCode: 'MH',
    district: 'Pune',
    pincode: '411001',
    lat: 18.5204,
    lng: 73.8567,
  },
  Hyderabad: {
    country: 'India',
    countryCode: 'IN',
    state: 'Telangana',
    stateCode: 'TS',
    district: 'Hyderabad',
    pincode: '500001',
    lat: 17.385,
    lng: 78.4867,
  },
  Chennai: {
    country: 'India',
    countryCode: 'IN',
    state: 'Tamil Nadu',
    stateCode: 'TN',
    district: 'Chennai',
    pincode: '600001',
    lat: 13.0827,
    lng: 80.2707,
  },
  Kolkata: {
    country: 'India',
    countryCode: 'IN',
    state: 'West Bengal',
    stateCode: 'WB',
    district: 'Kolkata',
    pincode: '700001',
    lat: 22.5726,
    lng: 88.3639,
  },
  Ahmedabad: {
    country: 'India',
    countryCode: 'IN',
    state: 'Gujarat',
    stateCode: 'GJ',
    district: 'Ahmedabad',
    pincode: '380001',
    lat: 23.0225,
    lng: 72.5714,
  },
  Jaipur: {
    country: 'India',
    countryCode: 'IN',
    state: 'Rajasthan',
    stateCode: 'RJ',
    district: 'Jaipur',
    pincode: '302001',
    lat: 26.9124,
    lng: 75.7873,
  },
  Chandigarh: {
    country: 'India',
    countryCode: 'IN',
    state: 'Chandigarh',
    stateCode: 'CH',
    district: 'Chandigarh',
    pincode: '160001',
    lat: 30.7333,
    lng: 76.7794,
  },
};

@Injectable()
export class AdminService {
  constructor(
    private readonly configService: ConfigService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Match.name) private readonly matchModel: Model<MatchDocument>,
    @InjectModel(CreditWallet.name)
    private readonly walletModel: Model<CreditWalletDocument>,
    @InjectModel(Subscription.name)
    private readonly subscriptionModel: Model<SubscriptionDocument>,
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
    @InjectModel(Message.name)
    private readonly messageModel: Model<MessageDocument>,
    @InjectModel(RewindState.name)
    private readonly rewindStateModel: Model<RewindStateDocument>,
    @InjectModel(Report.name)
    private readonly reportModel: Model<ReportDocument>,
    @InjectModel(AdminConfig.name)
    private readonly configModel: Model<AdminConfigDocument>,
  ) {}

  async dashboard(filters: AdminUserFiltersDto = {}) {
    const users = await this.getDirectoryUsers(filters, 5000);
    const userIds = users.map((user) => new Types.ObjectId(String(user._id)));

    const activeMatches = userIds.length
      ? await this.matchModel.countDocuments({
          status: MatchStatus.ACTIVE,
          $or: [{ userAId: { $in: userIds } }, { userBId: { $in: userIds } }],
        })
      : 0;
    const pendingMatches = userIds.length
      ? await this.matchModel.countDocuments({
          status: MatchStatus.PENDING,
          $or: [{ userAId: { $in: userIds } }, { userBId: { $in: userIds } }],
        })
      : 0;
    const wallets: Array<{ unlockCredits: number; rewindCredits: number }> =
      userIds.length
        ? await this.walletModel
            .find({ userId: { $in: userIds } })
            .select({ unlockCredits: 1, rewindCredits: 1, _id: 0 })
            .lean<Array<{ unlockCredits: number; rewindCredits: number }>>()
        : [];

    const totalUnlockCredits = wallets.reduce(
      (sum, wallet) => sum + wallet.unlockCredits,
      0,
    );
    const totalRewindCredits = wallets.reduce(
      (sum, wallet) => sum + wallet.rewindCredits,
      0,
    );
    const now = Date.now();
    const activeSubscriptions = users.filter((user) => {
      if (!user.subscription) return false;
      if (user.subscription.status !== SubscriptionStatus.ACTIVE) return false;
      if (!user.subscription.renewsAt) return false;
      return new Date(user.subscription.renewsAt).getTime() >= now;
    }).length;
    const openReports = userIds.length
      ? await this.reportModel.countDocuments({
          targetUserId: { $in: userIds },
          status: { $in: [ReportStatus.OPEN, ReportStatus.REVIEWING] },
        })
      : 0;

    return {
      users: users.length,
      verifiedUsers: users.filter((user) => user.verified).length,
      activeMatches,
      pendingMatches,
      activeSubscriptions,
      openReports,
      credits: {
        totalUnlockCredits,
        totalRewindCredits,
      },
      geoInsights: this.buildGeoInsights(users),
      appliedFilters: {
        countryCode: filters.countryCode || '',
        stateCode: filters.stateCode || '',
        district: filters.district || '',
        city: filters.city || '',
        pincode: filters.pincode || '',
        query: filters.query || '',
      },
    };
  }

  async listUsers(filters: AdminUserFiltersDto = {}) {
    return this.getDirectoryUsers(filters, filters.limit || 40);
  }

  async listReports(limit = 40): Promise<AdminReportRecord[]> {
    const reports = await this.reportModel
      .find({})
      .sort({ createdAt: -1 })
      .limit(Math.min(Math.max(limit, 1), 200))
      .lean<Array<Report & { _id: Types.ObjectId }>>();

    const userIds = Array.from(
      new Set(
        reports.flatMap((report) => [
          String(report.reporterUserId),
          String(report.targetUserId),
        ]),
      ),
    ).map((id) => new Types.ObjectId(id));

    const users = await this.userModel
      .find({ _id: { $in: userIds } })
      .select({ email: 1, phone: 1, verified: 1, active: 1 })
      .lean<
        Array<{
          _id: Types.ObjectId;
          email?: string;
          phone?: string;
          verified?: boolean;
          active?: boolean;
        }>
      >();
    const userMap = new Map(users.map((user) => [String(user._id), user]));

    return reports.map((report) => {
      const reporter = userMap.get(String(report.reporterUserId));
      const target = userMap.get(String(report.targetUserId));

      return {
        _id: String(report._id),
        status: report.status,
        source: report.source,
        reasonCategory: report.reasonCategory,
        detail: report.detail,
        resolutionAction: report.resolutionAction,
        createdAt: report.createdAt,
        reviewedAt: report.reviewedAt,
        reporter: reporter
          ? {
              _id: String(reporter._id),
              email: reporter.email,
              phone: reporter.phone,
            }
          : null,
        target: target
          ? {
              _id: String(target._id),
              email: target.email,
              phone: target.phone,
              verified: target.verified,
              active: target.active,
            }
          : null,
      };
    });
  }

  async reviewReport(
    adminUserId: string,
    reportId: string,
    dto: ReviewReportDto,
  ) {
    const report = await this.reportModel.findById(reportId);
    if (!report) throw new NotFoundException('Report not found');

    report.status = dto.status;
    report.adminNote = dto.adminNote?.trim() || '';
    report.resolutionAction = dto.resolutionAction?.trim() || '';
    report.reviewedByUserId = new Types.ObjectId(adminUserId);
    report.reviewedAt = new Date();
    await report.save();

    if (
      report.resolutionAction === 'suspend' ||
      report.resolutionAction === 'ban'
    ) {
      const userPatch: { active: boolean; verified?: boolean } = {
        active: false,
      };
      if (report.resolutionAction === 'ban') {
        userPatch.verified = false;
      }
      await this.userModel.findByIdAndUpdate(report.targetUserId, {
        ...userPatch,
      });
    }

    return {
      ok: true,
      reportId: String(report._id),
      status: report.status,
      resolutionAction: report.resolutionAction,
    };
  }

  async upsertConfig(dto: UpdateConfigDto): Promise<AdminConfigDocument> {
    return this.configModel.findOneAndUpdate(
      { key: dto.key },
      { key: dto.key, value: dto.value },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }

  async listConfigs(): Promise<AdminConfigDocument[]> {
    return this.configModel.find({}).sort({ key: 1 });
  }

  async seedDemoData(): Promise<{
    createdUsers: number;
    profilesSeeded: number;
    matchesSeeded: number;
    credentials: {
      admin: SeedCredential;
      users: SeedCredential[];
    };
  }> {
    const sharedPassword = 'DemoPass@123';
    const catalog: DemoSeedProfile[] = [
      {
        key: 'primary-female',
        email: 'riya.primary@zenvy.demo',
        phone: '+919811000001',
        password: sharedPassword,
        displayName: 'Riya',
        age: 26,
        city: 'Bengaluru',
        preferredAgeMin: 25,
        preferredAgeMax: 33,
        preferredCities: ['Bengaluru', 'Mumbai'],
        gender: ProfileGender.WOMAN,
        lookingFor: [ProfileGender.MAN],
        intents: ['serious', 'long-term'],
        interests: ['travel', 'coffee', 'books', 'running'],
        bio: 'Product designer, early riser, and planning my next mountain trip.',
        trustScore: 96,
        jobTitle: 'Product Designer',
        company: 'Fintech Startup',
        education: 'NID Ahmedabad',
        heightCm: 167,
        languages: ['Hindi', 'English', 'Kannada'],
        lifestyleTags: ['non-smoker', 'social-drinker', 'active-lifestyle'],
        photos: [
          'https://picsum.photos/seed/zenvy-riya-1/640/960',
          'https://picsum.photos/seed/zenvy-riya-2/640/960',
          'https://picsum.photos/seed/zenvy-riya-3/640/960',
        ],
        prompts: [
          'My ideal Sunday: brunch and bookstores.',
          'Green flag I love: consistent communication.',
          'Never have I ever: skipped airport chai.',
        ],
        wallet: { unlockCredits: 8, rewindCredits: 4, rolloverCredits: 2 },
        subscription: {
          planId: SubscriptionPlanId.MATCH_PACK_149,
          priceInr: 149,
          includedUnlockCredits: 8,
          includedRewindCredits: 2,
        },
      },
      {
        key: 'primary-male',
        email: 'aarav.primary@zenvy.demo',
        phone: '+919811000002',
        password: sharedPassword,
        displayName: 'Aarav',
        age: 28,
        city: 'Bengaluru',
        preferredAgeMin: 24,
        preferredAgeMax: 31,
        preferredCities: ['Bengaluru'],
        gender: ProfileGender.MAN,
        lookingFor: [ProfileGender.WOMAN],
        intents: ['serious'],
        interests: ['fitness', 'podcasts', 'travel'],
        bio: 'Engineering manager who cooks better than he codes on weekends.',
        trustScore: 92,
        jobTitle: 'Engineering Manager',
        company: 'SaaS Company',
        education: 'BITS Pilani',
        heightCm: 180,
        languages: ['Hindi', 'English'],
        lifestyleTags: ['non-smoker', 'social-drinker', 'gym-regular'],
        photos: [
          'https://picsum.photos/seed/zenvy-aarav-1/640/960',
          'https://picsum.photos/seed/zenvy-aarav-2/640/960',
        ],
        prompts: [
          'Best first date: coffee walk plus arcade.',
          'I value: empathy and humor.',
        ],
        wallet: { unlockCredits: 6, rewindCredits: 3, rolloverCredits: 1 },
        subscription: {
          planId: SubscriptionPlanId.MATCH_PACK_149,
          priceInr: 149,
          includedUnlockCredits: 8,
          includedRewindCredits: 2,
        },
      },
      {
        key: 'meera',
        email: 'meera.demo@zenvy.demo',
        phone: '+919811000003',
        password: sharedPassword,
        displayName: 'Meera',
        age: 25,
        city: 'Mumbai',
        preferredAgeMin: 26,
        preferredAgeMax: 34,
        preferredCities: ['Mumbai', 'Bengaluru'],
        gender: ProfileGender.WOMAN,
        lookingFor: [ProfileGender.MAN],
        intents: ['serious', 'explore'],
        interests: ['music', 'beaches', 'art'],
        bio: 'Music producer and sunset collector.',
        trustScore: 89,
        jobTitle: 'Music Producer',
        company: 'Independent',
        education: 'KM Music Conservatory',
        heightCm: 165,
        languages: ['Hindi', 'English'],
        lifestyleTags: ['non-smoker', 'social-drinker'],
        photos: ['https://picsum.photos/seed/zenvy-meera-1/640/960'],
        prompts: ['The way to my heart: thoughtful playlists.'],
        wallet: { unlockCredits: 5, rewindCredits: 2, rolloverCredits: 0 },
        subscription: {
          planId: SubscriptionPlanId.MATCH_PACK_149,
          priceInr: 149,
          includedUnlockCredits: 8,
          includedRewindCredits: 2,
        },
      },
      {
        key: 'kabir',
        email: 'kabir.demo@zenvy.demo',
        phone: '+919811000004',
        password: sharedPassword,
        displayName: 'Kabir',
        age: 29,
        city: 'Delhi',
        preferredAgeMin: 23,
        preferredAgeMax: 30,
        preferredCities: ['Delhi', 'Bengaluru'],
        gender: ProfileGender.MAN,
        lookingFor: [ProfileGender.WOMAN],
        intents: ['long-term'],
        interests: ['photography', 'coffee', 'road-trips'],
        bio: 'Street photographer who loves old city walks.',
        trustScore: 87,
        jobTitle: 'Brand Photographer',
        company: 'Freelance',
        education: 'Delhi College of Art',
        heightCm: 178,
        languages: ['Hindi', 'English', 'Punjabi'],
        lifestyleTags: ['non-smoker'],
        photos: ['https://picsum.photos/seed/zenvy-kabir-1/640/960'],
        prompts: ['Ideal plan: chai, camera, and conversations.'],
        wallet: { unlockCredits: 4, rewindCredits: 2, rolloverCredits: 0 },
        subscription: {
          planId: SubscriptionPlanId.MATCH_PACK_149,
          priceInr: 149,
          includedUnlockCredits: 8,
          includedRewindCredits: 2,
        },
      },
      {
        key: 'ananya',
        email: 'ananya.demo@zenvy.demo',
        phone: '+919811000005',
        password: sharedPassword,
        displayName: 'Ananya',
        age: 27,
        city: 'Pune',
        preferredAgeMin: 27,
        preferredAgeMax: 35,
        preferredCities: ['Pune', 'Mumbai', 'Bengaluru'],
        gender: ProfileGender.WOMAN,
        lookingFor: [ProfileGender.MAN],
        intents: ['serious'],
        interests: ['yoga', 'books', 'cafe hopping'],
        bio: 'Doctor, plant mom, and board game enthusiast.',
        trustScore: 91,
        jobTitle: 'Doctor',
        company: 'City Hospital',
        education: 'AIIMS',
        heightCm: 163,
        languages: ['Hindi', 'English', 'Marathi'],
        lifestyleTags: ['non-smoker', 'early-riser'],
        photos: ['https://picsum.photos/seed/zenvy-ananya-1/640/960'],
        prompts: ['Quick way to impress me: kindness with staff.'],
        wallet: { unlockCredits: 7, rewindCredits: 3, rolloverCredits: 0 },
        subscription: {
          planId: SubscriptionPlanId.MATCH_PLUS_299,
          priceInr: 299,
          includedUnlockCredits: 16,
          includedRewindCredits: 5,
        },
      },
      {
        key: 'vivek',
        email: 'vivek.demo@zenvy.demo',
        phone: '+919811000006',
        password: sharedPassword,
        displayName: 'Vivek',
        age: 30,
        city: 'Hyderabad',
        preferredAgeMin: 24,
        preferredAgeMax: 32,
        preferredCities: ['Hyderabad', 'Bengaluru'],
        gender: ProfileGender.MAN,
        lookingFor: [ProfileGender.WOMAN],
        intents: ['serious', 'long-term'],
        interests: ['startups', 'cycling', 'cricket'],
        bio: 'Founder by weekday, cyclist by sunrise.',
        trustScore: 86,
        jobTitle: 'Startup Founder',
        company: 'Stealth Startup',
        education: 'IIT Madras',
        heightCm: 182,
        languages: ['Hindi', 'English', 'Telugu'],
        lifestyleTags: ['non-smoker', 'fitness-focused'],
        photos: ['https://picsum.photos/seed/zenvy-vivek-1/640/960'],
        prompts: ['I can talk for hours about: product ideas.'],
        wallet: { unlockCredits: 3, rewindCredits: 2, rolloverCredits: 0 },
        subscription: {
          planId: SubscriptionPlanId.MATCH_PACK_149,
          priceInr: 149,
          includedUnlockCredits: 8,
          includedRewindCredits: 2,
        },
      },
    ];

    let createdUsers = 0;
    const seededUsers = new Map<string, UserDocument>();
    const seededProfiles = new Map<string, ProfileDocument>();

    for (const entry of catalog) {
      const ensuredUser = await this.ensureUser(entry);
      if (ensuredUser.created) createdUsers += 1;
      seededUsers.set(entry.key, ensuredUser.user);
      const locationMeta = this.getSeedLocation(entry.city);

      const profile = await this.profileModel.findOneAndUpdate(
        { userId: ensuredUser.user._id },
        {
          userId: ensuredUser.user._id,
          displayName: entry.displayName,
          age: entry.age,
          city: entry.city,
          country: locationMeta.country,
          countryCode: locationMeta.countryCode,
          state: locationMeta.state,
          stateCode: locationMeta.stateCode,
          district: locationMeta.district,
          pincode: locationMeta.pincode,
          preferredAgeMin: entry.preferredAgeMin,
          preferredAgeMax: entry.preferredAgeMax,
          preferredCities: entry.preferredCities,
          gender: entry.gender,
          lookingFor: entry.lookingFor,
          intents: entry.intents,
          interests: entry.interests,
          bio: entry.bio,
          trustScore: entry.trustScore,
          jobTitle: entry.jobTitle,
          company: entry.company,
          education: entry.education,
          heightCm: entry.heightCm,
          languages: entry.languages,
          lifestyleTags: entry.lifestyleTags,
          values: ['communication', 'kindness', 'consistency'],
          personalityTags: ['empathetic', 'curious'],
          openingMove: 'What is one thing that always makes your day better?',
          photos: entry.photos,
          prompts: entry.prompts,
          locationLat: locationMeta.lat,
          locationLng: locationMeta.lng,
          locationUpdatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
          profileCompleteness: 95,
          onboardingCompleted: true,
          onboardingCompletedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          discoverable: true,
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );
      seededProfiles.set(entry.key, profile);

      const rolloverExpiry = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);
      await this.walletModel.findOneAndUpdate(
        { userId: ensuredUser.user._id },
        {
          userId: ensuredUser.user._id,
          unlockCredits: entry.wallet.unlockCredits,
          rewindCredits: entry.wallet.rewindCredits,
          rolloverCredits: entry.wallet.rolloverCredits,
          rolloverExpiresAt: rolloverExpiry,
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );

      const startedAt = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
      const renewsAt = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000);
      await this.subscriptionModel.findOneAndUpdate(
        { userId: ensuredUser.user._id },
        {
          userId: ensuredUser.user._id,
          planId: entry.subscription.planId,
          status: SubscriptionStatus.ACTIVE,
          priceInr: entry.subscription.priceInr,
          includedUnlockCredits: entry.subscription.includedUnlockCredits,
          includedRewindCredits: entry.subscription.includedRewindCredits,
          aiPromptAssistEnabled: true,
          startedAt,
          renewsAt,
          autoRenew: true,
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );
    }

    const primaryFemale = seededUsers.get('primary-female');
    const primaryMale = seededUsers.get('primary-male');
    const kabir = seededUsers.get('kabir');
    if (!primaryFemale || !primaryMale || !kabir) {
      throw new Error('Seed catalog is misconfigured');
    }

    const activeMatch = await this.ensureMatch(
      primaryFemale._id,
      primaryMale._id,
      {
        status: MatchStatus.ACTIVE,
        chatUnlocked: true,
        unlockBy: primaryFemale._id,
      },
    );

    await this.ensureMatch(primaryFemale._id, kabir._id, {
      status: MatchStatus.PENDING,
      chatUnlocked: false,
    });

    const existingMessages = await this.messageModel.countDocuments({
      matchId: activeMatch._id,
    });
    if (existingMessages === 0) {
      await this.messageModel.insertMany([
        {
          matchId: activeMatch._id,
          senderUserId: primaryFemale._id,
          text: 'Hey Aarav, noticed you like travel too. Favorite weekend escape?',
        },
        {
          matchId: activeMatch._id,
          senderUserId: primaryMale._id,
          text: 'Hi Riya, Coorg for sure. Coffee estates plus long drives. You?',
        },
        {
          matchId: activeMatch._id,
          senderUserId: primaryFemale._id,
          text: 'Goa during off-season. Calm beaches and good food.',
        },
      ]);
    }

    const rejectedProfiles = [
      seededProfiles.get('meera')?._id,
      seededProfiles.get('ananya')?._id,
    ].filter(Boolean) as Types.ObjectId[];

    await this.rewindStateModel.findOneAndUpdate(
      { userId: primaryFemale._id },
      {
        userId: primaryFemale._id,
        rejectedProfileIds: rejectedProfiles,
        lastRejectedProfileId: rejectedProfiles[rejectedProfiles.length - 1],
        lastRejectedAt: new Date(Date.now() - 10 * 60 * 1000),
        freeDailyUsedAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );

    const adminEmail = this.configService
      .get<string>('ADMIN_EMAIL', 'admin@zenvy.app')
      .toLowerCase();
    const adminPassword = this.configService.get<string>(
      'ADMIN_PASSWORD',
      'ChangeMe@123',
    );

    return {
      createdUsers,
      profilesSeeded: catalog.length,
      matchesSeeded: 2,
      credentials: {
        admin: {
          label: 'Admin Console',
          email: adminEmail,
          password: adminPassword,
        },
        users: [
          {
            label: 'Primary test profile (female)',
            email: 'riya.primary@zenvy.demo',
            password: sharedPassword,
          },
          {
            label: 'Primary test profile (male)',
            email: 'aarav.primary@zenvy.demo',
            password: sharedPassword,
          },
          {
            label: 'Extra profile for discover/swipe',
            email: 'kabir.demo@zenvy.demo',
            password: sharedPassword,
          },
        ],
      },
    };
  }

  async seedBulkProfiles(count: number): Promise<{
    requested: number;
    createdUsers: number;
    updatedUsers: number;
    womenSeeded: number;
    menSeeded: number;
    sampleMatchesSeeded: number;
    sampleCredential: SeedCredential;
  }> {
    const cities = [
      'Bengaluru',
      'Mumbai',
      'Delhi',
      'Pune',
      'Hyderabad',
      'Chennai',
      'Kolkata',
      'Ahmedabad',
      'Jaipur',
      'Chandigarh',
    ];
    const men = [
      'Aarav',
      'Vihaan',
      'Kabir',
      'Arjun',
      'Rohan',
      'Ishaan',
      'Aditya',
      'Kunal',
      'Yash',
      'Reyansh',
      'Armaan',
      'Pranav',
      'Dhruv',
      'Manav',
      'Harsh',
    ];
    const women = [
      'Riya',
      'Aisha',
      'Ananya',
      'Meera',
      'Sana',
      'Ira',
      'Naina',
      'Diya',
      'Kavya',
      'Myra',
      'Tara',
      'Samaira',
      'Kiara',
      'Navya',
      'Siya',
    ];
    const jobTitlesWomen = [
      'Product Designer',
      'Marketing Manager',
      'Doctor',
      'Architect',
      'Data Analyst',
      'Lawyer',
      'Brand Strategist',
    ];
    const jobTitlesMen = [
      'Software Engineer',
      'Product Manager',
      'Founder',
      'Consultant',
      'Photographer',
      'Finance Analyst',
      'Sales Lead',
    ];
    const educationPool = [
      'B.Tech',
      'MBA',
      'M.Des',
      'MBBS',
      'BBA',
      'MCA',
      'B.Com',
    ];
    const intentsPool = [
      ['serious', 'long-term'],
      ['serious'],
      ['long-term'],
      ['explore', 'serious'],
      ['friendship', 'serious'],
      ['friendship', 'explore'],
    ];
    const interestsPool = [
      ['travel', 'coffee', 'music'],
      ['fitness', 'podcasts', 'books'],
      ['food', 'movies', 'weekend-trips'],
      ['yoga', 'hiking', 'art'],
      ['gaming', 'cricket', 'memes'],
      ['photography', 'dance', 'coding'],
      ['running', 'board-games', 'standup-comedy'],
      ['entrepreneurship', 'reading', 'cooking'],
    ];
    const lifestylePool = [
      ['non-smoker', 'social-drinker'],
      ['non-smoker', 'early-riser'],
      ['non-smoker', 'fitness-focused'],
      ['vegetarian-friendly', 'weekend-traveler'],
      ['pet-lover', 'coffee-first'],
    ];
    const languagesPool = [
      ['English', 'Hindi'],
      ['English', 'Hindi', 'Kannada'],
      ['English', 'Hindi', 'Marathi'],
      ['English', 'Hindi', 'Tamil'],
      ['English', 'Hindi', 'Telugu'],
      ['English', 'Hindi', 'Punjabi'],
    ];
    const promptsPool = [
      'The way to my heart: humor + honesty.',
      'Ideal first date: coffee and a long walk.',
      'Green flag I value: consistent communication.',
      'My Sunday vibe: brunch and books.',
      'We will get along if you are kind and curious.',
      'Most spontaneous thing I did: booked a same-day trip.',
    ];

    const password = 'DemoPass@123';
    const passwordHash = await hash(password, 10);
    let createdUsers = 0;
    let updatedUsers = 0;
    let womenSeeded = 0;
    let menSeeded = 0;
    const seededUsers: UserDocument[] = [];

    for (let index = 0; index < count; index += 1) {
      const isWoman = index % 2 === 0;
      const baseName = isWoman
        ? women[index % women.length]
        : men[index % men.length];
      const displayName = `${baseName} ${Math.floor(index / 10) + 1}`;
      const email = `bulk.${index + 1}@zenvy.bulk`;
      const phone = `+9188${String(10000000 + index).slice(-8)}`;
      const city = cities[Math.floor(index / 2) % cities.length];
      const cityMeta = this.getSeedLocation(city);
      const age = 21 + (index % 14);
      const preferredAgeMin = Math.max(18, age - 3);
      const preferredAgeMax = Math.min(100, age + 6);
      const interests = interestsPool[index % interestsPool.length];
      const intents = intentsPool[index % intentsPool.length];
      const lifestyleTags = lifestylePool[index % lifestylePool.length];
      const languages = languagesPool[index % languagesPool.length];
      const trustScore = 70 + (index % 30);
      const gender = isWoman ? ProfileGender.WOMAN : ProfileGender.MAN;
      const lookingFor =
        index % 10 === 0
          ? [
              isWoman ? ProfileGender.MAN : ProfileGender.WOMAN,
              ProfileGender.NON_BINARY,
            ]
          : [isWoman ? ProfileGender.MAN : ProfileGender.WOMAN];
      const secondCity = cities[(index + 3) % cities.length];
      const locationLat = cityMeta.lat + ((index % 17) - 8) * 0.0035;
      const locationLng = cityMeta.lng + ((index % 19) - 9) * 0.0035;
      const prompts = [
        promptsPool[index % promptsPool.length],
        promptsPool[(index + 2) % promptsPool.length],
        promptsPool[(index + 4) % promptsPool.length],
      ];
      const valueTags = ['communication', 'kindness', 'growth', 'respect'];
      const personalityTags = [
        'extrovert',
        'introvert',
        'ambivert',
        'planner',
        'spontaneous',
        'creative',
      ];
      const photos = [
        `https://picsum.photos/seed/zenvy-bulk-${isWoman ? 'w' : 'm'}-${index + 1}-1/720/960`,
        `https://picsum.photos/seed/zenvy-bulk-${isWoman ? 'w' : 'm'}-${index + 1}-2/720/960`,
        `https://picsum.photos/seed/zenvy-bulk-${isWoman ? 'w' : 'm'}-${index + 1}-3/720/960`,
      ];

      let user = await this.userModel.findOne({ email });
      if (!user) {
        user = await this.userModel.create({
          email,
          phone,
          passwordHash,
          role: UserRole.USER,
          verified: true,
          active: true,
          lastActiveAt: new Date(Date.now() - (index % 8) * 60 * 60 * 1000),
        });
        createdUsers += 1;
      } else {
        await this.userModel.findByIdAndUpdate(user._id, {
          phone,
          passwordHash,
          verified: true,
          active: true,
          role: UserRole.USER,
          lastActiveAt: new Date(Date.now() - (index % 8) * 60 * 60 * 1000),
        });
        updatedUsers += 1;
      }

      if (isWoman) womenSeeded += 1;
      else menSeeded += 1;
      seededUsers[index] = user;

      await this.profileModel.findOneAndUpdate(
        { userId: user._id },
        {
          userId: user._id,
          displayName,
          age,
          city,
          country: cityMeta.country,
          countryCode: cityMeta.countryCode,
          state: cityMeta.state,
          stateCode: cityMeta.stateCode,
          district: cityMeta.district,
          pincode: cityMeta.pincode,
          preferredAgeMin,
          preferredAgeMax,
          preferredCities: [city, secondCity],
          gender,
          lookingFor,
          intents,
          interests,
          bio: `Hi, I am ${displayName} from ${city}. Looking for meaningful, verified connections.`,
          trustScore,
          jobTitle: isWoman
            ? jobTitlesWomen[index % jobTitlesWomen.length]
            : jobTitlesMen[index % jobTitlesMen.length],
          company: 'Zenvy Community Network',
          education: educationPool[index % educationPool.length],
          heightCm: isWoman ? 160 + (index % 12) : 170 + (index % 15),
          languages,
          lifestyleTags,
          values: [
            valueTags[index % valueTags.length],
            valueTags[(index + 1) % valueTags.length],
          ],
          personalityTags: [
            personalityTags[index % personalityTags.length],
            personalityTags[(index + 2) % personalityTags.length],
          ],
          openingMove: promptsPool[(index + 1) % promptsPool.length].replace(
            /\.$/,
            '?',
          ),
          photos,
          prompts,
          locationLat,
          locationLng,
          locationUpdatedAt: new Date(Date.now() - (index % 12) * 3600000),
          maxDistanceKm: 80 + (index % 5) * 10,
          crossPathEnabled: true,
          crossPathRadiusKm: 2 + (index % 3),
          profileCompleteness: 92,
          onboardingCompleted: true,
          onboardingCompletedAt: new Date(Date.now() - (index % 20) * 86400000),
          discoverable: true,
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );

      const rolloverExpiry = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000);
      await this.walletModel.findOneAndUpdate(
        { userId: user._id },
        {
          userId: user._id,
          unlockCredits: 8 + (index % 4),
          rewindCredits: 2 + (index % 3),
          rolloverCredits: index % 2,
          rolloverExpiresAt: rolloverExpiry,
        },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
      );

      const hasSubscription = index % 3 !== 0;
      if (hasSubscription) {
        const startedAt = new Date(Date.now() - (index % 7) * 86400000);
        const renewsAt = new Date(Date.now() + 30 * 86400000);
        await this.subscriptionModel.findOneAndUpdate(
          { userId: user._id },
          {
            userId: user._id,
            planId:
              index % 4 === 0
                ? SubscriptionPlanId.MATCH_PLUS_299
                : SubscriptionPlanId.MATCH_PACK_149,
            status: SubscriptionStatus.ACTIVE,
            priceInr: index % 4 === 0 ? 299 : 149,
            includedUnlockCredits: index % 4 === 0 ? 16 : 8,
            includedRewindCredits: index % 4 === 0 ? 5 : 2,
            aiPromptAssistEnabled: true,
            startedAt,
            renewsAt,
            autoRenew: true,
          },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
        );
      }
    }

    let sampleMatchesSeeded = 0;
    if (seededUsers.length >= 4) {
      const sampleUser = seededUsers[0];
      const activeCounterparty = seededUsers[1];
      const pendingCounterparty = seededUsers[3];

      const activeMatch = await this.ensureMatch(
        sampleUser._id,
        activeCounterparty._id,
        {
          status: MatchStatus.ACTIVE,
          chatUnlocked: true,
          unlockBy: sampleUser._id,
        },
      );
      await this.ensureMatch(sampleUser._id, pendingCounterparty._id, {
        status: MatchStatus.PENDING,
        chatUnlocked: false,
      });

      const existingMessages = await this.messageModel.countDocuments({
        matchId: activeMatch._id,
      });
      if (existingMessages === 0) {
        await this.messageModel.insertMany([
          {
            matchId: activeMatch._id,
            senderUserId: sampleUser._id,
            text: 'Hey, your profile stood out. What does a great weekend look like for you?',
          },
          {
            matchId: activeMatch._id,
            senderUserId: activeCounterparty._id,
            text: 'Usually coffee, a long walk, and trying one good new restaurant.',
          },
        ]);
      }
      sampleMatchesSeeded = 2;
    }

    return {
      requested: count,
      createdUsers,
      updatedUsers,
      womenSeeded,
      menSeeded,
      sampleMatchesSeeded,
      sampleCredential: {
        label: 'Bulk dataset account',
        email: 'bulk.1@zenvy.bulk',
        password,
      },
    };
  }

  private async getDirectoryUsers(
    filters: AdminUserFiltersDto,
    limit: number,
  ): Promise<AdminUserDirectoryItem[]> {
    return this.userModel.aggregate<AdminUserDirectoryItem>(
      this.buildDirectoryPipeline(filters, limit),
    );
  }

  private buildDirectoryPipeline(
    filters: AdminUserFiltersDto,
    limit: number,
  ): PipelineStage[] {
    const normalizedCountryCode = filters.countryCode?.trim().toUpperCase();
    const normalizedStateCode = filters.stateCode?.trim().toUpperCase();
    const normalizedDistrict = filters.district?.trim();
    const normalizedCity = filters.city?.trim();
    const normalizedPincode = filters.pincode?.replace(/\D/g, '').slice(0, 6);
    const normalizedQuery = filters.query?.trim();

    const pipeline: PipelineStage[] = [
      {
        $lookup: {
          from: this.profileModel.collection.name,
          localField: '_id',
          foreignField: 'userId',
          as: 'profile',
        },
      },
      {
        $unwind: {
          path: '$profile',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: this.subscriptionModel.collection.name,
          localField: '_id',
          foreignField: 'userId',
          as: 'subscription',
        },
      },
      {
        $addFields: {
          subscription: { $first: '$subscription' },
        },
      },
    ];

    const match: Record<string, unknown> = {};
    if (normalizedCountryCode)
      match['profile.countryCode'] = normalizedCountryCode;
    if (normalizedStateCode) match['profile.stateCode'] = normalizedStateCode;
    if (normalizedDistrict) {
      match['profile.district'] = new RegExp(
        `^${this.escapeRegex(normalizedDistrict)}$`,
        'i',
      );
    }
    if (normalizedCity) {
      match['profile.city'] = new RegExp(this.escapeRegex(normalizedCity), 'i');
    }
    if (normalizedPincode) {
      match['profile.pincode'] = new RegExp(
        `^${this.escapeRegex(normalizedPincode)}`,
      );
    }
    if (normalizedQuery) {
      const searchRegex = new RegExp(this.escapeRegex(normalizedQuery), 'i');
      match.$or = [
        { email: searchRegex },
        { phone: searchRegex },
        { 'profile.displayName': searchRegex },
        { 'profile.city': searchRegex },
        { 'profile.state': searchRegex },
        { 'profile.district': searchRegex },
        { 'profile.pincode': searchRegex },
      ];
    }

    if (Object.keys(match).length > 0) {
      pipeline.push({ $match: match });
    }

    pipeline.push(
      { $sort: { createdAt: -1 } },
      { $limit: Math.min(Math.max(limit, 1), 5000) },
      {
        $project: {
          passwordHash: 0,
          __v: 0,
          'profile.__v': 0,
          'subscription.__v': 0,
        },
      },
    );

    return pipeline;
  }

  private buildGeoInsights(users: AdminUserDirectoryItem[]) {
    return {
      countries: this.countGeoValues(users, (user) => user.profile?.country),
      states: this.countGeoValues(users, (user) => user.profile?.state),
      districts: this.countGeoValues(users, (user) => user.profile?.district),
      cities: this.countGeoValues(users, (user) => user.profile?.city),
    };
  }

  private countGeoValues(
    users: AdminUserDirectoryItem[],
    pick: (user: AdminUserDirectoryItem) => string | undefined,
  ): GeoMetric[] {
    const counts = new Map<string, number>();
    users.forEach((user) => {
      const value = pick(user)?.trim();
      if (!value) return;
      counts.set(value, (counts.get(value) || 0) + 1);
    });

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([label, count]) => ({ label, count }));
  }

  private getSeedLocation(city: string): SeedLocationMeta {
    return CITY_LOCATION_CATALOG[city] || CITY_LOCATION_CATALOG.Bengaluru;
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private async ensureUser(
    entry: DemoSeedProfile,
  ): Promise<{ created: boolean; user: UserDocument }> {
    const normalizedEmail = entry.email.toLowerCase();
    const passwordHash = await hash(entry.password, 10);
    const existing = await this.userModel.findOne({ email: normalizedEmail });

    if (existing) {
      const user = await this.userModel.findByIdAndUpdate(
        existing._id,
        {
          email: normalizedEmail,
          phone: entry.phone,
          passwordHash,
          role: UserRole.USER,
          verified: true,
          active: true,
          lastActiveAt: new Date(),
        },
        { returnDocument: 'after' },
      );
      if (!user) throw new Error('Failed to update existing seed user');
      return { created: false, user };
    }

    const user = await this.userModel.create({
      email: normalizedEmail,
      phone: entry.phone,
      passwordHash,
      role: UserRole.USER,
      verified: true,
      active: true,
      lastActiveAt: new Date(),
    });
    return { created: true, user };
  }

  private async ensureMatch(
    userOneId: Types.ObjectId,
    userTwoId: Types.ObjectId,
    options: {
      status: MatchStatus;
      chatUnlocked: boolean;
      unlockBy?: Types.ObjectId;
    },
  ): Promise<MatchDocument> {
    const ordered = [userOneId, userTwoId].sort((a, b) =>
      String(a).localeCompare(String(b)),
    );
    const now = Date.now();
    const pendingExpiresAt = new Date(now + 18 * 60 * 60 * 1000);
    const unlockedUntil = new Date(now + 30 * 24 * 60 * 60 * 1000);

    return this.matchModel.findOneAndUpdate(
      {
        userAId: ordered[0],
        userBId: ordered[1],
      },
      {
        userAId: ordered[0],
        userBId: ordered[1],
        status: options.status,
        chatUnlocked: options.chatUnlocked,
        pendingExpiresAt,
        freeWindowUntil: pendingExpiresAt,
        unlockedByUserId: options.chatUnlocked
          ? (options.unlockBy ?? ordered[0])
          : null,
        unlockedUntil: options.chatUnlocked ? unlockedUntil : null,
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }
}
