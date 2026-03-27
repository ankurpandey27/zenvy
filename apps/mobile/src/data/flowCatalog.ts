export interface FlowItem {
  id: number;
  title: string;
  group:
    | 'Entry'
    | 'Verification'
    | 'Discover'
    | 'Payment'
    | 'AI'
    | 'Safety'
    | 'Monetization'
    | 'Legal'
    | 'Growth'
    | 'Admin'
    | 'System';
  summary: string;
}

export type FlowVariant =
  | 'default'
  | 'loading'
  | 'success'
  | 'empty'
  | 'restricted'
  | 'error'
  | 'recovery';

export interface FlowOption {
  id: string;
  label: string;
  detail: string;
  type: 'action' | 'monetization' | 'safety' | 'ops';
}

export const FLOW_CATALOG: FlowItem[] = [
  { id: 1, title: 'Entry - Splash', group: 'Entry', summary: 'Brand splash with trust-first positioning.' },
  { id: 2, title: 'Entry - Welcome Value Stack', group: 'Entry', summary: 'Value messaging for verified-only dating.' },
  { id: 3, title: 'Auth - Phone + Email Hybrid', group: 'Entry', summary: 'Dual channel authentication form.' },
  { id: 4, title: 'Auth - OTP Verification', group: 'Entry', summary: 'OTP validation state and retry paths.' },
  { id: 5, title: 'Restricted Gate - Verification Required', group: 'Entry', summary: 'Access gate until verification is complete.' },

  { id: 6, title: 'Verification - Identity Intro', group: 'Verification', summary: 'Trust framing before KYC flow.' },
  { id: 7, title: 'Verification - ID Upload Capture', group: 'Verification', summary: 'Document capture with quality checks.' },
  { id: 8, title: 'Verification - Liveness Selfie', group: 'Verification', summary: 'Selfie liveness and anti-spoof checks.' },
  { id: 9, title: 'Onboarding - Profile Essentials', group: 'Verification', summary: 'Core profile fields and intent baseline.' },
  { id: 10, title: 'Consent - Privacy + Visibility Rules', group: 'Verification', summary: 'Consent and profile visibility policy.' },

  { id: 11, title: 'Discover - Default Card', group: 'Discover', summary: 'Primary profile card in masked mode.' },
  { id: 12, title: 'Discover - Swipe Continuity + Rewind', group: 'Discover', summary: 'Continuous swipe with instant undo and deep rewind.' },
  { id: 13, title: 'Discover - Match Found Overlay', group: 'Discover', summary: 'Match success state and reveal teaser.' },
  { id: 14, title: 'Matches - 3 Slot Dashboard', group: 'Discover', summary: 'Three-slot occupancy and capacity meter.' },
  { id: 15, title: 'Restricted - Hidden Profile Preview', group: 'Discover', summary: 'Pre-match privacy boundaries.' },

  { id: 16, title: 'Match Detail - Payment Gate', group: 'Payment', summary: 'Unlock chat gate with per-match payment.' },
  { id: 17, title: 'Payment Sheet - Dual Payer Logic', group: 'Payment', summary: 'Either-user payment and fairness logic.' },
  { id: 18, title: 'Payment Success - Chat Unlocked', group: 'Payment', summary: 'Post-payment unlock confirmation.' },
  { id: 19, title: 'Chat - Mixed Paid and Locked Threads', group: 'Payment', summary: 'Open and locked thread coexistence.' },
  { id: 20, title: 'Unmatch / Delete To Free Slot', group: 'Payment', summary: 'Manual slot release controls.' },

  { id: 21, title: 'AI Intro - Why It Helps', group: 'AI', summary: 'Conversation confidence onboarding.' },
  { id: 22, title: 'AI Pricing - Monthly Plans', group: 'AI', summary: 'AI plan tiers and value communication.' },
  { id: 23, title: 'In-Chat AI Suggestion Sheet', group: 'AI', summary: 'Contextual next-message helper panel.' },
  { id: 24, title: 'AI Usage Analytics', group: 'AI', summary: 'Suggestion usage and effectiveness.' },
  { id: 25, title: 'AI Controls - Consent & Data', group: 'AI', summary: 'AI data and consent management.' },

  { id: 26, title: 'Report / Block Quick Action Sheet', group: 'Safety', summary: 'Fast abuse response controls.' },
  { id: 27, title: 'Safety Center Hub', group: 'Safety', summary: 'Consolidated trust and safety tools.' },
  { id: 28, title: 'Verification Badge Detail', group: 'Safety', summary: 'Badge trust signal explanation.' },
  { id: 29, title: 'Chat Risk Detector Warning', group: 'Safety', summary: 'Risk prompt for suspicious conversations.' },
  { id: 30, title: 'Support Chat + Ticket History', group: 'Safety', summary: 'Support escalation and ticket timeline.' },

  { id: 31, title: 'Pricing Explainer', group: 'Monetization', summary: 'Explain pay-per-match and capacity rules.' },
  { id: 32, title: 'Billing Dashboard', group: 'Monetization', summary: 'Charges, credits, and transaction list.' },
  { id: 33, title: 'AI Plan Management', group: 'Monetization', summary: 'AI subscription lifecycle controls.' },
  { id: 34, title: 'Notifications & Activity', group: 'Monetization', summary: 'Activity feed and action nudges.' },
  { id: 35, title: 'Profile Settings', group: 'Monetization', summary: 'Account and preference settings.' },

  { id: 36, title: 'Terms and Consent', group: 'Legal', summary: 'Terms acceptance and legal acknowledgement.' },
  { id: 37, title: 'Data and Privacy Controls', group: 'Legal', summary: 'Data export and privacy knobs.' },
  { id: 38, title: 'Pause Mode', group: 'Legal', summary: 'Temporary discover pause state.' },
  { id: 39, title: 'Delete Account Flow', group: 'Legal', summary: 'Deletion with compliance checkpoints.' },
  { id: 40, title: 'Exit Survey and Winback', group: 'Legal', summary: 'Offboarding feedback and recovery offer.' },

  { id: 41, title: 'Match Unlock - Free Starter Window', group: 'Growth', summary: 'Free starter chat window before paid unlock.' },
  { id: 42, title: 'Unlock Credits Wallet', group: 'Growth', summary: 'Credit system and no-waste policy.' },
  { id: 43, title: 'Smart Slot Assistant (3/3 Full)', group: 'Growth', summary: 'Guided replacement when capacity is full.' },
  { id: 44, title: 'Auto-Pause Charge Protection', group: 'Growth', summary: 'Billing protection for inactive conversations.' },
  { id: 45, title: 'Progressive Verification Fast Path', group: 'Growth', summary: 'Fast verification with ETA feedback.' },
  { id: 46, title: 'Pair Mode (Double Date)', group: 'Growth', summary: 'Verified pair discovery mode.' },
  { id: 47, title: 'Friends-In-Common Trust Context', group: 'Growth', summary: 'Privacy-safe trust overlaps.' },
  { id: 48, title: 'Daily Curated Match Drop', group: 'Growth', summary: 'Daily high-intent profile drops.' },
  { id: 49, title: 'Date Safety Toolkit', group: 'Growth', summary: 'Meetup safety checklist and controls.' },
  { id: 50, title: 'Referral + Campus Waitlist + Creator Onboarding', group: 'Growth', summary: 'Acquisition and network density loops.' },

  { id: 51, title: 'Growth Missions Hub', group: 'Growth', summary: 'Mission-based activation rewards.' },
  { id: 52, title: 'Interest Circles + Local Events', group: 'Growth', summary: 'Community groups and local event surfaces.' },
  { id: 53, title: 'Wingman Trust Endorsements', group: 'Growth', summary: 'Social proof endorsements.' },
  { id: 54, title: 'Locked Match Queue With Expiry Timer', group: 'Growth', summary: 'Pending queue with hard expiry.' },
  { id: 55, title: 'Expiry Warning (2h Left)', group: 'Growth', summary: 'Urgent unlock warning state.' },
  { id: 56, title: 'Auto-Reject Success (Timeout)', group: 'Growth', summary: 'Automatic rejection and slot recovery.' },
  { id: 57, title: 'Manual Unmatch Flow (Anytime)', group: 'Growth', summary: 'Manual slot release state.' },
  { id: 58, title: 'New Match Re-Enable State', group: 'Growth', summary: 'Re-entry to discovery after slot open.' },

  { id: 59, title: 'Admin Login + MFA', group: 'Admin', summary: 'Restricted admin entry and MFA.' },
  { id: 60, title: 'Command Center Dashboard', group: 'Admin', summary: 'Ops dashboard with key health KPIs.' },
  { id: 61, title: 'User Directory + Profile Controls', group: 'Admin', summary: 'Admin user management controls.' },
  { id: 62, title: 'Verification Queue + Moderation Review', group: 'Admin', summary: 'KYC review and moderation decisions.' },
  { id: 63, title: 'Live User Activity + Session Monitoring', group: 'Admin', summary: 'Realtime behavior monitoring.' },
  { id: 64, title: 'Match / Chat Control Console', group: 'Admin', summary: 'Interventions on match and chat lifecycle.' },
  { id: 65, title: 'Billing, Credits, Refunds, Chargebacks', group: 'Admin', summary: 'Revenue and dispute operations.' },
  { id: 66, title: 'Safety, Reports, and Content Moderation', group: 'Admin', summary: 'Trust and safety case operations.' },
  { id: 67, title: 'Feature Flags, Pricing, and Rule Engine', group: 'Admin', summary: 'Dynamic product rule controls.' },
  { id: 68, title: 'Rewind Ops (Pricing + Abuse + Disputes)', group: 'Admin', summary: 'Rewind economy governance.' },
  { id: 69, title: 'Audit Logs + Admin RBAC + Data Governance', group: 'Admin', summary: 'Compliance, RBAC, and immutable audit logs.' },

  { id: 70, title: 'Global Motion + Theme Tokens', group: 'System', summary: 'System-wide animation curves, gradients, and iconography spec.' },
];

export const FLOW_GROUP_ORDER: FlowItem['group'][] = [
  'Entry',
  'Verification',
  'Discover',
  'Payment',
  'AI',
  'Safety',
  'Monetization',
  'Legal',
  'Growth',
  'Admin',
  'System',
];

const BASE_OPTIONS_BY_GROUP: Record<FlowItem['group'], FlowOption[]> = {
  Entry: [
    { id: 'entry-1', label: 'Frictionless signup', detail: 'Reduce steps before verification gate.', type: 'action' },
    { id: 'entry-2', label: 'OTP fallback', detail: 'Resend and alternate channel fallback.', type: 'safety' },
    { id: 'entry-3', label: 'Trust-first copy', detail: 'Highlight verified-only promise up front.', type: 'action' },
  ],
  Verification: [
    { id: 'verify-1', label: 'Liveness anti-spoof', detail: 'Reject deepfake and replay attempts.', type: 'safety' },
    { id: 'verify-2', label: 'Quality hints', detail: 'Realtime glare/blur guidance for ID capture.', type: 'action' },
    { id: 'verify-3', label: 'Fast path SLA', detail: 'Track completion time under 100 seconds.', type: 'ops' },
  ],
  Discover: [
    { id: 'discover-1', label: 'Gesture swipe', detail: 'Left/right/up card interactions with animation.', type: 'action' },
    { id: 'discover-2', label: 'Rewind controls', detail: 'Instant undo and deep rewind credit mode.', type: 'monetization' },
    { id: 'discover-3', label: '3-slot capacity', detail: 'Block new matches when active slots are full.', type: 'ops' },
  ],
  Payment: [
    { id: 'payment-1', label: 'Unlock with INR 20', detail: 'Per-match unlock for chat access.', type: 'monetization' },
    { id: 'payment-2', label: 'Credit unlock', detail: 'Use wallet credit instead of direct payment.', type: 'monetization' },
    { id: 'payment-3', label: 'Expiry protection', detail: 'Auto-close pending unpaid match in 24h.', type: 'ops' },
  ],
  AI: [
    { id: 'ai-1', label: 'Next message assist', detail: 'Context-aware suggestion for chat confidence.', type: 'monetization' },
    { id: 'ai-2', label: 'Plan controls', detail: 'Starter/Confident/Power monthly options.', type: 'monetization' },
    { id: 'ai-3', label: 'Consent controls', detail: 'Control how conversation data is used.', type: 'safety' },
  ],
  Safety: [
    { id: 'safety-1', label: 'Report and block', detail: 'One-tap abusive profile handling.', type: 'safety' },
    { id: 'safety-2', label: 'Risk warnings', detail: 'Detect suspicious message patterns.', type: 'safety' },
    { id: 'safety-3', label: 'Safety toolkit', detail: 'Meeting check-ins and SOS controls.', type: 'safety' },
  ],
  Monetization: [
    { id: 'mono-1', label: 'Intent Pass', detail: 'INR 149 plan for 8 unlock credits.', type: 'monetization' },
    { id: 'mono-2', label: 'No-waste shield', detail: 'Rollover and freeze expiry when slots are full.', type: 'monetization' },
    { id: 'mono-3', label: 'Wallet analytics', detail: 'Usage and purchase trends.', type: 'ops' },
  ],
  Legal: [
    { id: 'legal-1', label: 'Consent ledger', detail: 'Track consent version and timestamp.', type: 'ops' },
    { id: 'legal-2', label: 'Data controls', detail: 'Export, pause, and deletion pathways.', type: 'safety' },
    { id: 'legal-3', label: 'Winback path', detail: 'Survey and return incentives.', type: 'action' },
  ],
  Growth: [
    { id: 'growth-1', label: 'Mission rewards', detail: 'Credits for healthy behavior and invites.', type: 'monetization' },
    { id: 'growth-2', label: 'Interest circles', detail: 'Community-based matching acceleration.', type: 'action' },
    { id: 'growth-3', label: 'Slot assistant', detail: 'Suggest replacement when slots are full.', type: 'ops' },
  ],
  Admin: [
    { id: 'admin-1', label: 'MFA + RBAC', detail: 'Role-protected admin access.', type: 'safety' },
    { id: 'admin-2', label: 'Rule engine', detail: 'Pricing and timeout configuration controls.', type: 'ops' },
    { id: 'admin-3', label: 'Audit trail', detail: 'Immutable action logs for compliance.', type: 'ops' },
  ],
  System: [
    { id: 'system-1', label: 'Motion tokens', detail: 'Shared easing and transition curves.', type: 'action' },
    { id: 'system-2', label: 'Theme parity', detail: 'Light/dark consistency across all screens.', type: 'action' },
    { id: 'system-3', label: 'Icon language', detail: 'Consistent icon semantics and placement.', type: 'action' },
  ],
};

const FLOW_OVERRIDES: Partial<Record<number, FlowOption[]>> = {
  12: [
    { id: '12-a', label: 'Instant undo window', detail: 'Free undo for 6 seconds.', type: 'action' },
    { id: '12-b', label: 'Deep rewind pack', detail: 'Spend rewind credits for older reject recovery.', type: 'monetization' },
    { id: '12-c', label: 'No-spinner cache', detail: 'Serve cached cards while sync runs silently.', type: 'ops' },
  ],
  17: [
    { id: '17-a', label: 'Dual payer fairness', detail: 'No double charge when one side already paid.', type: 'ops' },
    { id: '17-b', label: 'UPI + credit fallback', detail: 'Payment fallback improves unlock conversion.', type: 'monetization' },
    { id: '17-c', label: 'Receipt and support route', detail: 'Persist billing record for dispute handling.', type: 'safety' },
  ],
  54: [
    { id: '54-a', label: '24h timeout', detail: 'Auto-reject pending unpaid matches.', type: 'ops' },
    { id: '54-b', label: 'T-2h warning', detail: 'Urgency nudge before expiration.', type: 'action' },
    { id: '54-c', label: 'Slot auto-release', detail: 'Both users regain discovery capacity.', type: 'ops' },
  ],
  67: [
    { id: '67-a', label: 'Price controls', detail: 'Tune per-match and bundle price.', type: 'monetization' },
    { id: '67-b', label: 'Feature flags', detail: 'Enable rollout by cohort/city.', type: 'ops' },
    { id: '67-c', label: 'Rule safety rails', detail: 'Guardrail checks before publishing config.', type: 'safety' },
  ],
  70: [
    { id: '70-a', label: 'Transition suite', detail: 'Slide, fade, spring, and scale presets.', type: 'action' },
    { id: '70-b', label: 'Theme tokens', detail: 'Unified gradients, spacing, and typography.', type: 'action' },
    { id: '70-c', label: 'Performance budget', detail: '60fps animation budget and fallback paths.', type: 'ops' },
  ],
};

export const getFlowById = (flowId: number) =>
  FLOW_CATALOG.find((flow) => flow.id === flowId) || null;

export const getFlowOptions = (flow: FlowItem): FlowOption[] =>
  FLOW_OVERRIDES[flow.id] || BASE_OPTIONS_BY_GROUP[flow.group];

