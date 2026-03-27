import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ProfileApi, SafetyApi } from '../api/client';
import { useAppSession } from '../app-context';
import { ActionButton, AppShell, Badge, Card, TopBar } from '../ui/primitives';
import { decodeError, getPalette } from '../ui/tokens';

export function SafetyScreen() {
  const { isDark, session, saveSession } = useAppSession();
  const palette = getPalette(isDark);
  const qc = useQueryClient();

  const blockedQuery = useQuery({
    queryKey: ['blocked-users'],
    queryFn: SafetyApi.blocked,
  });
  const reportsQuery = useQuery({
    queryKey: ['my-reports'],
    queryFn: SafetyApi.reports,
  });

  const unblockMutation = useMutation({
    mutationFn: (userId: string) => SafetyApi.unblockUser(userId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['blocked-users'] });
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    },
    onError: (error) => Alert.alert('Safety', decodeError(error, 'Unable to unblock user')),
  });

  const verifyDemo = async () => {
    try {
      await ProfileApi.verifyDemo();
      await saveSession({
        ...session,
        user: { ...session.user, verified: true },
      });
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
    } catch (error) {
      Alert.alert('Verification', decodeError(error, 'Verification failed'));
    }
  };

  return (
    <AppShell isDark={isDark}>
      <TopBar
        isDark={isDark}
        title="Trust and Safety"
        badge={session.user.verified ? 'Verified' : 'Pending'}
        tone={session.user.verified ? 'good' : 'warn'}
      />

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Progressive verification</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Verification is required before discover and protects the platform from fake profiles.
        </Text>
        <ActionButton
          isDark={isDark}
          label={session.user.verified ? 'Verification complete' : 'Start verification'}
          onPress={verifyDemo}
          disabled={session.user.verified}
        />
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>Blocked members</Text>
        {(blockedQuery.data || []).length === 0 ? (
          <Text style={[styles.meta, { color: palette.muted }]}>
            No blocked members yet.
          </Text>
        ) : (
          (blockedQuery.data || []).map((item) => (
            <View key={item.blockedUserId} style={[styles.row, { borderColor: palette.line }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.itemTitle, { color: palette.text }]}>
                  {item.user?.email || item.blockedUserId}
                </Text>
                <Text style={[styles.meta, { color: palette.muted }]}>
                  Source: {item.source} {item.reason ? `| ${item.reason}` : ''}
                </Text>
              </View>
              <ActionButton
                isDark={isDark}
                variant="ghost"
                label="Unblock"
                onPress={() => unblockMutation.mutate(item.blockedUserId)}
                compact
                disabled={unblockMutation.isPending}
              />
            </View>
          ))
        )}
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Reports you submitted</Text>
        {(reportsQuery.data || []).length === 0 ? (
          <Text style={[styles.meta, { color: palette.muted }]}>
            No reports yet. Use report controls from discover, matches, or chat if something feels unsafe.
          </Text>
        ) : (
          (reportsQuery.data || []).map((report) => (
            <View key={report._id} style={[styles.row, { borderColor: palette.line }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.itemTitle, { color: palette.text }]}>
                  {report.reasonCategory.replace(/_/g, ' ')}
                </Text>
                <Text style={[styles.meta, { color: palette.muted }]}>
                  {report.targetUser?.email || report.targetUserId} | {report.source}
                </Text>
                {report.adminNote ? (
                  <Text style={[styles.meta, { color: palette.muted }]}>
                    Admin note: {report.adminNote}
                  </Text>
                ) : null}
              </View>
              <Badge isDark={isDark} tone={report.status === 'resolved' ? 'good' : 'warn'}>
                {report.status}
              </Badge>
            </View>
          ))
        )}
      </Card>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '800' },
  itemTitle: { fontSize: 14, fontWeight: '800' },
  meta: { fontSize: 12, fontWeight: '600' },
  row: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
});
