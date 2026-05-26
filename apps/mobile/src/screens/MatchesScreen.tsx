import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { MatchApi, PaymentsApi, resolveMediaUrl, SafetyApi } from '../api/client';
import { useAppSession } from '../app-context';
import {
  ActionButton,
  AppShell,
  Badge,
  Card,
  ConfirmSheet,
  EmptyState,
  ReportSheet,
  TopBar,
} from '../ui/primitives';
import {
  buildSlots,
  decodeError,
  formatCountdown,
  getPalette,
  haptic,
  maskedMatchLabel,
} from '../ui/tokens';
import { MatchItem } from '../types';

function pendingExpiryPercent(pendingExpiresAt: string) {
  const expires = new Date(pendingExpiresAt).getTime();
  if (Number.isNaN(expires)) return 50;
  const remaining = Math.max(0, expires - Date.now());
  return (remaining / (24 * 60 * 60 * 1000)) * 100;
}

export function MatchesScreen() {
  const { isDark } = useAppSession();
  const navigation = useNavigation<any>();
  const palette = getPalette(isDark);
  const qc = useQueryClient();

  const [unmatchTarget, setUnmatchTarget] = useState<string | null>(null);
  const [blockTarget, setBlockTarget] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ matchId: string; userId: string } | null>(null);

  const matchesQuery = useQuery({ queryKey: ['matches'], queryFn: MatchApi.list });
  const matches = useMemo(() => matchesQuery.data || [], [matchesQuery.data]);
  const recentMatches = useMemo(() => matches.slice(0, 12), [matches]);
  const pendingMatches = useMemo(() => matches.filter((m) => m.status === 'pending' && !m.chatUnlocked), [matches]);
  const activeChats = useMemo(() => matches.filter((m) => m.canChatNow), [matches]);
  const slotData = buildSlots(matches);
  const occupied = slotData.filter((s) => s.state !== 'open').length;

  useFocusEffect(useCallback(() => {
    void qc.invalidateQueries({ queryKey: ['matches'] });
    void qc.invalidateQueries({ queryKey: ['wallet'] });
  }, [qc]));

  const unlockMutation = useMutation({
    mutationFn: ({ matchId, method }: { matchId: string; method: 'credit' }) =>
      MatchApi.unlock(matchId, method),
    onSuccess: async () => {
      haptic.success();
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['wallet'] });
    },
    onError: (e) => Alert.alert('Unlock', decodeError(e, 'Unlock failed')),
  });

  const paymentMutation = useMutation({
    mutationFn: (matchId: string) => PaymentsApi.createMatchUnlockLink({ matchId }),
    onSuccess: async (payment) => {
      if (!payment.paymentUrl) { Alert.alert('Payment', 'Unable to open payment link.'); return; }
      await Linking.openURL(payment.paymentUrl);
      Alert.alert('Payment opened', 'Complete payment and return. Status refreshes automatically.');
    },
    onError: (e) => Alert.alert('Payment', decodeError(e, 'Failed to create payment link')),
  });

  const unmatchMutation = useMutation({
    mutationFn: (matchId: string) => MatchApi.unmatch(matchId),
    onSuccess: async () => {
      haptic.light();
      setUnmatchTarget(null);
      await qc.invalidateQueries({ queryKey: ['matches'] });
    },
    onError: (e) => Alert.alert('Unmatch', decodeError(e, 'Unmatch failed')),
  });

  const blockMutation = useMutation({
    mutationFn: (matchId: string) => MatchApi.block(matchId, 'blocked_from_matches_screen'),
    onSuccess: async () => {
      haptic.medium();
      setBlockTarget(null);
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    },
    onError: (e) => Alert.alert('Block', decodeError(e, 'Unable to block user')),
  });

  const reportMutation = useMutation({
    mutationFn: ({ matchId, targetUserId, reason }: { matchId: string; targetUserId: string; reason: string }) =>
      SafetyApi.report({ targetUserId, matchId, source: 'match', reasonCategory: reason as any, detail: 'Reported from matches.' }),
    onSuccess: () => { setReportTarget(null); Alert.alert('Reported', 'Sent for moderation review.'); },
    onError: (e) => Alert.alert('Report', decodeError(e, 'Unable to report')),
  });

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="Matches" badge={`${occupied}/3 slots`} tone={occupied >= 3 ? 'warn' : 'good'} />

      {/* Slot visualizer */}
      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Match slots</Text>
        <View style={styles.slotRow}>
          {slotData.map((slot, idx) => (
            <View
              key={idx}
              style={[
                styles.slotCell,
                {
                  backgroundColor: slot.state === 'paid'
                    ? isDark ? 'rgba(59,163,123,0.22)' : 'rgba(47,154,114,0.15)'
                    : slot.state === 'live'
                      ? isDark ? 'rgba(135,156,68,0.25)' : 'rgba(127,152,64,0.18)'
                      : isDark ? '#112019' : '#FFFFFF',
                  borderColor: slot.state === 'paid'
                    ? isDark ? '#3BA37B' : '#B8DCCB'
                    : slot.state === 'live'
                      ? isDark ? 'rgba(135,156,68,0.45)' : 'rgba(127,152,64,0.4)'
                      : isDark ? '#315244' : '#CEE4DF',
                },
              ]}
            >
              <Ionicons
                name={slot.state === 'paid' ? 'chatbubble' : slot.state === 'live' ? 'heart' : 'add'}
                size={16}
                color={slot.state === 'open' ? palette.muted : slot.state === 'paid' ? '#3BA37B' : '#879C44'}
              />
              <Text style={{ color: palette.text, fontSize: 11, fontWeight: '800', marginTop: 4 }}>{slot.label}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.meta, { color: palette.muted }]}>Pending matches expire in 24 hours if neither person unlocks.</Text>
      </Card>

      {/* Stats */}
      <Card isDark={isDark} soft>
        <View style={styles.statsRow}>
          <View style={[styles.statCell, { borderColor: palette.line }]}>
            <Text style={[styles.statValue, { color: palette.text }]}>{pendingMatches.length}</Text>
            <Text style={[styles.statLabel, { color: palette.muted }]}>Pending</Text>
          </View>
          <View style={[styles.statCell, { borderColor: palette.line }]}>
            <Text style={[styles.statValue, { color: palette.text }]}>{activeChats.length}</Text>
            <Text style={[styles.statLabel, { color: palette.muted }]}>Chat ready</Text>
          </View>
          <View style={[styles.statCell, { borderColor: palette.line }]}>
            <Text style={[styles.statValue, { color: palette.text }]}>{3 - occupied}</Text>
            <Text style={[styles.statLabel, { color: palette.muted }]}>Open slots</Text>
          </View>
        </View>
      </Card>

      {/* Avatar rail */}
      {recentMatches.length > 0 ? (
        <Card isDark={isDark} soft>
          <Text style={[styles.title, { color: palette.text }]}>Recent</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.avatarRail}>
            {recentMatches.map((match) => {
              const avatar = resolveMediaUrl(match.counterparty.photoUrl || '');
              return (
                <Pressable
                  key={match._id}
                  onPress={() => { haptic.light(); navigation.navigate('Chat', { matchId: match._id }); }}
                  style={styles.avatarChip}
                >
                  <View style={styles.avatarWrap}>
                    {avatar ? (
                      <Image source={{ uri: avatar }} style={styles.avatar} />
                    ) : (
                      <View style={[styles.avatar, styles.avatarFallback]}>
                        <Text style={styles.avatarFallbackText}>{match.counterparty.displayName?.slice(0, 1) || 'Z'}</Text>
                      </View>
                    )}
                    <View style={[styles.avatarDot, { backgroundColor: match.chatUnlocked ? '#3BA37B' : '#879C44' }]} />
                  </View>
                  <Text style={[styles.avatarName, { color: palette.text }]} numberOfLines={1}>
                    {match.counterparty.displayName || maskedMatchLabel(match)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </Card>
      ) : null}

      {/* Empty state */}
      {matches.length === 0 ? (
        <Card isDark={isDark} soft>
          <EmptyState
            isDark={isDark}
            icon="heart-outline"
            title="No matches yet"
            subtitle="Keep swiping to discover compatible profiles. Matches appear here."
          />
        </Card>
      ) : null}

      {/* Match cards */}
      {matches.map((match) => (
        <MatchCard
          key={match._id}
          match={match}
          isDark={isDark}
          palette={palette}
          onOpenChat={() => { haptic.light(); navigation.navigate('Chat', { matchId: match._id }); }}
          onPay={() => paymentMutation.mutate(match._id)}
          onCredit={() => unlockMutation.mutate({ matchId: match._id, method: 'credit' })}
          onRefresh={() => qc.invalidateQueries({ queryKey: ['matches'] })}
          onUnmatch={() => setUnmatchTarget(match._id)}
          onBlock={() => setBlockTarget(match._id)}
          onReport={() => setReportTarget({ matchId: match._id, userId: match.counterparty.userId })}
          payPending={paymentMutation.isPending}
          creditPending={unlockMutation.isPending}
        />
      ))}

      {/* Confirm sheets */}
      <ConfirmSheet
        isDark={isDark}
        visible={Boolean(unmatchTarget)}
        title="Unmatch and free slot?"
        message="This will remove the match and free up one of your 3 slots."
        confirmLabel="Unmatch"
        onConfirm={() => unmatchTarget && unmatchMutation.mutate(unmatchTarget)}
        onCancel={() => setUnmatchTarget(null)}
        danger
      />
      <ConfirmSheet
        isDark={isDark}
        visible={Boolean(blockTarget)}
        title="Block this user?"
        message="They'll be removed from your matches and won't appear in discover."
        confirmLabel="Block"
        onConfirm={() => blockTarget && blockMutation.mutate(blockTarget)}
        onCancel={() => setBlockTarget(null)}
        danger
      />
      <ReportSheet
        isDark={isDark}
        visible={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        onReport={(reason) => reportTarget && reportMutation.mutate({ ...reportTarget, reason })}
        isPending={reportMutation.isPending}
      />
    </AppShell>
  );
}

function MatchCard({
  match, isDark, palette,
  onOpenChat, onPay, onCredit, onRefresh, onUnmatch, onBlock, onReport,
  payPending, creditPending,
}: {
  match: MatchItem;
  isDark: boolean;
  palette: any;
  onOpenChat: () => void;
  onPay: () => void;
  onCredit: () => void;
  onRefresh: () => void;
  onUnmatch: () => void;
  onBlock: () => void;
  onReport: () => void;
  payPending: boolean;
  creditPending: boolean;
}) {
  const avatar = resolveMediaUrl(match.counterparty.photoUrl || '');
  const isExpiredOrUnmatched = match.status === 'expired' || match.status === 'unmatched';

  return (
    <Card isDark={isDark} style={{ opacity: isExpiredOrUnmatched ? 0.6 : 1 }}>
      <View style={styles.matchHead}>
        <View style={styles.matchAvatarWrap}>
          {avatar ? (
            <Image source={{ uri: avatar }} style={styles.matchAvatar} />
          ) : (
            <View style={[styles.matchAvatar, styles.avatarFallback]}>
              <Text style={styles.avatarFallbackText}>{match.counterparty.displayName?.slice(0, 1) || 'Z'}</Text>
            </View>
          )}
          <View style={[styles.matchStatusDot, { backgroundColor: match.chatUnlocked ? '#3BA37B' : '#879C44' }]} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: palette.text }]}>{maskedMatchLabel(match)}</Text>
          <Text style={[styles.meta, { color: palette.muted }]}>
            {match.counterparty.city || 'Location unavailable'}
            {typeof match.counterparty.age === 'number' ? ` · ${match.counterparty.age}` : ''}
          </Text>
          {!isExpiredOrUnmatched ? (
            <Text style={[styles.meta, { color: palette.warning }]}>
              {formatCountdown(match.pendingExpiresAt)}
            </Text>
          ) : (
            <Text style={[styles.meta, { color: palette.muted }]}>{match.status}</Text>
          )}
          {match.status === 'pending' && !match.chatUnlocked ? (
            <View style={styles.expiryTrack}>
              <View style={[styles.expiryFill, { width: `${Math.max(4, Math.min(100, pendingExpiryPercent(match.pendingExpiresAt)))}%`, backgroundColor: '#879C44' }]} />
            </View>
          ) : null}
        </View>
        <Badge isDark={isDark} tone={match.chatUnlocked ? 'good' : isExpiredOrUnmatched ? 'warn' : 'default'}>
          {match.chatUnlocked ? 'Live' : isExpiredOrUnmatched ? match.status : 'Locked'}
        </Badge>
      </View>

      {!match.chatUnlocked && !isExpiredOrUnmatched ? (
        <View style={styles.row}>
          <ActionButton isDark={isDark} label={payPending ? '...' : 'Pay ₹20'} onPress={onPay} compact disabled={payPending} icon="card-outline" />
          <ActionButton isDark={isDark} variant="secondary" label={creditPending ? '...' : '1 credit'} onPress={onCredit} compact disabled={creditPending} icon="star-outline" />
        </View>
      ) : null}

      {!match.chatUnlocked && !isExpiredOrUnmatched ? (
        <ActionButton isDark={isDark} variant="ghost" label="Refresh status" onPress={onRefresh} icon="refresh-outline" />
      ) : null}

      {match.canChatNow && !match.chatUnlocked ? (
        <Text style={[styles.meta, { color: palette.muted }]}>Free messages left: {match.freeMessagesRemaining}</Text>
      ) : null}

      {match.canChatNow ? (
        <ActionButton isDark={isDark} variant="secondary" label="Open chat" onPress={onOpenChat} icon="chatbubble-outline" />
      ) : null}

      <View style={styles.row}>
        <ActionButton isDark={isDark} variant="ghost" label="Unmatch" onPress={onUnmatch} compact />
        <ActionButton isDark={isDark} variant="ghost" label="Report" onPress={onReport} compact />
        <ActionButton isDark={isDark} variant="danger" label="Block" onPress={onBlock} compact />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  meta: { fontSize: 14, fontWeight: '600' },
  slotRow: { flexDirection: 'row', gap: 8 },
  slotCell: { flex: 1, borderRadius: 14, borderWidth: 1, paddingVertical: 12, alignItems: 'center', gap: 2 },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCell: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  statValue: { fontSize: 22, fontWeight: '900' },
  statLabel: { fontSize: 11, fontWeight: '700' },
  avatarRail: { flexDirection: 'row', gap: 10, paddingTop: 4 },
  avatarChip: { width: 72, alignItems: 'center', gap: 5 },
  avatarWrap: { position: 'relative' },
  avatar: { width: 56, height: 56, borderRadius: 28 },
  avatarFallback: { backgroundColor: '#244235', alignItems: 'center', justifyContent: 'center' },
  avatarFallbackText: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  avatarDot: { position: 'absolute', right: 1, bottom: 1, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#FFFFFF' },
  avatarName: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  matchHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  matchAvatarWrap: { position: 'relative' },
  matchAvatar: { width: 52, height: 52, borderRadius: 26 },
  matchStatusDot: { position: 'absolute', right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#FFFFFF' },
  expiryTrack: { marginTop: 6, width: '100%', height: 4, borderRadius: 99, backgroundColor: 'rgba(255,138,116,0.2)', overflow: 'hidden' },
  expiryFill: { height: '100%', borderRadius: 99 },
  row: { flexDirection: 'row', gap: 8 },
});
