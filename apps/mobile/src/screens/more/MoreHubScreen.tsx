import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useAppSession } from '../../app-context';
import { ActionButton, AppShell, Card, TopBar } from '../../ui/primitives';
import { getPalette } from '../../ui/tokens';
import { MoreStackParamList } from './MoreNavigator';

export function MoreHubScreen() {
  const { isDark, session } = useAppSession();
  const palette = getPalette(isDark);
  const navigation =
    useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const isAdmin = session.user.role !== 'user';

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="More" badge="Tools & settings" />

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Account</Text>
        <View style={styles.row}>
          <ActionButton
            isDark={isDark}
            label="Profile"
            onPress={() => navigation.navigate('Profile')}
            compact
          />
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label="Safety"
            onPress={() => navigation.navigate('Safety')}
            compact
          />
        </View>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>
          Activity and billing
        </Text>
        <View style={styles.row}>
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label="Insights"
            onPress={() => navigation.navigate('Insights')}
            compact
          />
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label="Billing"
            onPress={() => navigation.navigate('Billing')}
            compact
          />
        </View>
      </Card>

      {isAdmin ? (
        <Card isDark={isDark}>
          <Text style={[styles.title, { color: palette.text }]}>
            Admin controls
          </Text>
          <View style={styles.row}>
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label="Admin"
              onPress={() => navigation.navigate('Admin')}
              compact
            />
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label="UX Flows"
              onPress={() => navigation.navigate('Flows')}
              compact
            />
          </View>
        </Card>
      ) : null}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 8 },
});

