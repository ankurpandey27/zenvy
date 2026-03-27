# Zenvy

Zenvy is a full-stack dating platform monorepo built from the `dating-futura-figma` direction and then expanded into a verified-first product with paid match unlocks, constrained match slots, admin moderation, realistic seed data, and a mobile experience modeled after modern swipe apps.

This root `README.md` is now the single source of truth for the repo. The earlier root-level roadmap, tracker, and competitor notes have been consolidated here.

## Product Snapshot

- Brand: `Zenvy`
- Theme: olive + ocean green, with dark mode support
- Mobile app: Expo + React Native + TypeScript
- Backend API: NestJS + TypeScript
- Database: MongoDB
- Cache and queue: Redis + BullMQ
- Core model: verified-first dating with a maximum of 3 active matches
- Monetization: paid chat unlock per match, credits, rewind, paid liked-you access, AI assist scaffolding

## Current Build Status

The repo now contains a strong beta-ready foundation, not just static screens.

Implemented and working in the current codebase:

- authentication and session-based mobile app flow
- multi-step onboarding with structured profile data
- location normalization with country, state, district, city, and pincode support
- discover deck with preloaded card images and swipe actions
- match creation, 3-match cap, unlock gating, expiry handling, and unmatch flow
- chat threads with text and media support
- wallet, credits, rewind, and payment scaffolding
- safety controls including block and report flows
- admin dashboard with geo filters, moderation queue, and seed tools
- bulk realistic data seeding for QA
- Swagger docs for backend APIs

## Core Product Rules Implemented

- Only verified and completed profiles are intended to qualify for discovery.
- A user can hold at most `3 active matches` at a time.
- A mutual like creates a match, but chat remains locked until one side unlocks it.
- Match unlock can be paid directly or via wallet credit.
- Current unlock amount is `INR 20` per match cycle.
- Pending unpaid matches auto-expire after `24 hours`, which reopens slots.
- Users can unmatch manually at any time to free a slot.
- Instant undo exists for fresh swipes, and deep rewind exists as a monetized action.
- `Liked You` is implemented as a monetizable lane.
- Cross Paths support exists with user-side control.
- Admin can see user activity, credits, reports, match state, and geo segmentation.

## What Has Been Implemented

### 1. User entry, auth, and onboarding

- splash and branded startup flow
- sign in and register flow
- auth persistence
- onboarding gate before full app usage
- multi-step onboarding with:
  - basics
  - gender and match preference
  - age and distance preferences
  - city and geolocation details
  - interests
  - lifestyle
  - values and personality tags
  - bio and prompts
  - opening move
  - profile completeness signals
- country, state, district, city, and pincode selection APIs wired into onboarding
- location permission support and GPS-based profile sync

### 2. Profile system

- profile editing screen
- editable personal details and matching preferences
- structured location fields:
  - `country`
  - `countryCode`
  - `state`
  - `stateCode`
  - `district`
  - `city`
  - `pincode`
- pincode lookup that auto-fills higher-level location fields
- richer compatibility data:
  - interests
  - values
  - personality tags
  - opening move
  - intent
  - profile completeness

### 3. Discover experience

- swipe deck UI
- preloaded images for smoother card transitions
- photo rail and card controls aligned with modern dating app flows
- mutual like to match creation
- `Liked You` flow
- curated picks flow
- rewind support:
  - instant undo
  - deep rewind
- cross paths lane
- profile block and report actions directly from discover
- location-aware recommendation ranking
- controlled ranking boosts using:
  - intent overlap
  - interest overlap
  - values and personality overlap
  - profile completeness
  - trust and recency signals
  - district, state, country, and pincode locality

### 4. Match lifecycle

- 3 active match cap
- pending unlock state
- unlock countdown and expiry support
- credit-based or paid unlock path
- chat unlock state handling
- manual unmatch support
- blocked match handling
- seeded sample active and pending matches for QA

### 5. Chat and communication

- chat list and thread flow
- locked and unlocked chat states
- text messaging
- image, video, and audio message upload after unlock
- retention controls for messages:
  - after read
  - 1 day
  - 7 days
  - never
- abusive language filtering
- starter and next-message AI assist scaffolding in mobile UX
- report actions from chat

### 6. Media pipeline

- profile image upload
- chat media upload
- S3-first storage strategy
- local temporary fallback when S3 is unavailable
- user-wise folder structure in object storage
- cron-based retry sync from temp storage to S3

### 7. Safety and moderation

- block user flow
- unblock user flow
- report creation flow
- reason-based report categories:
  - fake profile
  - harassment
  - abusive language
  - inappropriate content
  - offline safety
  - other
- `My Reports` view in safety screen
- admin moderation queue
- admin report review actions:
  - reviewing
  - resolved
  - dismissed

### 8. Billing, wallet, and monetization

- wallet model
- unlock credits
- rewind credits
- billing plans wired into app and API
- current visible planing includes:
  - `Intent Pass INR 149`
  - rewind packs
  - AI starter pack scaffolding
- match unlock via:
  - direct payment path
  - wallet credit path
- payment transaction scaffolding and webhook endpoint

### 9. Admin controls

- role-protected admin endpoints
- admin dashboard
- user directory
- geo filtering by:
  - country
  - state
  - district
  - city
  - pincode
- geo insights summary
- credits visibility
- match and report visibility
- moderation queue
- demo seed trigger
- bulk seed trigger for `100`, `500`, and `1000`

### 10. Seeded QA data

- realistic bulk profile seeding
- balanced gender split during large seeds
- structured geo fields populated
- interests, prompts, intents, values, personality, and lifestyle populated
- wallet and subscription data populated for many records
- sample active and pending matches created automatically
- sample chat history created for seeded QA coverage

## Monorepo Structure

- `apps/mobile` - Expo React Native mobile app
- `apps/api` - NestJS backend API
- `deploy/production` - production Docker deployment files
- `docker-compose.yml` - local infrastructure for MongoDB and Redis
- `Dockerfile.api` - API container image

## Tech Stack

### Mobile

- Expo SDK `54`
- React Native `0.81`
- React `19`
- React Navigation
- React Query
- Reanimated
- Expo Location
- Expo Image Picker
- Expo Document Picker

### API

- NestJS `11`
- Mongoose `9`
- JWT auth
- Swagger
- BullMQ
- Redis
- AWS S3 SDK

## Local Setup

### 1. Install dependencies

From the repo root:

```bash
npm install
```

### 2. Start local MongoDB and Redis

```bash
docker compose up -d
```

Default local ports:

- MongoDB: `27017`
- Redis: `6380`
- API: `4100`

### 3. Configure environment

API:

```bash
cd apps/api
copy .env.example .env
```

Mobile:

```bash
cd ../mobile
copy .env.example .env
```

Or use the root example file:

```bash
copy .env.example .env.local-reference
```

### 4. Important environment variables

#### API

```env
PORT=4100
MONGODB_URI=mongodb://127.0.0.1:27017/zenvy
REDIS_HOST=127.0.0.1
REDIS_PORT=6380
JWT_SECRET=super-secret-change-this
JWT_EXPIRES_IN=7d
ADMIN_EMAIL=admin@zenvy.app
ADMIN_PASSWORD=ChangeMe@123
SWAGGER_ENABLED=true
API_PUBLIC_BASE_URL=http://127.0.0.1:4100
MATCH_UNLOCK_AMOUNT_PAISE=2000
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
RAZORPAY_CALLBACK_URL=
AWS_S3_REGION=
AWS_S3_BUCKET=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
MEDIA_TEMP_DIR=./tmp/media
```

#### Mobile

```env
EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_IP:4100/api/v1
```

Use your machine LAN IP when testing from a phone on the same Wi-Fi.

## Running The App

### Start the API

From the repo root:

```bash
npm run dev:api
```

### Start the mobile app

In another terminal:

```bash
npm run dev:mobile
```

### Run both together

```bash
npm run dev
```

## Expo Go Testing

- install Expo Go on the phone
- connect phone and development machine to the same Wi-Fi
- set `EXPO_PUBLIC_API_URL` to the machine LAN IP
- run `npm run dev:mobile`
- scan the QR code in Expo Go

## API Documentation

After the API starts:

- Swagger: `http://localhost:4100/api/docs`
- Health: `http://localhost:4100/api/v1/health`

## Built API Modules

- `auth`
- `profile`
- `location`
- `discover`
- `match`
- `chat`
- `billing`
- `payments`
- `media`
- `safety`
- `rewind`
- `admin`

## Main API Routes

### Auth

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`

### Profile

- `PATCH /api/v1/profile/me`
- `POST /api/v1/profile/verify-demo`

### Location

- `GET /api/v1/location/countries`
- `GET /api/v1/location/states`
- `GET /api/v1/location/districts`
- `GET /api/v1/location/cities`
- `GET /api/v1/location/pincode/lookup`
- `GET /api/v1/location/resolve`

### Discover

- `GET /api/v1/discover/cards`
- `POST /api/v1/discover/swipe`
- `GET /api/v1/discover/liked-you`
- `GET /api/v1/discover/curated`
- `GET /api/v1/discover/cross-paths`
- `POST /api/v1/discover/liked-you/respond`
- `POST /api/v1/discover/profile/:profileId/block`

### Matches

- `GET /api/v1/matches`
- `POST /api/v1/matches/:id/unlock`
- `PATCH /api/v1/matches/:id/unmatch`
- `POST /api/v1/matches/:id/block`

### Chat

- `GET /api/v1/chat/:matchId/messages`
- `POST /api/v1/chat/send`

### Safety

- `GET /api/v1/safety/blocked`
- `GET /api/v1/safety/reports/me`
- `POST /api/v1/safety/report`
- `POST /api/v1/safety/block/user/:userId`
- `DELETE /api/v1/safety/block/user/:userId`

### Media

- `POST /api/v1/media/upload`
- `GET /api/v1/media/public/:token`

### Billing and payments

- `GET /api/v1/billing/wallet`
- `POST /api/v1/billing/purchase`
- `POST /api/v1/payments/match-unlock/link`
- `POST /api/v1/payments/webhook`

### Rewind

- `GET /api/v1/rewind/state`
- `POST /api/v1/rewind/instant-undo`
- `POST /api/v1/rewind/deep`

### Admin

- `GET /api/v1/admin/dashboard`
- `GET /api/v1/admin/users`
- `GET /api/v1/admin/reports`
- `POST /api/v1/admin/reports/:id/review`
- `POST /api/v1/admin/seed-demo`
- `POST /api/v1/admin/seed-bulk`

## Matching And Recommendation Logic

The discover ranking is no longer based only on age and simple distance checks.

Current matching inputs include:

- gender compatibility
- age preference compatibility
- intent overlap
- interest overlap
- values overlap
- personality signal overlap
- profile completeness
- trust weighting
- locality signals:
  - same pincode
  - nearby pincode prefix
  - same district
  - same state
  - same country
- recency and activity weighting
- block-state filtering
- onboarding completion filtering

The system also stores structured location data so recommendation quality can improve without depending on manually typed free-form city names.

## Billing And Credit Logic

Current pricing behavior in the codebase:

- direct unlock amount: `INR 20`
- credit-based unlock: `1 unlock credit`
- deep rewind: consumes rewind credit
- `Intent Pass INR 149` is available in the wallet flow
- credits remain in wallet until used
- if all 3 match slots are busy, the credits are not lost
- pending matches that expire unpaid do not consume unlock credits

## Media And Upload Behavior

- S3 key format: `users/{userId}/{kind}/{yyyy}/{mm}/{file}`
- if S3 upload fails, file falls back to `MEDIA_TEMP_DIR`
- failed uploads are marked for retry
- scheduled sync retries temp files back to S3
- media URLs can be exposed through API tokenized public access

## Realistic Seed Data

The repo supports large realistic seed generation from admin tools or API.

Examples:

```bash
POST /api/v1/admin/seed-bulk
{
  "count": 100
}
```

Supported large-seed sizes in the UI and API:

- `100`
- `500`
- `1000`

What the seed includes:

- balanced men and women distribution
- complete profile fields
- photos, prompts, interests, values, personality, intent, and lifestyle
- structured geo fields
- credits and subscription-like state on many users
- sample active match
- sample pending match
- sample chat history

## Default Credentials

### Admin

- email: `admin@zenvy.app`
- password: `ChangeMe@123`

### Sample seeded member

The current QA seed flow returns a sample test account. The latest seeded sample account used during implementation is:

- email: `bulk.1@zenvy.bulk`
- password: `DemoPass@123`

## Production Deployment

Production deployment files are available in:

- `deploy/production/docker-compose.prod.yml`
- `deploy/production/.env.production.example`
- `deploy/production/README.md`
- `Dockerfile.api`

Quick production deploy command:

```bash
npm run deploy:prod
```

Before using it:

- create `deploy/production/.env.production`
- replace all placeholder secrets
- disable Swagger in production unless explicitly required
- configure production MongoDB, Redis, payment keys, and S3 credentials

## Public API Tunnel For Mobile Testing

You can expose the local API publicly for quick device testing:

```bash
npm run tunnel:api
```

Then set:

```env
EXPO_PUBLIC_API_URL=https://YOUR_TUNNEL_DOMAIN/api/v1
```

## Validation Commands

These checks were used during implementation:

```bash
npm run -w @zenvy/api typecheck
npm run -w @zenvy/api lint
npm run -w @zenvy/api build
npm run -w @zenvy/mobile typecheck
npm run -w @zenvy/mobile lint
```

## Important Notes

- This repo is already much more than a mockup. It contains mobile UI, backend APIs, admin tooling, location services, wallet logic, media upload handling, and QA seed systems.
- The root documentation is intentionally consolidated here to avoid duplication.
- Package-level docs such as `apps/api/README.md` and deployment docs under `deploy/production` were kept because they are local operational references.

## Remaining Expansion Work

These are the main higher-order features still worth building next:

- production-grade selfie or liveness verification provider
- push notification service
- rematch purchase flow
- richer prompt or photo comments
- production AI suggestion backend with usage controls
- explicit image moderation pipeline

## License

MIT
