import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { User, UserDocument } from '../auth/schemas/user.schema';
import { LocationService } from '../location/location.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import {
  Profile,
  ProfileDocument,
  ProfileGender,
} from './schemas/profile.schema';

@Injectable()
export class ProfileService {
  constructor(
    @InjectModel(Profile.name)
    private readonly profileModel: Model<ProfileDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly locationService: LocationService,
  ) {}

  async getMyProfile(userId: string): Promise<ProfileDocument | null> {
    return this.profileModel.findOne({ userId: new Types.ObjectId(userId) });
  }

  async upsertProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<ProfileDocument> {
    if (
      typeof dto.preferredAgeMin === 'number' &&
      typeof dto.preferredAgeMax === 'number' &&
      dto.preferredAgeMin > dto.preferredAgeMax
    ) {
      throw new BadRequestException(
        'preferredAgeMin must be less than or equal to preferredAgeMax',
      );
    }

    const userObjectId = new Types.ObjectId(userId);
    const existing = await this.profileModel.findOne({ userId: userObjectId });
    const defaults = {
      displayName: 'Zenvy User',
      age: 24,
      city: 'Bengaluru',
      country: 'India',
      countryCode: 'IN',
      state: 'Karnataka',
      stateCode: 'KA',
      district: 'Bangalore Urban',
      pincode: '',
      preferredAgeMin: 21,
      preferredAgeMax: 32,
      preferredCities: [],
      gender: ProfileGender.NON_BINARY,
      lookingFor: [
        ProfileGender.WOMAN,
        ProfileGender.MAN,
        ProfileGender.NON_BINARY,
      ],
      intents: ['serious'],
      interests: ['travel', 'coffee'],
      bio: '',
      jobTitle: '',
      company: '',
      education: '',
      heightCm: 0,
      languages: ['English'],
      lifestyleTags: [],
      values: [],
      personalityTags: [],
      openingMove: '',
      openingMoves: [],
      photos: [],
      prompts: [],
      locationLat: undefined,
      locationLng: undefined,
      locationUpdatedAt: undefined,
      maxDistanceKm: 80,
      ageDealbreaker: false,
      distanceDealbreaker: false,
      showPeopleOutsidePreferences: true,
      travelModeEnabled: false,
      travelModeCity: '',
      crossPathEnabled: true,
      crossPathRadiusKm: 2,
      profileCompleteness: 0,
      onboardingCompleted: false,
      onboardingCompletedAt: undefined,
      discoverable: true,
    };
    const existingData = existing
      ? {
          displayName: existing.displayName,
          age: existing.age,
          city: existing.city,
          country: existing.country,
          countryCode: existing.countryCode,
          state: existing.state,
          stateCode: existing.stateCode,
          district: existing.district,
          pincode: existing.pincode,
          preferredAgeMin: existing.preferredAgeMin,
          preferredAgeMax: existing.preferredAgeMax,
          preferredCities: existing.preferredCities,
          gender: existing.gender,
          lookingFor: existing.lookingFor,
          intents: existing.intents,
          interests: existing.interests,
          bio: existing.bio,
          trustScore: existing.trustScore,
          jobTitle: existing.jobTitle,
          company: existing.company,
          education: existing.education,
          heightCm: existing.heightCm,
          languages: existing.languages,
          lifestyleTags: existing.lifestyleTags,
          values: existing.values,
          personalityTags: existing.personalityTags,
          openingMove: existing.openingMove,
          openingMoves: existing.openingMoves,
          photos: existing.photos,
          prompts: existing.prompts,
          locationLat: existing.locationLat,
          locationLng: existing.locationLng,
          locationUpdatedAt: existing.locationUpdatedAt,
          maxDistanceKm: existing.maxDistanceKm,
          ageDealbreaker: existing.ageDealbreaker,
          distanceDealbreaker: existing.distanceDealbreaker,
          showPeopleOutsidePreferences: existing.showPeopleOutsidePreferences,
          travelModeEnabled: existing.travelModeEnabled,
          travelModeCity: existing.travelModeCity,
          crossPathEnabled: existing.crossPathEnabled,
          crossPathRadiusKm: existing.crossPathRadiusKm,
          profileCompleteness: existing.profileCompleteness,
          onboardingCompleted: existing.onboardingCompleted,
          onboardingCompletedAt: existing.onboardingCompletedAt,
          discoverable: existing.discoverable,
        }
      : {};

    const locationPatch =
      typeof dto.locationLat === 'number' && typeof dto.locationLng === 'number'
        ? { locationUpdatedAt: new Date() }
        : {};

    const merged = {
      ...defaults,
      ...existingData,
      ...dto,
      ...locationPatch,
      userId: userObjectId,
    };

    const resolvedLocation = this.locationService.resolveLocation({
      countryCode: merged.countryCode,
      country: merged.country,
      stateCode: merged.stateCode,
      state: merged.state,
      district: merged.district,
      city: merged.city,
      pincode: merged.pincode,
    });

    const normalizedOpeningMoves = Array.from(
      new Set(
        (merged.openingMoves || []).map((item) => item.trim()).filter(Boolean),
      ),
    ).slice(0, 3);

    const resolvedPrimaryOpeningMove =
      dto.openingMove?.trim() ||
      normalizedOpeningMoves[0] ||
      merged.openingMove?.trim() ||
      '';

    const normalizedMerged = {
      ...merged,
      country: resolvedLocation.country,
      countryCode: resolvedLocation.countryCode,
      state: resolvedLocation.state,
      stateCode: resolvedLocation.stateCode,
      district: resolvedLocation.supportsDistricts
        ? resolvedLocation.district || defaults.district
        : '',
      city: resolvedLocation.city || defaults.city,
      pincode: resolvedLocation.pincode || merged.pincode?.trim() || '',
      locationLat:
        typeof merged.locationLat === 'number'
          ? merged.locationLat
          : resolvedLocation.locationLat,
      locationLng:
        typeof merged.locationLng === 'number'
          ? merged.locationLng
          : resolvedLocation.locationLng,
      locationUpdatedAt:
        typeof merged.locationLat === 'number' &&
        typeof merged.locationLng === 'number'
          ? new Date()
          : resolvedLocation.locationLat && resolvedLocation.locationLng
            ? new Date()
            : merged.locationUpdatedAt,
      openingMove: resolvedPrimaryOpeningMove,
      openingMoves: normalizedOpeningMoves.length
        ? normalizedOpeningMoves
        : resolvedPrimaryOpeningMove
          ? [resolvedPrimaryOpeningMove]
          : [],
      travelModeCity: merged.travelModeEnabled
        ? merged.travelModeCity?.trim() || ''
        : '',
    };

    const computedCompleteness = this.calculateCompleteness(normalizedMerged);
    const computedOnboardingCompleted =
      this.isOnboardingComplete(normalizedMerged);
    const onboardingJustCompleted =
      computedOnboardingCompleted && !existingData.onboardingCompleted;

    return this.profileModel.findOneAndUpdate(
      { userId: userObjectId },
      {
        ...normalizedMerged,
        profileCompleteness: computedCompleteness,
        onboardingCompleted:
          dto.onboardingCompleted ?? computedOnboardingCompleted,
        onboardingCompletedAt: onboardingJustCompleted
          ? new Date()
          : normalizedMerged.onboardingCompletedAt,
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  }

  async deleteMyProfile(userId: string): Promise<{ deleted: boolean }> {
    const deleted = await this.profileModel.findOneAndDelete({
      userId: new Types.ObjectId(userId),
    });
    return { deleted: Boolean(deleted) };
  }

  async verifyUser(userId: string): Promise<{ verified: boolean }> {
    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { verified: true },
      { returnDocument: 'after' },
    );

    if (user) {
      const existingProfile = await this.profileModel.findOne({
        userId: new Types.ObjectId(userId),
      });

      if (!existingProfile) {
        const fallbackName = user.email?.split('@')[0] || 'zenvy';
        const displayName =
          fallbackName.charAt(0).toUpperCase() + fallbackName.slice(1);

        await this.profileModel.create({
          userId: new Types.ObjectId(userId),
          displayName,
          age: 24,
          city: 'Bengaluru',
          country: 'India',
          countryCode: 'IN',
          state: 'Karnataka',
          stateCode: 'KA',
          district: 'Bangalore Urban',
          pincode: '',
          preferredAgeMin: 21,
          preferredAgeMax: 32,
          preferredCities: [],
          gender: ProfileGender.NON_BINARY,
          lookingFor: [
            ProfileGender.WOMAN,
            ProfileGender.MAN,
            ProfileGender.NON_BINARY,
          ],
          intents: ['serious'],
          interests: ['travel', 'coffee'],
          bio: '',
          languages: ['English'],
          values: [],
          personalityTags: [],
          openingMove: '',
          openingMoves: [],
          maxDistanceKm: 80,
          ageDealbreaker: false,
          distanceDealbreaker: false,
          showPeopleOutsidePreferences: true,
          travelModeEnabled: false,
          travelModeCity: '',
          crossPathEnabled: true,
          crossPathRadiusKm: 2,
          profileCompleteness: 10,
          onboardingCompleted: false,
          discoverable: true,
        });
      }
    }

    return { verified: true };
  }

  private calculateCompleteness(data: {
    displayName?: string;
    age?: number;
    city?: string;
    countryCode?: string;
    stateCode?: string;
    district?: string;
    gender?: ProfileGender;
    lookingFor?: ProfileGender[];
    intents?: string[];
    interests?: string[];
    bio?: string;
    jobTitle?: string;
    education?: string;
    lifestyleTags?: string[];
    values?: string[];
    openingMoves?: string[];
    prompts?: string[];
    photos?: string[];
    maxDistanceKm?: number;
    openingMove?: string;
  }): number {
    const checks = [
      Boolean(data.displayName?.trim()),
      Boolean(data.age && data.age >= 18),
      Boolean(data.city?.trim()),
      Boolean(data.countryCode?.trim()),
      Boolean(data.stateCode?.trim()),
      data.countryCode !== 'IN' || Boolean(data.district?.trim()),
      Boolean(data.gender),
      (data.lookingFor || []).length > 0,
      (data.intents || []).length > 0,
      (data.interests || []).length >= 3,
      Boolean(data.bio?.trim()),
      Boolean(data.jobTitle?.trim()),
      Boolean(data.education?.trim()),
      (data.lifestyleTags || []).length > 0,
      (data.values || []).length > 0,
      (data.prompts || []).length >= 2,
      (data.photos || []).length >= 3,
      Boolean(data.maxDistanceKm && data.maxDistanceKm >= 1),
      Boolean((data.openingMoves || []).length || data.openingMove?.trim()),
    ];
    const complete = checks.filter(Boolean).length;
    return Math.round((complete / checks.length) * 100);
  }

  private isOnboardingComplete(data: {
    displayName?: string;
    age?: number;
    city?: string;
    countryCode?: string;
    stateCode?: string;
    district?: string;
    gender?: ProfileGender;
    lookingFor?: ProfileGender[];
    intents?: string[];
    interests?: string[];
    bio?: string;
    openingMove?: string;
    openingMoves?: string[];
    prompts?: string[];
    photos?: string[];
    profileCompleteness?: number;
  }): boolean {
    const completeness =
      typeof data.profileCompleteness === 'number'
        ? data.profileCompleteness
        : this.calculateCompleteness(data);
    return (
      Boolean(data.displayName?.trim()) &&
      Boolean(data.city?.trim()) &&
      Boolean(data.countryCode?.trim()) &&
      Boolean(data.stateCode?.trim()) &&
      (data.countryCode !== 'IN' || Boolean(data.district?.trim())) &&
      Boolean(data.gender) &&
      Boolean(data.age && data.age >= 18) &&
      (data.lookingFor || []).length > 0 &&
      (data.intents || []).length > 0 &&
      (data.interests || []).length >= 3 &&
      Boolean(data.bio?.trim()) &&
      Boolean((data.openingMoves || []).length || data.openingMove?.trim()) &&
      (data.prompts || []).length >= 2 &&
      (data.photos || []).length >= 3 &&
      completeness >= 70
    );
  }
}
