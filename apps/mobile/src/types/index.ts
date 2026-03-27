export type UserRole = 'user' | 'super_admin' | 'moderator' | 'ops_analyst';

export interface AuthUser {
  id: string;
  email: string;
  phone: string;
  role: UserRole;
  verified: boolean;
  active: boolean;
}

export interface AuthSession {
  accessToken: string;
  user: AuthUser;
}

export interface DiscoverCard {
  profileId: string;
  userId: string;
  gender: 'woman' | 'man' | 'non_binary';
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

export interface MatchCounterparty {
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

export interface MatchItem {
  _id: string;
  status: 'pending' | 'active' | 'expired' | 'unmatched';
  chatUnlocked: boolean;
  pendingExpiresAt: string;
  freeWindowUntil: string;
  freeMessagesUsedA: number;
  freeMessagesUsedB: number;
  unlockedUntil?: string;
  canChatNow: boolean;
  freeMessagesRemaining: number;
  counterparty: MatchCounterparty;
}

export interface ChatMessage {
  _id: string;
  matchId: string;
  senderUserId: string;
  messageType: 'text' | 'image' | 'video' | 'audio';
  retentionMode?: 'never' | 'after_read' | '1d' | '7d';
  expiresAt?: string;
  readByRecipientAt?: string;
  deletedAt?: string;
  text: string;
  attachment?: {
    assetId?: string;
    kind: 'chat_image' | 'chat_video' | 'chat_audio' | 'profile_photo';
    url: string;
    mimeType: string;
    fileName: string;
    sizeBytes: number;
  };
  createdAt: string;
}

export interface BlockedUserItem {
  blockedUserId: string;
  source: string;
  reason?: string;
  createdAt?: string;
  user?: {
    _id?: string;
    email?: string;
    phone?: string;
    verified?: boolean;
    active?: boolean;
  } | null;
}

export interface UserProfile {
  _id: string;
  userId: string;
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
  gender?: 'woman' | 'man' | 'non_binary';
  lookingFor?: ('woman' | 'man' | 'non_binary')[];
  intents: string[];
  interests: string[];
  bio: string;
  trustScore: number;
  photos: string[];
  prompts: string[];
  jobTitle?: string;
  company?: string;
  education?: string;
  heightCm?: number;
  languages?: string[];
  lifestyleTags?: string[];
  values?: string[];
  personalityTags?: string[];
  openingMove?: string;
  openingMoves?: string[];
  locationLat?: number;
  locationLng?: number;
  locationUpdatedAt?: string;
  maxDistanceKm?: number;
  ageDealbreaker?: boolean;
  distanceDealbreaker?: boolean;
  showPeopleOutsidePreferences?: boolean;
  travelModeEnabled?: boolean;
  travelModeCity?: string;
  crossPathEnabled?: boolean;
  crossPathRadiusKm?: number;
  profileCompleteness?: number;
  onboardingCompleted?: boolean;
  onboardingCompletedAt?: string;
  discoverable: boolean;
}

export interface LocationCountry {
  code: string;
  name: string;
}

export interface LocationState {
  code: string;
  name: string;
  countryCode: string;
}

export interface LocationDistrict {
  code: string;
  name: string;
  stateCode: string;
  countryCode: string;
}

export interface LocationCity {
  code: string;
  name: string;
  stateCode: string;
  countryCode: string;
}

export interface PincodeLookupResult {
  isValid: boolean;
  pincode: string;
  country: string;
  countryCode: string;
  state: string;
  stateCode: string;
  district: string;
  city: string;
  locationLat?: number;
  locationLng?: number;
}

export interface ResolvedLocation {
  country: string;
  countryCode: string;
  state: string;
  stateCode: string;
  district: string;
  city: string;
  pincode: string;
  supportsDistricts: boolean;
  locationLat?: number;
  locationLng?: number;
}

export interface MediaUploadResult {
  assetId: string;
  kind: 'profile_photo' | 'chat_image' | 'chat_video' | 'chat_audio';
  mimeType: string;
  sizeBytes: number;
  syncStatus: 'uploaded' | 'pending_sync' | 'failed';
  publicUrl: string;
}

export interface MatchUnlockPaymentLink {
  paymentId: string;
  purpose: 'match_unlock' | 'credit_purchase';
  status: 'created' | 'paid' | 'failed' | 'expired';
  amountPaise: number;
  currency: string;
  paymentUrl?: string;
  matchId?: string;
  expiresAt?: string;
  paidAt?: string;
}

export interface CreditWallet {
  _id: string;
  userId: string;
  unlockCredits: number;
  rewindCredits: number;
  rolloverCredits: number;
}

export interface BillingSubscription {
  _id: string;
  userId: string;
  planId: 'match-pack-149' | 'match-plus-299';
  status: 'active' | 'canceled' | 'expired';
  priceInr: number;
  renewsAt: string;
  includedUnlockCredits: number;
  includedRewindCredits: number;
  aiPromptAssistEnabled: boolean;
}

export interface AdminDashboard {
  users: number;
  verifiedUsers: number;
  activeMatches: number;
  pendingMatches: number;
  activeSubscriptions?: number;
  openReports?: number;
  credits: {
    totalUnlockCredits: number;
    totalRewindCredits: number;
  };
  geoInsights?: {
    countries: { label: string; count: number }[];
    states: { label: string; count: number }[];
    districts: { label: string; count: number }[];
    cities: { label: string; count: number }[];
  };
  appliedFilters?: {
    countryCode?: string;
    stateCode?: string;
    district?: string;
    city?: string;
    pincode?: string;
    query?: string;
  };
}

export interface AdminUserRecord {
  _id: string;
  email?: string;
  phone?: string;
  role?: string;
  verified?: boolean;
  active?: boolean;
  createdAt?: string;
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
    renewsAt?: string;
  } | null;
}

export interface SafetyReport {
  _id: string;
  targetUserId: string;
  matchId?: string;
  source: 'discover' | 'match' | 'chat' | 'profile';
  reasonCategory:
    | 'fake_profile'
    | 'harassment'
    | 'abusive_language'
    | 'inappropriate_content'
    | 'offline_safety'
    | 'other';
  detail?: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  adminNote?: string;
  resolutionAction?: string;
  createdAt?: string;
  reviewedAt?: string;
  targetUser?: {
    _id?: string;
    email?: string;
    phone?: string;
    verified?: boolean;
    active?: boolean;
  } | null;
}

export interface AdminReportRecord {
  _id: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  source: 'discover' | 'match' | 'chat' | 'profile';
  reasonCategory: string;
  detail?: string;
  resolutionAction?: string;
  createdAt?: string;
  reviewedAt?: string;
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

