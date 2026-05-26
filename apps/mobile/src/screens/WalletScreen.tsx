import React, { useRef } from 'react';
import { Alert, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { BillingApi } from '../api/client';
import { useAppSession } from '../app-context';
import { ActionButton, AppShell, Badge, Card, SectionHeader, TopBar } from '../ui/primitives';
import { decodeError, getPalette, haptic } from '../ui/tokens';

// ─── Plan definitions ─────────────────────────────────────────────────────────
const PLANS = [
  {
    id: 'intent-pass' as const,
    name: 'Intent Pass',
    price: '₹149',
    tagline: 'Best value',
    tag: 'Most popular' as string | null,
    tagTone: 'hot' as const,
    unlockCredits: 8,
    rewindCredits: 2,
    perMatch: '~₹20 per match',
    gradient: ['rgba(135,156,68,0.32)', 'rgba(47,138,105,0.28)'] as [string, string],
    borderColor: (isDark: boolean) => (isDark ? '#3A5A34' : '#B0C898'),
    icon: 'flash' as const,
  },
  {
    id: 'rewind-mini' as const,
    name: 'Rewind Mini',
    price: '₹49',
    tagline: 'Undo left swipes',
    tag: null,
    tagTone: 'default' as const,
    unlockCredits: 0,
    rewindCredits: 3,
    perMatch: null,
    gradient: ['rgba(99,178,151,0.22)', 'rgba(47,138,105,0.18)'] as [string, string],
    borderColor: (isDark: boolean) => (isDark ? '#2A4840' : '#C4DDD5'),
    icon: 'refresh-circle' as const,
  },
  {
    id: 'rewind-max' as const,
    name: 'Rewind Max',
    price: '₹99',
    tagline: 'Power user rewind',
    tag: null,
    tagTone: 'default' as const,
    unlockCredits: 0,
    rewindCredits: 8,
    perMatch: null,
    gradient: ['rgba(95,166,138,0.22)', 'rgba(42,122,93,0.18)'] as [string, string],
    borderColor: (isDark: boolean) => (isDark ? '#2A4840' : '#C4DDD5'),
    icon: 'refresh-circle' as const,
  },
];

// ─── Animated credit counter ──────────────────────────────────────────────────
function CreditMeter({
  isDark,
  value,
  max,
  label,
  icon,
  color,
}: {
  isDark: boolean;
  value: number;
  max: number;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}) {
  const palette = getPalette(isDark);
  const fillPct = Math.min(1, value / Math.max(1, max));

  return (
    <View style={styles.meterWrap}>
      <View style={styles.meterHeader}>
        <Ionicons name={icon} size={16} color={color} />
        <Text style={[styles.meterLabel, { color: palette.muted }]}>{label}</Text>
        <Text style={[styles.meterValue, { color: palette.text }]}>{value}</Text>
      </View>
      <View style={[styles.meterTrack, { backgroundColor: isDark ? '#1C3529' : '#E2EDE0' }]}>
        <Animated.View
          style={[
            styles.meterFill,
            {
              width: `${Math.round(fillPct * 100)}%`,
              backgroundColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
}

// ─── Plan card ────────────────────────────────────────────────────────────────
function PlanCard({
  plan,
  isDark,
  onBuy,
  pending,
}: {
  plan: (typeof PLANS)[number];
  isDark: boolean;
  onBuy: () => void;
  pending: boolean;
}) {
  const palette = getPalette(isDark);
  const scale = useRef(new Animated.Value(1)).current;

  const pulse = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.97, duration: 80, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
      Animated.timing(scale, { toValue: 1, duration: 140, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
    ]).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }]}>
      <LinearGradient
        colors={plan.gradient}
        style={[
          styles.planCard,
          { borderColor: plan.borderColor(isDark) },
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {plan.tag ? (
          <View style={styles.planTagWrap}>
            <Badge isDark={isDark} tone={plan.tagTone}>{plan.tag}</Badge>
          </View>
        ) : null}

        <View style={styles.planHeader}>
          <View style={[styles.planIconWrap, { backgroundColor: isDark ? 'rgba(47,138,105,0.28)' : 'rgba(42,122,93,0.15)' }]}>
            <Ionicons name={plan.icon} size={22} color={palette.accent2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.planName, { color: palette.text }]}>{plan.name}</Text>
            <Text style={[styles.planTagline, { color: palette.muted }]}>{plan.tagline}</Text>
          </View>
          <Text style={[styles.planPrice, { color: palette.text }]}>{plan.price}</Text>
        </View>

        <View style={styles.planCredits}>
          {plan.unlockCredits > 0 ? (
            <View style={[styles.creditPill, { backgroundColor: isDark ? 'rgba(135,156,68,0.22)' : 'rgba(127,152,64,0.14)' }]}>
              <Ionicons name="star" size={12} color={palette.accent} />
              <Text style={[styles.creditPillText, { color: isDark ? '#EBF4D0' : '#5C6E22' }]}>
                {plan.unlockCredits} unlock
              </Text>
            </View>
          ) : null}
          {plan.rewindCredits > 0 ? (
            <View style={[styles.creditPill, { backgroundColor: isDark ? 'rgba(99,178,151,0.22)' : 'rgba(95,166,138,0.14)' }]}>
              <Ionicons name="refresh" size={12} color={palette.accent3} />
              <Text style={[styles.creditPillText, { color: isDark ? '#D0F0E8' : '#2A6050' }]}>
                {plan.rewindCredits} rewind
              </Text>
            </View>
          ) : null}
          {plan.perMatch ? (
            <View style={[styles.creditPill, { backgroundColor: isDark ? 'rgba(47,138,105,0.18)' : 'rgba(42,122,93,0.10)' }]}>
              <Text style={[styles.creditPillText, { color: palette.accent2 }]}>{plan.perMatch}</Text>
            </View>
          ) : null}
        </View>

        <ActionButton
          isDark={isDark}
          label={pending ? 'Processing...' : `Buy ${plan.price}`}
          onPress={() => { pulse(); onBuy(); }}
          disabled={pending}
          icon="cart-outline"
        />
      </LinearGradient>
    </Animated.View>
  );
}

// ─── WalletScreen ─────────────────────────────────────────────────────────────
export function WalletScreen() {
  const { isDark } = useAppSession();
  const palette = getPalette(isDark);
  const qc = useQueryClient();

  const walletQuery = useQuery({ queryKey: ['wallet'], queryFn: BillingApi.wallet });
  const subscriptionQuery = useQuery({ queryKey: ['subscription'], queryFn: BillingApi.subscription });

  const purchaseMutation = useMutation({
    mutationFn: (plan: 'intent-pass' | 'rewind-mini' | 'rewind-max' | 'ai-starter') =>
      BillingApi.purchase(plan),
    onSuccess: async (wallet) => {
      haptic.success();
      await qc.invalidateQueries({ queryKey: ['wallet'] });
      await qc.invalidateQueries({ queryKey: ['subscription'] });
      Alert.alert(
        'Purchase complete',
        `Wallet updated — ${wallet.unlockCredits} unlock, ${wallet.rewindCredits} rewind credits.`,
      );
    },
    onError: (error) => Alert.alert('Purchase', decodeError(error, 'Purchase failed')),
  });

  const unlockCredits = walletQuery.data?.unlockCredits ?? 0;
  const rewindCredits = walletQuery.data?.rewindCredits ?? 0;
  const sub = subscriptionQuery.data;
  const isSubActive = sub?.status === 'active';

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="Wallet" badge={isSubActive ? 'Active' : 'No plan'} tone={isSubActive ? 'good' : 'warn'} />

      {/* Credit balance meters */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Your credits" subtitle="Used for unlocking matches and rewinding swipes" />
        <CreditMeter
          isDark={isDark}
          value={unlockCredits}
          max={8}
          label="Unlock credits"
          icon="star"
          color={palette.accent}
        />
        <CreditMeter
          isDark={isDark}
          value={rewindCredits}
          max={8}
          label="Rewind credits"
          icon="refresh"
          color={palette.accent3}
        />
      </Card>

      {/* Subscription status */}
      {sub ? (
        <Card isDark={isDark} soft>
          <View style={styles.subRow}>
            <View style={[styles.subIcon, {
              backgroundColor: isSubActive
                ? isDark ? 'rgba(59,163,123,0.2)' : 'rgba(47,154,114,0.12)'
                : isDark ? 'rgba(211,175,89,0.15)' : 'rgba(207,166,74,0.10)',
            }]}>
              <Ionicons
                name={isSubActive ? 'checkmark-circle' : 'close-circle'}
                size={24}
                color={isSubActive ? palette.success : palette.warning}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.subTitle, { color: palette.text }]}>
                {sub.planId === 'match-pack-149' ? 'Intent Pass' : sub.planId}
              </Text>
              <Text style={[styles.subMeta, { color: palette.muted }]}>
                Status: {sub.status}
                {sub.renewsAt ? ` · renews ${new Date(sub.renewsAt).toLocaleDateString()}` : ''}
              </Text>
              {sub.aiPromptAssistEnabled ? (
                <Text style={[styles.subMeta, { color: palette.accent2 }]}>AI prompt assist enabled</Text>
              ) : null}
            </View>
          </View>
        </Card>
      ) : (
        <Card isDark={isDark} soft>
          <View style={styles.subRow}>
            <View style={[styles.subIcon, { backgroundColor: isDark ? 'rgba(211,175,89,0.15)' : 'rgba(207,166,74,0.10)' }]}>
              <Ionicons name="wallet-outline" size={24} color={palette.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.subTitle, { color: palette.text }]}>No active plan</Text>
              <Text style={[styles.subMeta, { color: palette.muted }]}>
                Pick a plan below to get unlock and rewind credits.
              </Text>
            </View>
          </View>
        </Card>
      )}

      {/* How it works */}
      <Card isDark={isDark} soft>
        <SectionHeader isDark={isDark} title="How credits work" />
        <View style={styles.howRow}>
          <View style={[styles.howIcon, { backgroundColor: isDark ? 'rgba(135,156,68,0.18)' : 'rgba(127,152,64,0.12)' }]}>
            <Ionicons name="star" size={16} color={palette.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.howTitle, { color: palette.text }]}>Unlock credits</Text>
            <Text style={[styles.howDesc, { color: palette.muted }]}>1 credit unlocks a matched chat. You or your match can unlock — first one to pay opens the thread.</Text>
          </View>
        </View>
        <View style={[styles.howRow, { marginTop: 10 }]}>
          <View style={[styles.howIcon, { backgroundColor: isDark ? 'rgba(99,178,151,0.18)' : 'rgba(95,166,138,0.12)' }]}>
            <Ionicons name="refresh" size={16} color={palette.accent3} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.howTitle, { color: palette.text }]}>Rewind credits</Text>
            <Text style={[styles.howDesc, { color: palette.muted }]}>1 credit lets you deep rewind a past left swipe. Instant undo (6s window) is always free.</Text>
          </View>
        </View>
      </Card>

      {/* Plans */}
      <SectionHeader isDark={isDark} title="Plans" subtitle="One-time purchases, no subscription required" />
      {PLANS.map((plan) => (
        <PlanCard
          key={plan.id}
          plan={plan}
          isDark={isDark}
          onBuy={() => purchaseMutation.mutate(plan.id)}
          pending={purchaseMutation.isPending && purchaseMutation.variables === plan.id}
        />
      ))}

      {/* Fine print */}
      <Card isDark={isDark} soft>
        <Text style={[styles.finePrint, { color: palette.muted }]}>
          Credits never expire. Pending matches expire in 24 hours if neither side unlocks. Prices in INR, inclusive of taxes.
        </Text>
      </Card>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  // Credit meters
  meterWrap: { gap: 6 },
  meterHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meterLabel: { flex: 1, fontSize: 13, fontWeight: '700' },
  meterValue: { fontSize: 16, fontWeight: '900' },
  meterTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 4 },
  // Plan cards
  planCard: { borderRadius: 20, borderWidth: 1.5, padding: 16, gap: 12, marginBottom: 0 },
  planTagWrap: { position: 'absolute', top: 14, right: 14 },
  planHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  planIconWrap: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  planName: { fontSize: 17, fontWeight: '900' },
  planTagline: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  planPrice: { fontSize: 22, fontWeight: '900' },
  planCredits: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  creditPill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  creditPillText: { fontSize: 12, fontWeight: '800' },
  // Subscription
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  subIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  subTitle: { fontSize: 16, fontWeight: '800' },
  subMeta: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  // How it works
  howRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  howIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  howTitle: { fontSize: 14, fontWeight: '800', marginBottom: 2 },
  howDesc: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  // Fine print
  finePrint: { fontSize: 12, fontWeight: '600', lineHeight: 18, textAlign: 'center' },
});
