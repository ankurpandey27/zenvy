import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';

import { BillingApi, MatchApi } from '../api/client';
import { useAppSession } from '../app-context';
import { AppShell, Card, Chip, EmptyState, TopBar } from '../ui/primitives';
import { formatCountdown, getPalette, maskedMatchLabel } from '../ui/tokens';

export function GrowthScreen() {
  const { isDark } = useAppSession();
  const palette = getPalette(isDark);

  const matchesQuery = useQuery({ queryKey: ['matches'], queryFn: MatchApi.list });
  const walletQuery = useQuery({ queryKey: ['wallet'], queryFn: BillingApi.wallet });
  const pendingLocked = (matchesQuery.data || []).filter((m) => m.status === 'pending' && !m.chatUnlocked);
  const activeChats = (matchesQuery.data || []).filter((m) => m.chatUnlocked);

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="Insights" badge="Your activity" tone="good" />

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Overview</Text>
        <View style={styles.statsRow}>
          <View style={[styles.statCell, { borderColor: palette.line }]}>
            <Text style={[styles.statValue, { color: palette.text }]}>{activeChats.length}</Text>
            <Text style={[styles.statLabel, { color: palette.muted }]}>Active chats</Text>
          </View>
          <View style={[styles.statCell, { borderColor: palette.line }]}>
            <Text style={[styles.statValue, { color: palette.text }]}>{pendingLocked.length}</Text>
            <Text style={[styles.statLabel, { color: palette.muted }]}>Pending unlock</Text>
          </View>
          <View style={[styles.statCell, { borderColor: palette.line }]}>
            <Text style={[styles.statValue, { color: palette.text }]}>{walletQuery.data?.unlockCredits ?? 0}</Text>
            <Text style={[styles.statLabel, { color: palette.muted }]}>Credits</Text>
          </View>
        </View>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>Pending matches</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Unlock within 24 hours or the match expires automatically.
        </Text>
        {pendingLocked.length === 0 ? (
          <EmptyState isDark={isDark} icon="hourglass-outline" title="No pending matches" subtitle="All clear — nothing waiting to be unlocked." />
        ) : (
          pendingLocked.map((match) => (
            <View key={match._id} style={styles.pendingRow}>
              <Text style={{ color: palette.text, fontWeight: '800', fontSize: 15 }}>{maskedMatchLabel(match)}</Text>
              <View style={styles.expiryBadge}>
                <Ionicons name="time-outline" size={12} color={palette.warning} />
                <Text style={{ color: palette.warning, fontWeight: '700', fontSize: 13 }}>
                  {formatCountdown(match.pendingExpiresAt)}
                </Text>
              </View>
            </View>
          ))
        )}
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Tips to improve matches</Text>
        <View style={styles.chips}>
          <Chip isDark={isDark}>Complete your profile prompts</Chip>
          <Chip isDark={isDark}>Add at least 3 clear photos</Chip>
          <Chip isDark={isDark}>Unlock pending matches quickly</Chip>
          <Chip isDark={isDark}>Keep verification active</Chip>
        </View>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>Credit balance</Text>
        <View style={styles.creditsRow}>
          <View style={[styles.creditCell, { borderColor: palette.line }]}>
            <Ionicons name="star" size={20} color={palette.accent2} />
            <Text style={[styles.statValue, { color: palette.text }]}>{walletQuery.data?.unlockCredits ?? 0}</Text>
            <Text style={[styles.statLabel, { color: palette.muted }]}>Unlock</Text>
          </View>
          <View style={[styles.creditCell, { borderColor: palette.line }]}>
            <Ionicons name="refresh" size={20} color={palette.accent3} />
            <Text style={[styles.statValue, { color: palette.text }]}>{walletQuery.data?.rewindCredits ?? 0}</Text>
            <Text style={[styles.statLabel, { color: palette.muted }]}>Rewind</Text>
          </View>
        </View>
      </Card>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  meta: { fontSize: 14, fontWeight: '600' },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCell: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '900' },
  statLabel: { fontSize: 11, fontWeight: '700' },
  pendingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  expiryBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  creditsRow: { flexDirection: 'row', gap: 10 },
  creditCell: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center', gap: 4 },
});
