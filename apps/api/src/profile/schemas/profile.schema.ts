import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ProfileDocument = HydratedDocument<Profile>;

export enum ProfileGender {
  WOMAN = 'woman',
  MAN = 'man',
  NON_BINARY = 'non_binary',
}

@Schema({ timestamps: true })
export class Profile {
  @Prop({ type: Types.ObjectId, ref: 'User', unique: true, required: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  displayName!: string;

  @Prop({ required: true, min: 18, max: 100 })
  age!: number;

  @Prop({ required: true, trim: true })
  city!: string;

  @Prop({ default: 'India', trim: true })
  country!: string;

  @Prop({ default: 'IN', trim: true })
  countryCode!: string;

  @Prop({ default: 'Karnataka', trim: true })
  state!: string;

  @Prop({ default: 'KA', trim: true })
  stateCode!: string;

  @Prop({ default: 'Bangalore Urban', trim: true })
  district!: string;

  @Prop({ default: '', trim: true })
  pincode!: string;

  @Prop({ min: 18, max: 100, default: 18 })
  preferredAgeMin!: number;

  @Prop({ min: 18, max: 100, default: 100 })
  preferredAgeMax!: number;

  @Prop({ type: [String], default: [] })
  preferredCities!: string[];

  @Prop({ enum: ProfileGender, default: ProfileGender.NON_BINARY })
  gender!: ProfileGender;

  @Prop({
    type: [String],
    enum: ProfileGender,
    default: [ProfileGender.WOMAN, ProfileGender.MAN, ProfileGender.NON_BINARY],
  })
  lookingFor!: ProfileGender[];

  @Prop({ type: [String], default: [] })
  intents!: string[];

  @Prop({ type: [String], default: [] })
  interests!: string[];

  @Prop({ default: '' })
  bio!: string;

  @Prop({ default: 70 })
  trustScore!: number;

  @Prop({ default: '' })
  jobTitle!: string;

  @Prop({ default: '' })
  company!: string;

  @Prop({ default: '' })
  education!: string;

  @Prop({ default: 0 })
  heightCm!: number;

  @Prop({ type: [String], default: [] })
  languages!: string[];

  @Prop({ type: [String], default: [] })
  lifestyleTags!: string[];

  @Prop({ type: [String], default: [] })
  values!: string[];

  @Prop({ type: [String], default: [] })
  personalityTags!: string[];

  @Prop({ default: '' })
  openingMove!: string;

  @Prop({ type: [String], default: [] })
  openingMoves!: string[];

  @Prop({ type: [String], default: [] })
  photos!: string[];

  @Prop({ type: [String], default: [] })
  prompts!: string[];

  @Prop({ min: -90, max: 90 })
  locationLat?: number;

  @Prop({ min: -180, max: 180 })
  locationLng?: number;

  @Prop()
  locationUpdatedAt?: Date;

  @Prop({ min: 1, max: 500, default: 80 })
  maxDistanceKm!: number;

  @Prop({ default: false })
  ageDealbreaker!: boolean;

  @Prop({ default: false })
  distanceDealbreaker!: boolean;

  @Prop({ default: true })
  showPeopleOutsidePreferences!: boolean;

  @Prop({ default: false })
  travelModeEnabled!: boolean;

  @Prop({ default: '' })
  travelModeCity!: string;

  @Prop({ default: true })
  crossPathEnabled!: boolean;

  @Prop({ min: 1, max: 15, default: 2 })
  crossPathRadiusKm!: number;

  @Prop({ min: 0, max: 100, default: 0 })
  profileCompleteness!: number;

  @Prop({ default: false })
  onboardingCompleted!: boolean;

  @Prop()
  onboardingCompletedAt?: Date;

  @Prop({ default: true })
  discoverable!: boolean;

  @Prop()
  createdAt?: Date;

  @Prop()
  updatedAt?: Date;
}

export const ProfileSchema = SchemaFactory.createForClass(Profile);
ProfileSchema.index({ city: 1, discoverable: 1 });
ProfileSchema.index({
  countryCode: 1,
  stateCode: 1,
  district: 1,
  pincode: 1,
  discoverable: 1,
});
ProfileSchema.index({
  discoverable: 1,
  gender: 1,
  trustScore: -1,
  updatedAt: -1,
});
ProfileSchema.index({ discoverable: 1, locationLat: 1, locationLng: 1 });
