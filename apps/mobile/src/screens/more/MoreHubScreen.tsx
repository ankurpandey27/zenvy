import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';

import { ProfileApi, resolveMediaUrl } from '../../api/client';
import { useAppSession } from '../../app-context';
import { AppShell, Badge, TopBar } from '../../ui/primitives';
import { getPalette, haptic } from '../../ui/tokens';
import { MoreStackParamList } from './MoreNavigator';

type NavItem = {
  label: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  screen: keyof MoreStackParamList;
};

const NAV_ITEMS: NavItem[] = [
  { label: 'Profile', subtitle: 'Edit your profile and photos', icon: 'person-outline', screen: 'Profile' },
  { label: 'Safety', subtitle: 'Verification, blocks, reports', icon: 'shield-outline', screen: 'Safety' },
  { label: 'Insights', subtitle: 'Match activity and stats', icon: 'bar-chart-outline', screen: 'Insights' },
  { label: 'Wallet', subtitle: 'Credits, plans, billing', icon: 'wallet-outline', screen: 'Billing' },
];

// ─── Profile summary hero card ────────────────────────────────────────────────
function ProfileSummary({ isDark }: { isDark: boolean }) {
  const { session } = useAppSession();
  const palette = getPalette(isDark);
  const profileQuery = useQuery({ queryKey: ['profile-me'], queryFn: ProfileApi.me });
  const profile = profileQuery.data;

  const avatar = resolveMediaUrl(profile?.photos?.[0] || '');
  const completeness = profile?.profileCompleteness ?? 0;
  const name = profile?.displayName || session.user.email.split('@')[0];
  const city = profile?.city;
  const verified = session.user.verified;

  return (
    <LinearGradient
      colors={
        isDark
          ? ['rgba(135,156,68,0.22)', 'rgba(47,138,105,0.18)', 'rgba(99,178,151,0.14)']
          : ['rgba(127,152,64,0.14)', 'rgba(42,122,93,0.12)', 'rgba(95,166,138,0.10)']
      }
      style={[styles.profileCard, { borderColor: isDark ? '#2B4A3A' : '#D0E4D0' }]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      {/* Avatar */}
      <View style={styles.profileLeft}>
        {avatar ? (
          <Image source={{ uri: avatar }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: isDark ? '#244235' : '#C8DCC6' }]}>
            <Text style={[styles.avatarInitial, { color: isDark ? '#EBF4EE' : '#2A4338' }]}>
              {name.slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}
        {verified ? (
          <View style={styles.verifiedBadge}>
            <Ionicons name="checkmark-circle" size={16} color="#3BA37B" />
          </View>
        ) : null}
      </View>

      {/* Info */}
      <View style={{ flex: 1 }}>
        <View style={styles.nameRow}>
          <Text style={[styles.profileName, { color: palette.text }]} numberOfLines={1}>{name}</Text>
          <Badge isDark={isDark} tone={verified ? 'good' : 'warn'}>
            {verified ? 'Verified' : 'Pending'}
          </Badge>
        </View>
        {city ? (
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={12} color={palette.muted} />
            <Text style={[styles.profileCity, { color: palette.muted }]}>{city}</Text>
          </View>
        ) : null}

        {/* Completeness bar */}
        <View style={styles.completenessWrap}>
          <View style={[styles.completenessTrack, { backgroundColor: isDark ? '#1C3529' : '#DCE9DA' }]}>
            <View
              style={[
                styles.completenessFill,
                {
                  width: `${completeness}%`,
                  backgroundColor: completeness >= 80 ? palette.success : completeness >= 50 ? palette.accent : palette.warning,
                },
              ]}
            />
          </View>
          <Text style={[styles.completenessLabel, { color: palette.muted }]}>{completeness}% complete</Text>
        </View>
      </View>
    </LinearGradient>
  );
}

// ─── MoreHubScreen ────────────────────────────────────────────────────────────
export function MoreHubScreen() {
  const { isDark, session } = useAppSession();
  const palette = getPalette(isDark);
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const isAdmin = session.user.role !== 'user';

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="More" />

      {/* Profile summary */}
      <Pressable
        onPress={() => { haptic.light(); navigation.navigate('Profile'); }}
        style={({ pressed }) => [pressed && { opacity: 0.88 }]}
      >
        <ProfileSummary isDark={isDark} />
      </Pressable>

      {/* Navigation list */}
      <View style={[styles.navCard, { backgroundColor: isDark ? '#112019' : '#FFFFFF', borderColor: palette.line }]}>
        {NAV_ITEMS.map((item, idx) => (
          <Pressable
            key={item.screen}
            onPress={() => { haptic.light(); navigation.navigate(item.screen); }}
            style={({ pressed }) => [
              styles.navRow,
              {
                borderBottomWidth: idx < NAV_ITEMS.length - 1 ? 1 : 0,
                borderBottomColor: palette.line,
                backgroundColor: pressed ? (isDark ? '#172A21' : '#EEF5EA') : 'transparent',
              },
            ]}
          >
            <View style={[styles.navIcon, { backgroundColor: isDark ? 'rgba(47,138,105,0.18)' : 'rgba(42,122,93,0.10)' }]}>
              <Ionicons name={item.icon} size={20} color={palette.accent2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.navLabel, { color: palette.text }]}>{item.label}</Text>
              <Text style={[styles.navSub, { color: palette.muted }]}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.muted} />
          </Pressable>
        ))}
      </View>

      {isAdmin ? (
        <View style={[styles.navCard, { backgroundColor: isDark ? '#112019' : '#FFFFFF', borderColor: palette.line }]}>
          <Text style={[styles.sectionTitle, { color: palette.muted }]}>Admin</Text>
          <Pressable
            onPress={() => { haptic.light(); navigation.navigate('Admin'); }}
            style={({ pressed }) => [styles.navRow, { backgroundColor: pressed ? (isDark ? '#172A21' : '#EEF5EA') : 'transparent' }]}
          >
            <View style={[styles.navIcon, { backgroundColor: isDark ? 'rgba(211,175,89,0.15)' : 'rgba(207,166,74,0.10)' }]}>
              <Ionicons name="settings-outline" size={20} color={palette.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.navLabel, { color: palette.text }]}>Admin dashboard</Text>
              <Text style={[styles.navSub, { color: palette.muted }]}>Users, reports, seed data</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.muted} />
          </Pressable>
        </View>
      ) : null}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  // Profile summary card
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
  },
  profileLeft: { position: 'relative' },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontSize: 26, fontWeight: '900' },
  verifiedBadge: {
    position: 'absolute', right: -2, bottom: -2,
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  profileName: { fontSize: 17, fontWeight: '900', flexShrink: 1 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginBottom: 6 },
  profileCity: { fontSize: 12, fontWeight: '600' },
  completenessWrap: { gap: 3 },
  completenessTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  completenessFill: { height: '100%', borderRadius: 3 },
  completenessLabel: { fontSize: 11, fontWeight: '700' },
  // Nav list
  navCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  navRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 14, paddingHorizontal: 14,
  },
  navIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  navLabel: { fontSize: 16, fontWeight: '800' },
  navSub: { fontSize: 13, fontWeight: '600', marginTop: 1 },
  sectionTitle: {
    fontSize: 12, fontWeight: '800', textTransform: 'uppercase',
    letterSpacing: 0.8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4,
  },
});
