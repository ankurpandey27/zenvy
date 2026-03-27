import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

import { ProfileGender } from '../schemas/profile.schema';

export class UpdateProfileDto {
  @ApiProperty({ example: 'Riya' })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiProperty({ example: 27 })
  @IsOptional()
  @IsInt()
  @Min(18)
  @Max(100)
  age?: number;

  @ApiProperty({ example: 'Bengaluru' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiProperty({ required: false, example: 'India' })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiProperty({ required: false, example: 'IN' })
  @IsOptional()
  @IsString()
  countryCode?: string;

  @ApiProperty({ required: false, example: 'Karnataka' })
  @IsOptional()
  @IsString()
  state?: string;

  @ApiProperty({ required: false, example: 'KA' })
  @IsOptional()
  @IsString()
  stateCode?: string;

  @ApiProperty({ required: false, example: 'Bangalore Urban' })
  @IsOptional()
  @IsString()
  district?: string;

  @ApiProperty({ required: false, example: '560001' })
  @IsOptional()
  @IsString()
  pincode?: string;

  @ApiProperty({ required: false, example: 24 })
  @IsOptional()
  @IsInt()
  @Min(18)
  @Max(100)
  preferredAgeMin?: number;

  @ApiProperty({ required: false, example: 32 })
  @IsOptional()
  @IsInt()
  @Min(18)
  @Max(100)
  preferredAgeMax?: number;

  @ApiProperty({
    required: false,
    type: [String],
    example: ['Bengaluru', 'Mumbai'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferredCities?: string[];

  @ApiProperty({
    enum: ProfileGender,
    required: false,
    example: ProfileGender.WOMAN,
  })
  @IsOptional()
  @IsEnum(ProfileGender)
  gender?: ProfileGender;

  @ApiProperty({
    required: false,
    type: [String],
    enum: ProfileGender,
    example: [ProfileGender.MAN],
  })
  @IsOptional()
  @IsArray()
  @IsEnum(ProfileGender, { each: true })
  lookingFor?: ProfileGender[];

  @ApiProperty({ type: [String], example: ['serious', 'long-term'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  intents?: string[];

  @ApiProperty({ type: [String], example: ['travel', 'books'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  interests?: string[];

  @ApiProperty({ example: 'Product designer who loves hiking.' })
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiProperty({ required: false, example: 'Product Designer' })
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @ApiProperty({ required: false, example: 'CRED' })
  @IsOptional()
  @IsString()
  company?: string;

  @ApiProperty({ required: false, example: 'B.Tech, IIT Bombay' })
  @IsOptional()
  @IsString()
  education?: string;

  @ApiProperty({ required: false, example: 170 })
  @IsOptional()
  @IsInt()
  @Min(120)
  @Max(230)
  heightCm?: number;

  @ApiProperty({
    required: false,
    type: [String],
    example: ['Hindi', 'English'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];

  @ApiProperty({
    required: false,
    type: [String],
    example: ['non-smoker', 'social-drinker', 'gym-regular'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  lifestyleTags?: string[];

  @ApiProperty({
    required: false,
    type: [String],
    example: ['communication', 'kindness', 'family-oriented'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  values?: string[];

  @ApiProperty({
    required: false,
    type: [String],
    example: ['introvert', 'planner', 'creative'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  personalityTags?: string[];

  @ApiProperty({
    required: false,
    example: 'What is your perfect Sunday like?',
  })
  @IsOptional()
  @IsString()
  openingMove?: string;

  @ApiProperty({
    required: false,
    type: [String],
    example: [
      'What is one tiny ritual that makes your week better?',
      'Coffee walk or museum date first?',
    ],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  openingMoves?: string[];

  @ApiProperty({
    required: false,
    type: [String],
    example: [
      'https://images.zenvy.app/p/riya-1.jpg',
      'https://images.zenvy.app/p/riya-2.jpg',
    ],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photos?: string[];

  @ApiProperty({
    required: false,
    type: [String],
    example: [
      'Typical Sunday: Coffee + bookstores',
      'Green flags I look for: clear communication',
    ],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  prompts?: string[];

  @ApiProperty({ required: false, example: 12.9716 })
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  locationLat?: number;

  @ApiProperty({ required: false, example: 77.5946 })
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  locationLng?: number;

  @ApiProperty({ required: false, example: 80 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  maxDistanceKm?: number;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  ageDealbreaker?: boolean;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  distanceDealbreaker?: boolean;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  showPeopleOutsidePreferences?: boolean;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  travelModeEnabled?: boolean;

  @ApiProperty({ required: false, example: 'Goa' })
  @IsOptional()
  @IsString()
  travelModeCity?: string;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  crossPathEnabled?: boolean;

  @ApiProperty({ required: false, example: 2 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(15)
  crossPathRadiusKm?: number;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  onboardingCompleted?: boolean;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  discoverable?: boolean;
}
