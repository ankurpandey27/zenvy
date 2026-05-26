import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ProfileApi, SafetyApi } from '../api/client';
import { useAppSession } from '../app-context';
import { ActionButton, AppShell, Badge, Card, ConfirmSheet, EmptyState, TopBar } from '../ui/primitives';
import { decodeError, getPalette, haptic } from '../ui/tokens';

export function SafetyScreen() {
  const { isDark, session, saveSession } = useAppSession();
  const palette = getPalette(isDark);
  const qc = useQueryClient();
  const [unblockTarget, setUnblockTarget] = useState<string | null>(null);

  const blockedQuery = useQuery({ queryKey: ['blocked-users'], queryFn: SafetyApi.blocked });
  const reportsQuery = useQuery({ queryKey: ['my-reports'], queryFn: SafetyApi.reports });

  const unblockMutation = useMutation({
    mutationFn: (userId: string) => SafetyApi.unblockUser(userId),
    onSuccess: async () => {
      haptic.light();
      setUnblockTarget(null);
      await qc.invalidateQueries({ queryKey: ['blocked-users'] });
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    },
    onError: (e) => Alert.alert('Safety', decodeError(e, 'Unable to unblock user')),
  });

  const verifyDemo = async () => {
    try {
      haptic.medium();
      await ProfileApi.verifyDemo();
      await saveSession({ ...session, user: { ...session.user, verified: true } });
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
    } catch (e) {
      Alert.alert('Verification', decodeError(e, 'Verification failed'));
    }
  };

  return (
    <AppShell isDark={isDark}>
      <TopBar
        isDark={isDark}
        title="Trust & Safety"
        badge={session.user.verified ? 'Verified' : 'Pending'}
        tone={session.user.verified ? 'good' : 'warn'}
      />

      {/* Verification */}
      <Card isDark={isDark}>
        <View style={styles.verifyRow}>
          <View style={[styles.verifyIcon, { backgroundColor: session.user.verified ? (isDark ? 'rgba(59,163,123,0.2)' : 'rgba(47,154,114,0.12)') : (isDark ? 'rgba(211,175,89,0.2)' : 'rgba(207,166,74,0.12)') }]}>
            <Ionicons name={session.user.verified ? 'shield-checkmark' : 'shield-outline'} size={28} color={session.user.verified ? palette.success : palette.warning} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: palette.text }]}>
              {session.user.verified ? 'Verified member' : 'Verification required'}
            </Text>
            <Text style={[styles.meta, { color: palette.muted }]}>
              {session.user.verified
                ? 'Your profile is verified. Discover is unlocked.'
                : 'Complete verification to access discover and be seen by others.'}
            </Text>
          </View>
        </View>
        {!session.user.verified ? (
          <ActionButton isDark={isDark} label="Start verification" onPress={verifyDemo} icon="shield-checkmark-outline" />
        ) : null}
      </Card>

      {/* Blocked members */}
      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>Blocked members</Text>
        {(blockedQuery.data || []).length === 0 ? (
          <EmptyState isDark={isDark} icon="person-remove-outline" title="No blocked members" subtitle="Users you block from discover, matches, or chat appear here." />
        ) : (
          (blockedQuery.data || []).map((item) => (
            <View key={item.blockedUserId} style={[styles.row, { borderColor: palette.line }]}>
              <View style={[styles.rowIcon, { backgroundColor: isDark ? 'rgba(201,110,102,0.15)' : 'rgba(199,94,86,0.08)' }]}>
                <Ionicons name="person-remove-outline" size={18} color={palette.danger} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.itemTitle, { color: palette.text }]}>{item.user?.email || item.blockedUserId}</Text>
                <Text style={[styles.meta, { color: palette.muted }]}>Source: {item.source}</Text>
              </View>
              <ActionButton isDark={isDark} variant="ghost" label="Unblock" onPress={() => setUnblockTarget(item.blockedUserId)} compact disabled={unblockMutation.isPending} />
            </View>
          ))
        )}
      </Card>

      {/* Reports */}
      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Reports submitted</Text>
        {(reportsQuery.data || []).length === 0 ? (
          <EmptyState isDark={isDark} icon="flag-outline" title="No reports yet" subtitle="Use report controls from discover, matches, or chat if something feels unsafe." />
        ) : (
          (reportsQuery.data || []).map((report) => (
            <View key={report._id} style={[styles.row, { borderColor: palette.line }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.itemTitle, { color: palette.text }]}>
                  {report.reasonCategory.replace(/_/g, ' ')}
                </Text>
                <Text style={[styles.meta, { color: palette.muted }]}>
                  {report.targetUser?.email || report.targetUserId} · {report.source}
                </Text>
                {report.adminNote ? (
                  <Text style={[styles.meta, { color: palette.muted }]}>Note: {report.adminNote}</Text>
                ) : null}
              </View>
              <Badge isDark={isDark} tone={report.status === 'resolved' ? 'good' : report.status === 'reviewing' ? 'hot' : 'warn'}>
                {report.status}
              </Badge>
            </View>
          ))
        )}
      </Card>

      <ConfirmSheet
        isDark={isDark}
        visible={Boolean(unblockTarget)}
        title="Unblock this user?"
        message="They may appear in your discover feed again."
        confirmLabel="Unblock"
        onConfirm={() => unblockTarget && unblockMutation.mutate(unblockTarget)}
        onCancel={() => setUnblockTarget(null)}
      />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  itemTitle: { fontSize: 15, fontWeight: '800' },
  meta: { fontSize: 14, fontWeight: '600' },
  verifyRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  verifyIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  row: { borderWidth: 1, borderRadius: 14, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'center' },
  rowIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
