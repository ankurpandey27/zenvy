# Zenvy — Project Context

> **Rule**: Before making any change to this project, read this file for context. After completing a change, update this file to reflect what was modified.

---

## Project Overview

**Zenvy** is a dating/social-connection mobile app with a NestJS API backend and a React Native (Expo) mobile frontend. The app is designed around a "no-spinner flow" philosophy — profiles are preloaded, swipes are smooth, and the match/unlock model is pay-per-match rather than subscription-gated swiping.

- **App name**: Zenvy
- **Monorepo root**: `/` (workspace root)
- **API**: `apps/api/` — NestJS + MongoDB + Redis + BullMQ
- **Mobile**: `apps/mobile/` — React Native (Expo SDK 54) + React Navigation + TanStack Query

---

## Tech Stack

### Backend (`apps/api/`)
| Layer | Technology |
|---|---|
| Framework | NestJS 11 |
| Database | MongoDB via Mongoose 9 |
| Cache / Queue | Redis (ioredis), BullMQ |
| Auth | JWT + Passport |
| File Storage | AWS S3 (`@aws-sdk/client-s3`) |
| Validation | class-validator, class-transformer, Joi |
| API Docs | Swagger (`@nestjs/swagger`) |
| Scheduling | `@nestjs/schedule` |
| Location | `country-state-city`, `india-state-district`, `postalcodes-india` |

### Frontend (`apps/mobile/`)
| Layer | Technology |
|---|---|
| Framework | React Native 0.81.5 + Expo SDK 54 |
| Navigation | React Navigation 7 (Bottom Tabs + Native Stack) |
| State / Data | TanStack Query v5 |
| HTTP | Axios |
| Auth Storage | expo-secure-store |
| Location | expo-location |
| Media | expo-image-picker, expo-document-picker |
| Animations | React Native Animated API, expo-linear-gradient, react-native-reanimated |
| Icons | @expo/vector-icons (Ionicons) |

---

## Repository Structure

```
/
├── apps/
│   ├── api/                    # NestJS backend
│   │   └── src/
│   │       ├── admin/          # Admin dashboard, user management, reports
│   │       ├── auth/           # JWT auth, register/login
│   │       ├── billing/        # Credits, subscriptions, wallet
│   │       ├── chat/           # Messages, retention modes
│   │       ├── common/         # Guards, decorators
│   │       ├── config/         # Env validation
│   │       ├── discover/       # Swipe cards, curated picks, cross-paths, liked-you
│   │       ├── infra/          # Redis service, queue service
│   │       ├── location/       # Country/state/district/city/pincode resolution
│   │       ├── match/          # Match slots, unlock, unmatch, block
│   │       ├── media/          # S3 upload, media assets
│   │       ├── payments/       # Payment links (Razorpay-style), webhooks
│   │       ├── profile/        # User profile CRUD, verification
│   │       ├── rewind/         # Instant undo, deep rewind
│   │       └── safety/         # Block, report, moderation
│   └── mobile/                 # Expo React Native app
│       └── src/
│           ├── api/            # Axios client + all API modules
│           ├── components/     # AppStartIntro, OptionPickerModal, ZenvyLogo
│           ├── data/           # flowCatalog.ts (static data)
│           ├── screens/
│           │   ├── flows/      # (sub-flows, currently empty)
│           │   ├── more/       # MoreNavigator (Profile, Safety, Wallet, Growth, Admin)
│           │   ├── AdminScreen.tsx
│           │   ├── AuthGate.tsx
│           │   ├── ChatScreen.tsx
│           │   ├── DiscoverScreen.tsx
│           │   ├── GrowthScreen.tsx
│           │   ├── LoadingScreen.tsx
│           │   ├── MatchesScreen.tsx
│           │   ├── OnboardingScreen.tsx
│           │   ├── ProfileScreen.tsx
│           │   ├── SafetyScreen.tsx
│           │   └── WalletScreen.tsx
│           ├── theme/          # colors.ts (light/dark palettes, navigation theme)
│           ├── types/          # index.ts (all TypeScript interfaces)
│           └── ui/
│               ├── primitives.tsx  # AppShell, TopBar, Card, Badge, Chip, ActionButton, HeroCard
│               └── tokens.ts       # getPalette, decodeError, formatCountdown, buildSlots, inputStyle
├── deploy/production/          # Production deployment configs
├── docker-compose.yml
├── Dockerfile.api
└── package.json                # Root workspace
```

---

## Navigation Structure

```
App.tsx
├── LoadingScreen          (booting / checking onboarding)
├── AuthGate               (login / register)
├── OnboardingScreen       (6-step wizard, shown once until completed)
└── Tab.Navigator (Bottom Tabs)
    ├── Discover           → DiscoverScreen
    ├── Matches            → MatchesScreen
    ├── Chat               → ChatScreen
    └── More               → MoreNavigator
                               ├── Profile    → ProfileScreen
                               ├── Safety     → SafetyScreen
                               ├── Wallet     → WalletScreen
                               ├── Insights   → GrowthScreen
                               └── Admin      → AdminScreen (role-gated)
```

---

## Design System

### Color Palette (dual light/dark)
| Token | Light | Dark |
|---|---|---|
| background | `#F5F8F0` | `#08130E` |
| surface | `#FFFFFF` | `#112019` |
| surfaceSoft | `#EEF5EA` | `#172A21` |
| text | `#15211B` | `#EBF4EE` |
| muted | `#62756B` | `#93A69B` |
| accent | `#7F9840` | `#879C44` |
| accent2 | `#2A7A5D` | `#2F8A69` |
| accent3 | `#5FA68A` | `#63B297` |
| line | `#D4DED3` | `#29473C` |
| warning | `#CFA64A` | `#D3AF59` |
| danger | `#C75E56` | `#C96E66` |

### UI Primitives (`ui/primitives.tsx`)
- `AppShell` — SafeAreaView + ScrollView + fade-in animation + floating orb atmosphere
- `TopBar` — Logo + title + badge
- `Card` — Rounded bordered container (normal / soft variant)
- `Badge` — Pill with tone: default / good / warn / hot
- `Chip` — Small tag pill
- `ActionButton` — Gradient primary, secondary, ghost, danger variants
- `HeroCard` — Gradient hero banner

---

## Core Features

### Discover
- Swipe deck (left/right/up gestures + button controls)
- Photo carousel with tap zones and progress bar
- Curated picks section (high-fit shortlist)
- Cross Paths (Happn-like proximity feature)
- Liked You list (paid subscription required)
- Rewind: instant undo (6s window) + deep rewind (credit-based)
- First-time tour overlay (3 steps)
- Location auto-sync on first load

### Matches
- 3 match slots system (pending/active/expired)
- Per-match unlock: INR 20 payment OR 1 credit
- 24-hour expiry on pending unlocks
- Expiry progress bar per match
- Horizontal avatar rail for quick navigation
- Match health stats (pending, chat-ready, open slots)

### Chat
- Thread rail (horizontal match selector)
- Text, image, video, audio attachments
- GIF library (4 preset GIFs)
- Quick emoji bar
- Message retention modes: never / after_read / 1d / 7d
- AI-generated quick replies (client-side, context-aware)
- Suggested opening move from counterparty profile
- Polling: matches every 5s, messages every 3.5s

### Profile
- Full profile editor (all fields editable post-onboarding)
- Photo management (up to 6 photos, upload/remove)
- Structured location: country → state → district → city + pincode lookup
- Preference settings (age range, distance, dealbreakers, travel mode)
- Personality/lifestyle/values tags
- Opening moves (up to 3)
- Prompts (up to 3)
- Cross Paths toggle + radius
- Discoverable toggle
- Theme mode selector (system/light/dark)

### Onboarding (6 steps)
1. Basics — name, age, location, gender
2. Match Preferences — looking for, age range, distance, dealbreakers, travel mode
3. Your Vibe — intents, interests, conversation style, date pace
4. Lifestyle (optional) — lifestyle tags, values, personality
5. Prompts (optional) — bio, prompts, opening moves
6. Photos — upload at least 3 to complete

### Safety
- Progressive verification (demo endpoint available)
- Block/unblock users
- Report users (6 reason categories)
- View submitted reports with status

### Wallet / Billing
- Credit wallet: unlock credits + rewind credits
- Plans: Intent Pass INR 149 (8 unlock + 2 rewind), Rewind mini INR 49, Rewind max INR 99
- Subscription status display

### Insights (Growth)
- Active chats count
- Pending locked matches with countdown
- Credit balance
- Static recommendations chips

### Admin
- Dashboard with geo-filtered stats
- User management (search, filter by location)
- Report moderation (review, resolve, dismiss)
- Seed demo / bulk seed

---

## API Modules Summary

| Module | Key Endpoints |
|---|---|
| auth | POST /auth/register, POST /auth/login, GET /auth/me |
| profile | GET/PATCH/DELETE /profile/me, POST /profile/verify-demo |
| discover | GET /discover/cards, GET /discover/curated, GET /discover/liked-you, GET /discover/cross-paths, POST /discover/swipe, POST /discover/liked-you/respond, POST /discover/profile/:id/block |
| match | GET /matches, POST /matches/:id/unlock, PATCH /matches/:id/unmatch, POST /matches/:id/block |
| chat | GET /chat/:matchId/messages, POST /chat/send |
| billing | GET /billing/wallet, GET /billing/subscription, POST /billing/purchase |
| payments | POST /payments/match-unlock/link, GET /payments/:id |
| rewind | GET /rewind/state, POST /rewind/instant-undo, POST /rewind/deep |
| media | POST /media/upload |
| location | GET /location/countries, /states, /districts, /cities, /pincode/lookup, /resolve |
| safety | GET /safety/blocked, GET /safety/reports/me, POST /safety/report, POST /safety/block/user/:id, DELETE /safety/block/user/:id |
| admin | GET /admin/dashboard, GET /admin/users, GET /admin/reports, POST /admin/reports/:id/review, POST /admin/seed-demo, POST /admin/seed-bulk |

---

## Key Business Rules

1. **Match slots**: Max 3 active slots (pending + active combined). Pending matches auto-expire in 24h if neither party unlocks.
2. **Unlock model**: Either party can unlock a match for INR 20 (payment link) or 1 unlock credit.
3. **Free starter messages**: Limited free messages before full unlock is required.
4. **Verification gate**: Discover is blocked until user completes verification.
5. **Liked You**: Only visible to users with an active paid subscription.
6. **Curated picks**: Only shown to verified users.
7. **Cross Paths**: Requires location permission + `crossPathEnabled` profile flag.
8. **Rewind**: Instant undo available for 6 seconds after a left swipe. Deep rewind costs a rewind credit.
9. **Photos**: Minimum 3 photos required to complete onboarding.
10. **Onboarding**: Must be completed before accessing the main tab navigator.

---

## Environment / Config

- API runs on port `4100` by default
- Mobile reads `EXPO_PUBLIC_API_URL` env var; falls back to Expo debugger host detection
- API env vars validated via Joi in `apps/api/src/config/env.validation.ts`
- Docker Compose available for local infra (MongoDB, Redis)

---

## Change Log

| Date | Change | Files Affected |
|---|---|---|
| Initial scan | Created context.md from full project scan | context.md (new) |
| May 2026 | Full UI/UX overhaul — fixed all 25 identified issues | See below |
| May 2026 | High-impact UI/UX improvements round 2 | See below |

### UI/UX Overhaul — Files Changed

| File | Changes |
|---|---|
| `ui/tokens.ts` | Added `haptic` helper, `formatCountdown` (friendly), `formatCountdownPrecise`, `formatGenderLabel` |
| `ui/primitives.tsx` | Added `EmptyState`, `ConfirmSheet`, `ReportSheet`, `TagChipSelector`, `SectionHeader`; `AppShell` now accepts `noScroll` prop; `TopBar` badge is optional; `ActionButton` accepts `icon` prop; haptics on all buttons |
| `screens/DiscoverScreen.tsx` | Full-screen swipe deck (noScroll AppShell, no gesture conflict); `ReportSheet` with reason selection; `ConfirmSheet` for block; swipe hint hidden after tour; Liked You upgrade CTA; Cross Paths deep-link nudge; haptics on all swipes |
| `screens/MatchesScreen.tsx` | `ConfirmSheet` for unmatch/block; `ReportSheet` for report; `EmptyState` for no matches; friendly expiry via `formatCountdown`; haptics |
| `screens/ChatScreen.tsx` | Auto-scroll to bottom on new messages; Report/Block moved to 3-dot menu sheet; GIF modal shows coming-soon message; `ConfirmSheet` for block; `ReportSheet` for report; read receipt indicator; haptics |
| `screens/ProfileScreen.tsx` | Sectioned with `SectionHeader`; all tag fields replaced with `TagChipSelector`; gender displayed via `formatGenderLabel`; Save button at top and bottom; `ConfirmSheet` for delete; haptics |
| `screens/GrowthScreen.tsx` | Consistent font sizes (18/14); `EmptyState` for no pending matches; stat grid layout; friendly countdown |
| `screens/SafetyScreen.tsx` | `EmptyState` for no blocked/no reports; `ConfirmSheet` for unblock; consistent font sizes; haptics |
| `screens/WalletScreen.tsx` | Fixed TopBar title from "Billing" to "Wallet" |
| `screens/more/MoreHubScreen.tsx` | Replaced button grid with polished nav list (icon + label + subtitle + chevron) |

### High-Impact Improvements Round 2

| File | Changes |
|---|---|
| `screens/WalletScreen.tsx` | Full redesign: animated `PlanCard` components with gradient backgrounds per plan; `CreditMeter` fill-bar for unlock/rewind credits; subscription status card with expiry/plan info; "How credits work" explainer section; fine-print footer; plan metadata (credits, per-match cost) displayed inline |
| `screens/ChatScreen.tsx` | Replaced scroll-inside-card message view (maxHeight: 340 capped) with `KeyboardAvoidingView` + outer `ScrollView` layout; messages area now uncapped and keyboard-aware on both iOS and Android |
| `screens/more/MoreHubScreen.tsx` | Added `ProfileSummary` hero card at top: avatar + verified badge, display name, city, profile completeness progress bar with color-coded fill; card taps navigate to Profile; nav list preserved |
| `App.tsx` | Extracted `TabNavigatorWithBadges` component; added `TabIcon` wrapper with red badge dot overlay; Matches tab shows pending unlock count badge; Chat tab shows unlocked chat count badge; badges poll every 10s |
| `screens/DiscoverScreen.tsx` | Full swipe screen revamp: taller card (66% screen height); `LinearGradient` bottom overlay replaces flat CSS gradient; `ProfilePeek` slide-up drawer from card bottom showing bio, opening move, and match reasons; pill-style swipe labels with icons (LIKE/PASS/SUPER); sized action button hierarchy (pass 52, rewind 44, like 64, super 44, flag 52); like button has green glow shadow; trust + cross paths badges on card top; compatibility score pill next to name; animated card scale+opacity on swipe via `Animated.parallel`; peek toggle disables pan gesture while open; tour dots now animate width (active dot wider); streamlined bottom strip replaces 3-banner layout |
