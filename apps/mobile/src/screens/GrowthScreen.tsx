import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import { BillingApi, MatchApi } from '../api/client';
import { useAppSession } from '../app-context';
import { AppShell, Card, Chip, TopBar } from '../ui/primitives';
import { formatCountdown, getPalette, maskedMatchLabel } from '../ui/tokens';

export function GrowthScreen() {
  const { isDark } = useAppSession();
  const palette = getPalette(isDark);

  const matchesQuery = useQuery({ queryKey: ['matches'], queryFn: MatchApi.list });
  const walletQuery = useQuery({ queryKey: ['wallet'], queryFn: BillingApi.wallet });
  const pendingLocked = (matchesQuery.data || []).filter(
    (match) => match.status === 'pending' && !match.chatUnlocked,
  );
  const activeChats = (matchesQuery.data || []).filter((match) => match.chatUnlocked);

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="Insights" badge="Your activity" tone="good" />

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Overview</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Active chats: {activeChats.length} | Pending unlocks: {pendingLocked.length}
        </Text>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>Pending matches</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          If neither person unlocks within 24 hours, the pending match will expire automatically.
        </Text>
        {pendingLocked.length === 0 ? (
          <Text style={[styles.meta, { color: palette.muted }]}>No pending locked matches.</Text>
        ) : (
          pendingLocked.map((match) => (
            <View key={match._id} style={styles.row}>
              <Text style={{ color: palette.text, fontWeight: '800' }}>{maskedMatchLabel(match)}</Text>
              <Text style={{ color: palette.warning, fontWeight: '700' }}>
                {formatCountdown(match.pendingExpiresAt)}
              </Text>
            </View>
          ))
        )}
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Recommendations</Text>
        <View style={styles.chips}>
          <Chip isDark={isDark}>Complete your profile prompts</Chip>
          <Chip isDark={isDark}>Add at least 3 profile photos</Chip>
          <Chip isDark={isDark}>Unlock pending matches quickly</Chip>
          <Chip isDark={isDark}>Keep verification status active</Chip>
        </View>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>Credit balance</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Unlock credits: {walletQuery.data?.unlockCredits ?? 0}
        </Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Rewind credits: {walletQuery.data?.rewindCredits ?? 0}
        </Text>
      </Card>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '800' },
  meta: { fontSize: 12, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
