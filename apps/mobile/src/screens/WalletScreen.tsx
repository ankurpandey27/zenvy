import React from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { BillingApi } from '../api/client';
import { useAppSession } from '../app-context';
import { ActionButton, AppShell, Card, TopBar } from '../ui/primitives';
import { decodeError, getPalette } from '../ui/tokens';

export function WalletScreen() {
  const { isDark } = useAppSession();
  const palette = getPalette(isDark);
  const qc = useQueryClient();
  const walletQuery = useQuery({ queryKey: ['wallet'], queryFn: BillingApi.wallet });
  const subscriptionQuery = useQuery({
    queryKey: ['subscription'],
    queryFn: BillingApi.subscription,
  });

  const purchaseMutation = useMutation({
    mutationFn: (plan: 'intent-pass' | 'rewind-mini' | 'rewind-max' | 'ai-starter') =>
      BillingApi.purchase(plan),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['wallet'] });
      Alert.alert('Purchase', 'Wallet updated');
    },
    onError: (error) => Alert.alert('Purchase', decodeError(error, 'Purchase failed')),
  });

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="Billing" badge="Plans & credits" />

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Per-match pricing</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          INR 149 plan gives 8 unlock credits and 2 rewind credits. Effective unlock cost is about INR 20 per match.
        </Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Wallet: unlock {walletQuery.data?.unlockCredits ?? 0}, rewind{' '}
          {walletQuery.data?.rewindCredits ?? 0}
        </Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Subscription: {subscriptionQuery.data?.status || 'inactive'}{' '}
          {subscriptionQuery.data?.planId ? `(${subscriptionQuery.data.planId})` : ''}
        </Text>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>How credits are used</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Credits are only used when you unlock a match or use deep rewind. Pending matches expire automatically if nobody unlocks in time.
        </Text>
      </Card>

      <Card isDark={isDark}>
        <ActionButton
          isDark={isDark}
          label="Buy Intent Pass INR 149"
          onPress={() => purchaseMutation.mutate('intent-pass')}
        />
        <ActionButton
          isDark={isDark}
          variant="secondary"
          label="Buy Rewind mini INR 49"
          onPress={() => purchaseMutation.mutate('rewind-mini')}
        />
        <ActionButton
          isDark={isDark}
          variant="secondary"
          label="Buy Rewind max INR 99"
          onPress={() => purchaseMutation.mutate('rewind-max')}
        />
      </Card>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  meta: { fontSize: 14, fontWeight: '600' },
});
