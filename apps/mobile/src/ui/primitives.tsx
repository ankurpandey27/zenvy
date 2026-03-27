import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';

import { ZenvyLogo } from '../components/ZenvyLogo';
import { BadgeTone, getPalette } from './tokens';

export function AppShell({
  isDark,
  children,
}: {
  isDark: boolean;
  children: React.ReactNode;
}) {
  const palette = getPalette(isDark);
  const reveal = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(reveal, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [reveal]);

  const revealStyle = {
    opacity: reveal,
    transform: [
      {
        translateY: reveal.interpolate({
          inputRange: [0, 1],
          outputRange: [10, 0],
        }),
      },
    ],
  };

  return (
    <SafeAreaView style={[styles.full, { backgroundColor: palette.bg }]}>
      <Atmosphere isDark={isDark} />
      <ScrollView
        style={styles.full}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={[styles.content, revealStyle]}>{children}</Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function TopBar({
  isDark,
  title,
  badge,
  tone = 'default',
}: {
  isDark: boolean;
  title: string;
  badge: string;
  tone?: BadgeTone;
}) {
  const palette = getPalette(isDark);
  return (
    <View style={styles.topBar}>
      <View style={styles.topLeft}>
        <ZenvyLogo size={28} withWordmark={false} dark={isDark} />
        <Text style={[styles.topTitle, { color: palette.text }]}>{title}</Text>
      </View>
      <Badge isDark={isDark} tone={tone}>
        {badge}
      </Badge>
    </View>
  );
}

export function HeroCard({
  isDark,
  title,
  subtitle,
}: {
  isDark: boolean;
  title: string;
  subtitle: string;
}) {
  const palette = getPalette(isDark);
  return (
    <LinearGradient
      colors={
        isDark
          ? [
              'rgba(135,156,68,0.28)',
              'rgba(47,138,105,0.24)',
              'rgba(99,178,151,0.18)',
            ]
          : [
              'rgba(127,152,64,0.18)',
              'rgba(42,122,93,0.16)',
              'rgba(95,166,138,0.14)',
            ]
      }
      style={[styles.hero, { borderColor: isDark ? '#325447' : '#E3ECE0' }]}
    >
      <Text style={[styles.heroTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.heroSubtitle, { color: isDark ? '#C7D5CD' : '#2D4338' }]}>
        {subtitle}
      </Text>
    </LinearGradient>
  );
}

export function Card({
  isDark,
  soft,
  children,
}: {
  isDark: boolean;
  soft?: boolean;
  children: React.ReactNode;
}) {
  const palette = getPalette(isDark);
  return (
    <View
      style={[
        styles.card,
        {
          borderColor: palette.line,
          backgroundColor: soft ? palette.surfaceSoft : palette.surface,
        },
      ]}
    >
      {children}
    </View>
  );
}

export function Badge({
  isDark,
  tone = 'default',
  children,
}: {
  isDark: boolean;
  tone?: BadgeTone;
  children: React.ReactNode;
}) {
  let background = isDark ? 'rgba(135,156,68,0.22)' : 'rgba(127,152,64,0.16)';
  let color = isDark ? '#EBF4D0' : '#5C6E22';
  if (tone === 'good') {
    background = isDark ? 'rgba(59,163,123,0.22)' : 'rgba(47,154,114,0.16)';
    color = isDark ? '#D8F8E6' : '#1E6E53';
  } else if (tone === 'warn') {
    background = isDark ? 'rgba(211,175,89,0.22)' : 'rgba(207,166,74,0.18)';
    color = isDark ? '#F6E8BB' : '#8A6922';
  } else if (tone === 'hot') {
    background = isDark ? 'rgba(168,184,106,0.26)' : 'rgba(170,185,107,0.18)';
    color = isDark ? '#F2F7D8' : '#667624';
  }
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Text style={[styles.badgeText, { color }]}>{children}</Text>
    </View>
  );
}

export function Chip({
  isDark,
  children,
}: {
  isDark: boolean;
  children: React.ReactNode;
}) {
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: isDark ? 'rgba(99,178,151,0.18)' : 'rgba(95,166,138,0.12)',
        },
      ]}
    >
      <Text style={[styles.chipText, { color: isDark ? '#EBF4EE' : '#2D4338' }]}>
        {children}
      </Text>
    </View>
  );
}

export function ActionButton({
  isDark,
  label,
  onPress,
  variant = 'primary',
  disabled,
  compact,
}: {
  isDark: boolean;
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  compact?: boolean;
}) {
  const palette = getPalette(isDark);
  if (variant === 'primary' || variant === 'danger') {
    return (
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={({ pressed }) => [
          styles.btnWrap,
          compact ? styles.flex1 : null,
          disabled ? styles.disabled : null,
          pressed ? styles.btnPressed : null,
        ]}
      >
        <LinearGradient
          colors={
            variant === 'danger'
              ? [palette.danger, palette.warm]
              : [palette.accent, palette.warm, palette.accent3]
          }
          style={styles.btnGrad}
        >
          <Text style={styles.btnText}>{label}</Text>
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btnWrap,
        compact ? styles.flex1 : null,
        disabled ? styles.disabled : null,
        pressed ? styles.btnPressed : null,
        {
          borderColor: variant === 'ghost' ? (isDark ? '#385E4F' : '#C6D5C8') : palette.line,
          backgroundColor:
            variant === 'secondary'
              ? isDark
                ? '#173127'
                : '#F1F7EE'
              : 'transparent',
        },
      ]}
    >
      <Text style={[styles.btnText, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

function Atmosphere({ isDark }: { isDark: boolean }) {
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 7000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 7000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift]);

  const y1 = drift.interpolate({ inputRange: [0, 1], outputRange: [0, -28] });
  const y2 = drift.interpolate({ inputRange: [0, 1], outputRange: [0, 18] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View
        style={[
          styles.orb,
          {
            left: -120,
            top: 120,
            width: 300,
            height: 300,
            transform: [{ translateY: y1 }],
            backgroundColor: isDark ? 'rgba(135,156,68,0.18)' : 'rgba(127,152,64,0.14)',
          },
        ]}
      />
      <Animated.View
        style={[
          styles.orb,
          {
            right: -90,
            top: 90,
            width: 260,
            height: 260,
            transform: [{ translateY: y2 }],
            backgroundColor: isDark ? 'rgba(47,138,105,0.18)' : 'rgba(42,122,93,0.13)',
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 120 },
  content: { gap: 12 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topTitle: { fontSize: 23, fontWeight: '900', letterSpacing: -0.4 },
  hero: { borderRadius: 26, padding: 18, borderWidth: 1 },
  heroTitle: { fontSize: 26, fontWeight: '900' },
  heroSubtitle: { marginTop: 6, fontSize: 14, lineHeight: 21, fontWeight: '700' },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  badgeText: { fontSize: 12, fontWeight: '800' },
  chip: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 },
  chipText: { fontSize: 12, fontWeight: '700' },
  btnWrap: {
    borderRadius: 13,
    borderWidth: 1,
    minHeight: 46,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  btnGrad: { minHeight: 46, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', textAlign: 'center' },
  flex1: { flex: 1 },
  disabled: { opacity: 0.45 },
  btnPressed: { transform: [{ scale: 0.98 }] },
  orb: { position: 'absolute', borderRadius: 999 },
});
