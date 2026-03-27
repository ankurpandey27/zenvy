import axios from 'axios';
import Constants from 'expo-constants';

import {
  AdminReportRecord,
  AdminDashboard,
  AdminUserRecord,
  AuthSession,
  BillingSubscription,
  BlockedUserItem,
  ChatMessage,
  CreditWallet,
  DiscoverCard,
  LocationCity,
  LocationCountry,
  LocationDistrict,
  LocationState,
  MatchUnlockPaymentLink,
  MediaUploadResult,
  MatchItem,
  PincodeLookupResult,
  ResolvedLocation,
  SafetyReport,
  UserProfile,
} from '../types';

const resolveHostFromExpo = (): string | null => {
  const fromGo = Constants.expoGoConfig?.debuggerHost;
  if (fromGo) return fromGo.split(':')[0] || null;

  const fromManifest = (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
    .manifest2?.extra?.expoGo?.debuggerHost;
  if (fromManifest) return fromManifest.split(':')[0] || null;

  return null;
};

const getApiBaseUrl = (): string => {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) return fromEnv;

  const expoHost = resolveHostFromExpo();
  if (expoHost) return `http://${expoHost}:4100/api/v1`;

  return 'http://127.0.0.1:4100/api/v1';
};

const API_BASE_URL = getApiBaseUrl();
const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export const resolveMediaUrl = (input: string | undefined | null): string => {
  if (!input) return '';

  const trimmed = input.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return `${API_ORIGIN}${trimmed}`;

  try {
    const parsed = new URL(trimmed);
    const isLoopback =
      parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
    const isMediaPath = parsed.pathname.includes('/api/v1/media/public/');
    if (isLoopback && isMediaPath) {
      const apiBase = new URL(API_BASE_URL);
      parsed.protocol = apiBase.protocol;
      parsed.host = apiBase.host;
      return parsed.toString();
    }
  } catch {
    return trimmed;
  }

  return trimmed;
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

export const setAuthToken = (token: string | null) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

export const AuthApi = {
  register: (payload: { email: string; phone: string; password: string }) =>
    api.post<AuthSession>('/auth/register', payload).then((r) => r.data),
  login: (payload: { email: string; password: string }) =>
    api.post<AuthSession>('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const ProfileApi = {
  me: () => api.get<UserProfile | null>('/profile/me').then((r) => r.data),
  update: (payload: {
    displayName?: string;
    age?: number;
    city?: string;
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
    intents?: string[];
    interests?: string[];
    bio?: string;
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
    prompts?: string[];
    photos?: string[];
    locationLat?: number;
    locationLng?: number;
    maxDistanceKm?: number;
    ageDealbreaker?: boolean;
    distanceDealbreaker?: boolean;
    showPeopleOutsidePreferences?: boolean;
    travelModeEnabled?: boolean;
    travelModeCity?: string;
    crossPathEnabled?: boolean;
    crossPathRadiusKm?: number;
    onboardingCompleted?: boolean;
    discoverable?: boolean;
  }) => api.patch('/profile/me', payload).then((r) => r.data),
  remove: () => api.delete('/profile/me').then((r) => r.data),
  verifyDemo: () => api.post('/profile/verify-demo').then((r) => r.data),
};

export const LocationApi = {
  countries: () => api.get<LocationCountry[]>('/location/countries').then((r) => r.data),
  states: (countryCode: string) =>
    api
      .get<LocationState[]>(`/location/states?countryCode=${encodeURIComponent(countryCode)}`)
      .then((r) => r.data),
  districts: (countryCode: string, stateCode: string) =>
    api
      .get<LocationDistrict[]>(
        `/location/districts?countryCode=${encodeURIComponent(countryCode)}&stateCode=${encodeURIComponent(stateCode)}`,
      )
      .then((r) => r.data),
  cities: (payload: {
    countryCode: string;
    stateCode: string;
    district?: string;
    query?: string;
    limit?: number;
  }) => {
    const params = new URLSearchParams();
    params.set('countryCode', payload.countryCode);
    params.set('stateCode', payload.stateCode);
    if (payload.district?.trim()) params.set('district', payload.district.trim());
    if (payload.query?.trim()) params.set('query', payload.query.trim());
    if (typeof payload.limit === 'number') params.set('limit', String(payload.limit));
    return api.get<LocationCity[]>(`/location/cities?${params.toString()}`).then((r) => r.data);
  },
  lookupPincode: (pincode: string) =>
    api
      .get<PincodeLookupResult>(`/location/pincode/lookup?pincode=${encodeURIComponent(pincode)}`)
      .then((r) => r.data),
  resolve: (payload: {
    countryCode?: string;
    country?: string;
    stateCode?: string;
    state?: string;
    district?: string;
    city?: string;
    pincode?: string;
  }) => {
    const params = new URLSearchParams();
    Object.entries(payload).forEach(([key, value]) => {
      if (typeof value === 'string' && value.trim()) {
        params.set(key, value.trim());
      }
    });
    return api.get<ResolvedLocation>(`/location/resolve?${params.toString()}`).then((r) => r.data);
  },
};

export const DiscoverApi = {
  cards: (limit = 20) => api.get<{ cards: DiscoverCard[]; cached: boolean }>(`/discover/cards?limit=${limit}`).then((r) => r.data),
  curated: (limit = 6) =>
    api.get<DiscoverCard[]>(`/discover/curated?limit=${limit}`).then((r) => r.data),
  likedYou: () => api.get<DiscoverCard[]>('/discover/liked-you').then((r) => r.data),
  crossPaths: (limit = 20) =>
    api.get<DiscoverCard[]>(`/discover/cross-paths?limit=${limit}`).then((r) => r.data),
  swipe: (payload: { profileId: string; action: 'left' | 'right' | 'super'; idempotencyKey: string }) =>
    api.post<{ matched: boolean; matchId?: string }>('/discover/swipe', payload).then((r) => r.data),
  respondLikedYou: (payload: { profileId: string; action: 'accept' | 'remove' }) =>
    api.post('/discover/liked-you/respond', payload).then((r) => r.data),
  blockProfile: (profileId: string, reason?: string) =>
    api.post(`/discover/profile/${profileId}/block`, { reason }).then((r) => r.data),
};

export const MatchApi = {
  list: () => api.get<MatchItem[]>('/matches').then((r) => r.data),
  unlock: (matchId: string, method: 'upi' | 'credit') =>
    api.post<MatchItem>(`/matches/${matchId}/unlock`, { method }).then((r) => r.data),
  unmatch: (matchId: string) => api.patch<MatchItem>(`/matches/${matchId}/unmatch`).then((r) => r.data),
  block: (matchId: string, reason?: string) =>
    api.post<{ ok: boolean }>(`/matches/${matchId}/block`, { reason }).then((r) => r.data),
};

export const ChatApi = {
  listMessages: (matchId: string) => api.get<ChatMessage[]>(`/chat/${matchId}/messages`).then((r) => r.data),
  sendMessage: (payload: {
    matchId: string;
    text?: string;
    attachmentAssetId?: string;
    retentionMode?: 'never' | 'after_read' | '1d' | '7d';
    gifUrl?: string;
  }) =>
    api.post<ChatMessage>('/chat/send', payload).then((r) => r.data),
};

export const BillingApi = {
  wallet: () => api.get<CreditWallet>('/billing/wallet').then((r) => r.data),
  subscription: () =>
    api.get<BillingSubscription | null>('/billing/subscription').then((r) => r.data),
  purchase: (plan: 'intent-pass' | 'rewind-mini' | 'rewind-max' | 'ai-starter') =>
    api.post<CreditWallet>('/billing/purchase', { plan }).then((r) => r.data),
};

export const RewindApi = {
  state: () => api.get('/rewind/state').then((r) => r.data),
  instantUndo: () => api.post('/rewind/instant-undo').then((r) => r.data),
  deep: () => api.post('/rewind/deep').then((r) => r.data),
};

export const MediaApi = {
  upload: (payload: {
    file: { uri: string; name: string; type: string };
    kind: 'profile_photo' | 'chat_image' | 'chat_video' | 'chat_audio';
    matchId?: string;
  }) => {
    const form = new FormData();
    form.append('kind', payload.kind);
    if (payload.matchId) form.append('matchId', payload.matchId);
    form.append('file', payload.file as unknown as Blob);

    return api
      .post<MediaUploadResult>('/media/upload', form, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })
      .then((r) => r.data);
  },
};

export const PaymentsApi = {
  createMatchUnlockLink: (payload: { matchId: string; idempotencyKey?: string }) =>
    api.post<MatchUnlockPaymentLink>('/payments/match-unlock/link', payload).then((r) => r.data),
  status: (paymentId: string) => api.get<MatchUnlockPaymentLink>(`/payments/${paymentId}`).then((r) => r.data),
};

export const SafetyApi = {
  blocked: () => api.get<BlockedUserItem[]>('/safety/blocked').then((r) => r.data),
  reports: () => api.get<SafetyReport[]>('/safety/reports/me').then((r) => r.data),
  report: (payload: {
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
  }) => api.post('/safety/report', payload).then((r) => r.data),
  blockUser: (userId: string, reason?: string) =>
    api.post(`/safety/block/user/${userId}`, { reason }).then((r) => r.data),
  unblockUser: (userId: string) =>
    api.delete(`/safety/block/user/${userId}`).then((r) => r.data),
};

export const AdminApi = {
  dashboard: (params?: {
    countryCode?: string;
    stateCode?: string;
    district?: string;
    city?: string;
    pincode?: string;
    query?: string;
  }) => {
    const search = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (typeof value === 'string' && value.trim()) search.set(key, value.trim());
    });
    const suffix = search.toString() ? `?${search.toString()}` : '';
    return api.get<AdminDashboard>(`/admin/dashboard${suffix}`).then((r) => r.data);
  },
  users: (params?: {
    countryCode?: string;
    stateCode?: string;
    district?: string;
    city?: string;
    pincode?: string;
    query?: string;
    limit?: number;
  }) => {
    const search = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (typeof value === 'string' && value.trim()) search.set(key, value.trim());
      if (typeof value === 'number') search.set(key, String(value));
    });
    const suffix = search.toString() ? `?${search.toString()}` : '';
    return api.get<AdminUserRecord[]>(`/admin/users${suffix}`).then((r) => r.data);
  },
  reports: (limit = 20) =>
    api.get<AdminReportRecord[]>(`/admin/reports?limit=${limit}`).then((r) => r.data),
  reviewReport: (
    reportId: string,
    payload: {
      status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
      resolutionAction?: string;
      adminNote?: string;
    },
  ) => api.post(`/admin/reports/${reportId}/review`, payload).then((r) => r.data),
  seedDemo: () => api.post('/admin/seed-demo').then((r) => r.data),
  seedBulk: (count: number) => api.post('/admin/seed-bulk', { count }).then((r) => r.data),
};

export const appConfig = {
  apiBaseUrl: API_BASE_URL,
};

