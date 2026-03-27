import React, { useCallback, useMemo } from 'react';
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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { MatchApi, PaymentsApi, resolveMediaUrl, SafetyApi } from '../api/client';
import { useAppSession } from '../app-context';
import { ActionButton, AppShell, Badge, Card, TopBar } from '../ui/primitives';
import {
  buildSlots,
  decodeError,
  formatCountdown,
  getPalette,
  maskedMatchLabel,
} from '../ui/tokens';

export function MatchesScreen() {
  const { isDark } = useAppSession();
  const navigation = useNavigation<any>();
  const palette = getPalette(isDark);
  const qc = useQueryClient();

  const matchesQuery = useQuery({ queryKey: ['matches'], queryFn: MatchApi.list });
  const matches = useMemo(() => matchesQuery.data || [], [matchesQuery.data]);
  const recentMatches = useMemo(() => matches.slice(0, 12), [matches]);
  const pendingMatches = useMemo(
    () => matches.filter((match) => match.status === 'pending' && !match.chatUnlocked),
    [matches],
  );
  const activeChats = useMemo(
    () => matches.filter((match) => match.canChatNow),
    [matches],
  );
  const slotData = buildSlots(matches);
  const occupied = slotData.filter((slot) => slot.state !== 'open').length;

  useFocusEffect(
    useCallback(() => {
      void qc.invalidateQueries({ queryKey: ['matches'] });
      void qc.invalidateQueries({ queryKey: ['wallet'] });
    }, [qc]),
  );

  const unlockMutation = useMutation({
    mutationFn: ({ matchId, method }: { matchId: string; method: 'credit' }) =>
      MatchApi.unlock(matchId, method),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['wallet'] });
    },
    onError: (error) => Alert.alert('Unlock', decodeError(error, 'Unlock failed')),
  });

  const paymentMutation = useMutation({
    mutationFn: (matchId: string) =>
      PaymentsApi.createMatchUnlockLink({
        matchId,
      }),
    onSuccess: async (payment) => {
      if (!payment.paymentUrl) {
        Alert.alert('Payment', 'Unable to open payment link. Please try again.');
        return;
      }
      await Linking.openURL(payment.paymentUrl);
      Alert.alert(
        'Payment link opened',
        'Complete payment and return to Zenvy. Unlock status will refresh after webhook confirmation.',
      );
    },
    onError: (error) =>
      Alert.alert('Payment', decodeError(error, 'Failed to create payment link')),
  });

  const unmatchMutation = useMutation({
    mutationFn: (matchId: string) => MatchApi.unmatch(matchId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['matches'] });
    },
    onError: (error) => Alert.alert('Unmatch', decodeError(error, 'Unmatch failed')),
  });

  const blockMutation = useMutation({
    mutationFn: (matchId: string) => MatchApi.block(matchId, 'blocked_from_matches_screen'),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      Alert.alert('Blocked', 'User blocked and removed from your matches.');
    },
    onError: (error) => Alert.alert('Block', decodeError(error, 'Unable to block user')),
  });

  const reportMutation = useMutation({
    mutationFn: ({ matchId, targetUserId }: { matchId: string; targetUserId: string }) =>
      SafetyApi.report({
        targetUserId,
        matchId,
        source: 'match',
        reasonCategory: 'harassment',
        detail: 'Reported from matches list.',
      }),
    onSuccess: () => Alert.alert('Reported', 'The match has been reported for moderator review.'),
    onError: (error) => Alert.alert('Report', decodeError(error, 'Unable to report match')),
  });

  return (
    <AppShell isDark={isDark}>
      <TopBar
        isDark={isDark}
        title="Matches"
        badge={`${occupied}/3 occupied`}
        tone={occupied >= 3 ? 'warn' : 'good'}
      />

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Active match slots</Text>
        <View style={styles.slotRow}>
          {slotData.map((slot, idx) => (
            <View
              key={`${slot.label}-${idx}`}
              style={[
                styles.slotCell,
                {
                  backgroundColor:
                    slot.state === 'paid'
                      ? isDark
                        ? 'rgba(59,163,123,0.22)'
                        : 'rgba(47,154,114,0.15)'
                      : slot.state === 'live'
                        ? isDark
                          ? 'rgba(135,156,68,0.25)'
                          : 'rgba(127,152,64,0.18)'
                        : isDark
                          ? '#112019'
                          : '#FFFFFF',
                  borderColor:
                    slot.state === 'paid'
                      ? isDark
                        ? '#3BA37B'
                        : '#B8DCCB'
                      : slot.state === 'live'
                        ? isDark
                          ? 'rgba(135,156,68,0.45)'
                          : 'rgba(127,152,64,0.4)'
                        : isDark
                          ? '#315244'
                          : '#CEE4DF',
                },
              ]}
            >
              <Text style={{ color: palette.text, fontSize: 11, fontWeight: '800' }}>{slot.label}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Pending unpaid matches auto-expire in 24 hours.
        </Text>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>Match health</Text>
        <View style={styles.healthRow}>
          <View style={styles.healthStat}>
            <Text style={[styles.healthValue, { color: palette.text }]}>{pendingMatches.length}</Text>
            <Text style={[styles.healthLabel, { color: palette.muted }]}>Pending unlock</Text>
          </View>
          <View style={styles.healthStat}>
            <Text style={[styles.healthValue, { color: palette.text }]}>{activeChats.length}</Text>
            <Text style={[styles.healthLabel, { color: palette.muted }]}>Chat ready</Text>
          </View>
          <View style={styles.healthStat}>
            <Text style={[styles.healthValue, { color: palette.text }]}>{3 - occupied}</Text>
            <Text style={[styles.healthLabel, { color: palette.muted }]}>Open slots</Text>
          </View>
        </View>
      </Card>

      {recentMatches.length ? (
        <Card isDark={isDark} soft>
          <Text style={[styles.title, { color: palette.text }]}>Your likes and matches</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.avatarRail}
          >
            {recentMatches.map((match) => {
              const avatar = resolveMediaUrl(match.counterparty.photoUrl || '');
              return (
                <Pressable
                  key={`rail-${match._id}`}
                  onPress={() => navigation.navigate('Chat', { matchId: match._id })}
                  style={styles.avatarChip}
                >
                  <View style={styles.avatarWrap}>
                    {avatar ? (
                      <Image source={{ uri: avatar }} style={styles.avatar} />
                    ) : (
                      <View style={[styles.avatar, styles.avatarFallback]}>
                        <Text style={styles.avatarFallbackText}>
                          {match.counterparty.displayName?.slice(0, 1) || 'Z'}
                        </Text>
                      </View>
                    )}
                    <View
                      style={[
                        styles.avatarDot,
                        {
                          backgroundColor: match.chatUnlocked ? '#3BA37B' : '#879C44',
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.avatarName, { color: palette.text }]}>
                    {match.counterparty.displayName || maskedMatchLabel(match)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </Card>
      ) : null}

      {matches.length === 0 ? (
        <Card isDark={isDark} soft>
          <Text style={[styles.meta, { color: palette.muted }]}>No matches yet. Keep swiping to discover compatible profiles.</Text>
        </Card>
      ) : null}

      {matches.map((match) => (
        <Card key={match._id} isDark={isDark}>
          <View style={styles.head}>
            <View style={styles.headAvatarWrap}>
              {resolveMediaUrl(match.counterparty.photoUrl || '') ? (
                <Image
                  source={{ uri: resolveMediaUrl(match.counterparty.photoUrl || '') }}
                  style={styles.headAvatar}
                />
              ) : (
                <View style={[styles.headAvatar, styles.avatarFallback]}>
                  <Text style={styles.avatarFallbackText}>
                    {match.counterparty.displayName?.slice(0, 1) || 'Z'}
                  </Text>
                </View>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.text }]}>{maskedMatchLabel(match)}</Text>
              <Text style={[styles.meta, { color: palette.muted }]}>
                {match.counterparty.city || 'Location unavailable'}
                {typeof match.counterparty.age === 'number' ? ` - ${match.counterparty.age}` : ''}
              </Text>
              <Text style={[styles.meta, { color: palette.muted }]}>
                Status: {match.status} | Pending expiry: {formatCountdown(match.pendingExpiresAt)}
              </Text>
              {match.status === 'pending' && !match.chatUnlocked ? (
                <View style={styles.expiryTrack}>
                  <View
                    style={[
                      styles.expiryFill,
                      {
                        width: `${Math.max(
                          6,
                          Math.min(100, pendingExpiryPercent(match.pendingExpiresAt)),
                        )}%`,
                        backgroundColor: '#879C44',
                      },
                    ]}
                  />
                </View>
              ) : null}
            </View>
            <Badge isDark={isDark} tone={match.chatUnlocked ? 'good' : 'warn'}>
              {match.chatUnlocked ? 'Live' : 'Locked'}
            </Badge>
          </View>

          {!match.chatUnlocked &&
          match.status !== 'expired' &&
          match.status !== 'unmatched' ? (
            <View style={styles.row}>
              <ActionButton
                isDark={isDark}
                label="Pay INR 20"
                onPress={() => paymentMutation.mutate(match._id)}
                compact
              />
              <ActionButton
                isDark={isDark}
                variant="secondary"
                label="Use 1 credit"
                onPress={() => unlockMutation.mutate({ matchId: match._id, method: 'credit' })}
                compact
              />
            </View>
          ) : null}

          {!match.chatUnlocked &&
          match.status !== 'expired' &&
          match.status !== 'unmatched' ? (
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label="Refresh unlock status"
              onPress={() => qc.invalidateQueries({ queryKey: ['matches'] })}
            />
          ) : null}

          {match.canChatNow && !match.chatUnlocked ? (
            <Text style={[styles.meta, { color: palette.muted }]}>Free starter messages left: {match.freeMessagesRemaining}</Text>
          ) : null}

          {match.canChatNow ? (
            <ActionButton
              isDark={isDark}
              variant="secondary"
              label="Open chat"
              onPress={() => navigation.navigate('Chat', { matchId: match._id })}
            />
          ) : null}

          <View style={styles.row}>
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label="Unmatch and free slot"
              onPress={() => unmatchMutation.mutate(match._id)}
              compact
            />
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label={reportMutation.isPending ? 'Reporting...' : 'Report'}
              onPress={() =>
                reportMutation.mutate({
                  matchId: match._id,
                  targetUserId: match.counterparty.userId,
                })
              }
              compact
              disabled={reportMutation.isPending}
            />
            <ActionButton
              isDark={isDark}
              variant="danger"
              label="Block"
              onPress={() => blockMutation.mutate(match._id)}
              compact
            />
          </View>

        </Card>
      ))}
    </AppShell>
  );
}

function pendingExpiryPercent(pendingExpiresAt: string) {
  const expires = new Date(pendingExpiresAt).getTime();
  if (Number.isNaN(expires)) return 50;
  const remaining = Math.max(0, expires - Date.now());
  const total = 24 * 60 * 60 * 1000;
  return (remaining / total) * 100;
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  meta: { fontSize: 14, fontWeight: '600' },
  healthRow: { flexDirection: 'row', gap: 10 },
  healthStat: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#2D4861',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(16,28,47,0.15)',
  },
  healthValue: { fontSize: 20, fontWeight: '900' },
  healthLabel: { fontSize: 11, fontWeight: '700' },
  avatarRail: { flexDirection: 'row', gap: 10, paddingTop: 6 },
  avatarChip: { width: 80, alignItems: 'center', gap: 6 },
  avatarWrap: { position: 'relative' },
  avatar: { width: 58, height: 58, borderRadius: 29 },
  avatarFallback: {
    backgroundColor: '#244235',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  avatarDot: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarName: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  slotRow: { flexDirection: 'row', gap: 8 },
  slotCell: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headAvatarWrap: { width: 56, alignItems: 'center' },
  headAvatar: { width: 50, height: 50, borderRadius: 25 },
  expiryTrack: {
    marginTop: 6,
    width: '100%',
    height: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(255,138,116,0.25)',
    overflow: 'hidden',
  },
  expiryFill: { height: '100%', borderRadius: 99 },
  row: { flexDirection: 'row', gap: 8 },
});
