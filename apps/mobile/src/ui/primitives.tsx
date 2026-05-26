import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { ZenvyLogo } from '../components/ZenvyLogo';
import { BadgeTone, getPalette, haptic } from './tokens';

// ─── AppShell ─────────────────────────────────────────────────────────────────
export function AppShell({
  isDark,
  children,
  noScroll,
}: {
  isDark: boolean;
  children: React.ReactNode;
  noScroll?: boolean;
}) {
  const palette = getPalette(isDark);
  const reveal = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(reveal, {
      toValue: 1,
      duration: 260,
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
          outputRange: [8, 0],
        }),
      },
    ],
  };

  if (noScroll) {
    return (
      <SafeAreaView style={[styles.full, { backgroundColor: palette.bg }]}>
        <Atmosphere isDark={isDark} />
        <Animated.View style={[styles.full, revealStyle]}>{children}</Animated.View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.full, { backgroundColor: palette.bg }]}>
      <Atmosphere isDark={isDark} />
      <ScrollView
        style={styles.full}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={[styles.content, revealStyle]}>{children}</Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── TopBar ───────────────────────────────────────────────────────────────────
export function TopBar({
  isDark,
  title,
  badge,
  tone = 'default',
  onBack,
}: {
  isDark: boolean;
  title: string;
  badge?: string;
  tone?: BadgeTone;
  onBack?: () => void;
}) {
  const palette = getPalette(isDark);
  return (
    <View style={styles.topBar}>
      <View style={styles.topLeft}>
        {onBack ? (
          <Pressable
            onPress={() => { haptic.light(); onBack(); }}
            style={styles.backBtn}
            hitSlop={12}
          >
            <Ionicons name="chevron-back" size={22} color={palette.accent2} />
          </Pressable>
        ) : (
          <ZenvyLogo size={28} withWordmark={false} dark={isDark} />
        )}
        <Text style={[styles.topTitle, { color: palette.text }]}>{title}</Text>
      </View>
      {badge ? (
        <Badge isDark={isDark} tone={tone}>
          {badge}
        </Badge>
      ) : null}
    </View>
  );
}

// ─── HeroCard ─────────────────────────────────────────────────────────────────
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
          ? ['rgba(135,156,68,0.28)', 'rgba(47,138,105,0.24)', 'rgba(99,178,151,0.18)']
          : ['rgba(127,152,64,0.18)', 'rgba(42,122,93,0.16)', 'rgba(95,166,138,0.14)']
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

// ─── Card ─────────────────────────────────────────────────────────────────────
export function Card({
  isDark,
  soft,
  children,
  style,
}: {
  isDark: boolean;
  soft?: boolean;
  children: React.ReactNode;
  style?: object;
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
        style,
      ]}
    >
      {children}
    </View>
  );
}

// ─── Badge ────────────────────────────────────────────────────────────────────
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

// ─── Chip ─────────────────────────────────────────────────────────────────────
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
        { backgroundColor: isDark ? 'rgba(99,178,151,0.18)' : 'rgba(95,166,138,0.12)' },
      ]}
    >
      <Text style={[styles.chipText, { color: isDark ? '#EBF4EE' : '#2D4338' }]}>
        {children}
      </Text>
    </View>
  );
}

// ─── TagChipSelector ──────────────────────────────────────────────────────────
/** Multi-select chip grid for tags (intents, interests, lifestyle, etc.) */
export function TagChipSelector({
  isDark,
  options,
  selected,
  onToggle,
  maxSelect,
  formatLabel,
}: {
  isDark: boolean;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
  maxSelect?: number;
  formatLabel?: (value: string) => string;
}) {
  const palette = getPalette(isDark);
  return (
    <View style={styles.tagGrid}>
      {options.map((option) => {
        const isSelected = selected.includes(option);
        const isDisabled = !isSelected && typeof maxSelect === 'number' && selected.length >= maxSelect;
        return (
          <Pressable
            key={option}
            onPress={() => {
              if (isDisabled) {
                haptic.warning();
                return;
              }
              haptic.selection();
              onToggle(option);
            }}
            style={[
              styles.tagChip,
              {
                borderColor: isSelected ? palette.accent2 : palette.line,
                backgroundColor: isSelected
                  ? isDark ? 'rgba(47,138,105,0.28)' : 'rgba(42,122,93,0.12)'
                  : palette.surface,
                opacity: isDisabled ? 0.45 : 1,
              },
            ]}
          >
            {isSelected ? (
              <Ionicons name="checkmark" size={12} color={palette.accent2} style={{ marginRight: 4 }} />
            ) : null}
            <Text
              style={{
                color: isSelected ? palette.accent2 : palette.text,
                fontSize: 13,
                fontWeight: isSelected ? '800' : '600',
              }}
            >
              {formatLabel ? formatLabel(option) : option}
            </Text>
          </Pressable>
        );
      })}
      {typeof maxSelect === 'number' ? (
        <Text style={[styles.tagCount, { color: palette.muted }]}>
          {selected.length}/{maxSelect} selected
        </Text>
      ) : null}
    </View>
  );
}

// ─── ActionButton ─────────────────────────────────────────────────────────────
export function ActionButton({
  isDark,
  label,
  onPress,
  variant = 'primary',
  disabled,
  compact,
  icon,
}: {
  isDark: boolean;
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  compact?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const palette = getPalette(isDark);

  const handlePress = () => {
    if (variant === 'danger') haptic.medium();
    else haptic.light();
    onPress();
  };

  if (variant === 'primary' || variant === 'danger') {
    return (
      <Pressable
        onPress={handlePress}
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
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          {icon ? (
            <Ionicons name={icon} size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
          ) : null}
          <Text style={styles.btnText}>{label}</Text>
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={handlePress}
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
              ? isDark ? '#173127' : '#F1F7EE'
              : 'transparent',
        },
      ]}
    >
      {icon ? (
        <Ionicons name={icon} size={16} color={palette.text} style={{ marginRight: 6 }} />
      ) : null}
      <Text style={[styles.btnText, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

// ─── EmptyState ───────────────────────────────────────────────────────────────
export function EmptyState({
  isDark,
  icon,
  title,
  subtitle,
  action,
  actionLabel,
}: {
  isDark: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  action?: () => void;
  actionLabel?: string;
}) {
  const palette = getPalette(isDark);
  return (
    <View style={styles.emptyWrap}>
      <View
        style={[
          styles.emptyIconWrap,
          { backgroundColor: isDark ? 'rgba(47,138,105,0.15)' : 'rgba(42,122,93,0.08)' },
        ]}
      >
        <Ionicons name={icon} size={36} color={palette.accent2} />
      </View>
      <Text style={[styles.emptyTitle, { color: palette.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.emptySubtitle, { color: palette.muted }]}>{subtitle}</Text>
      ) : null}
      {action && actionLabel ? (
        <ActionButton isDark={isDark} variant="secondary" label={actionLabel} onPress={action} />
      ) : null}
    </View>
  );
}

// ─── ConfirmSheet ─────────────────────────────────────────────────────────────
/** Bottom sheet confirmation dialog for destructive actions */
export function ConfirmSheet({
  isDark,
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  danger,
}: {
  isDark: boolean;
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  const palette = getPalette(isDark);
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent>
      <Pressable style={styles.sheetBackdrop} onPress={onCancel}>
        <Pressable
          style={[
            styles.sheetCard,
            { backgroundColor: isDark ? '#172A21' : '#FFFFFF', borderColor: palette.line },
          ]}
          onPress={() => {}}
        >
          <View style={[styles.sheetHandle, { backgroundColor: palette.line }]} />
          <Text style={[styles.sheetTitle, { color: palette.text }]}>{title}</Text>
          {message ? (
            <Text style={[styles.sheetMessage, { color: palette.muted }]}>{message}</Text>
          ) : null}
          <ActionButton
            isDark={isDark}
            variant={danger ? 'danger' : 'primary'}
            label={confirmLabel}
            onPress={() => { haptic.medium(); onConfirm(); }}
          />
          <ActionButton
            isDark={isDark}
            variant="ghost"
            label={cancelLabel || 'Cancel'}
            onPress={onCancel}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── ReportSheet ──────────────────────────────────────────────────────────────
const REPORT_REASONS: { key: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'fake_profile', label: 'Fake profile', icon: 'person-remove-outline' },
  { key: 'harassment', label: 'Harassment', icon: 'warning-outline' },
  { key: 'abusive_language', label: 'Abusive language', icon: 'chatbubble-ellipses-outline' },
  { key: 'inappropriate_content', label: 'Inappropriate content', icon: 'eye-off-outline' },
  { key: 'offline_safety', label: 'Offline safety concern', icon: 'shield-outline' },
  { key: 'other', label: 'Other', icon: 'ellipsis-horizontal-outline' },
];

export function ReportSheet({
  isDark,
  visible,
  onClose,
  onReport,
  isPending,
}: {
  isDark: boolean;
  visible: boolean;
  onClose: () => void;
  onReport: (reason: string) => void;
  isPending?: boolean;
}) {
  const palette = getPalette(isDark);
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent>
      <Pressable style={styles.sheetBackdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheetCard,
            { backgroundColor: isDark ? '#172A21' : '#FFFFFF', borderColor: palette.line },
          ]}
          onPress={() => {}}
        >
          <View style={[styles.sheetHandle, { backgroundColor: palette.line }]} />
          <Text style={[styles.sheetTitle, { color: palette.text }]}>Report this profile</Text>
          <Text style={[styles.sheetMessage, { color: palette.muted }]}>
            Select the reason that best describes the issue. Our moderation team will review it.
          </Text>
          {REPORT_REASONS.map((reason) => (
            <Pressable
              key={reason.key}
              onPress={() => { haptic.medium(); onReport(reason.key); }}
              disabled={isPending}
              style={({ pressed }) => [
                styles.reportRow,
                {
                  borderColor: palette.line,
                  backgroundColor: pressed
                    ? isDark ? '#203A2E' : '#EEF5EA'
                    : 'transparent',
                  opacity: isPending ? 0.5 : 1,
                },
              ]}
            >
              <Ionicons name={reason.icon} size={20} color={palette.accent2} />
              <Text style={[styles.reportLabel, { color: palette.text }]}>{reason.label}</Text>
              <Ionicons name="chevron-forward" size={16} color={palette.muted} />
            </Pressable>
          ))}
          <ActionButton isDark={isDark} variant="ghost" label="Cancel" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// ─── SectionHeader ────────────────────────────────────────────────────────────
export function SectionHeader({
  isDark,
  title,
  subtitle,
}: {
  isDark: boolean;
  title: string;
  subtitle?: string;
}) {
  const palette = getPalette(isDark);
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: palette.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.sectionSubtitle, { color: palette.muted }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

// ─── Atmosphere (background orbs) ────────────────────────────────────────────
function Atmosphere({ isDark }: { isDark: boolean }) {
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 8000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 8000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [drift]);

  const y1 = drift.interpolate({ inputRange: [0, 1], outputRange: [0, -22] });
  const y2 = drift.interpolate({ inputRange: [0, 1], outputRange: [0, 14] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View
        style={[
          styles.orb,
          {
            left: -100,
            top: 100,
            width: 280,
            height: 280,
            transform: [{ translateY: y1 }],
            backgroundColor: isDark ? 'rgba(135,156,68,0.12)' : 'rgba(127,152,64,0.10)',
          },
        ]}
      />
      <Animated.View
        style={[
          styles.orb,
          {
            right: -80,
            top: 80,
            width: 240,
            height: 240,
            transform: [{ translateY: y2 }],
            backgroundColor: isDark ? 'rgba(47,138,105,0.12)' : 'rgba(42,122,93,0.09)',
          },
        ]}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  full: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 120 },
  content: { gap: 12 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topTitle: { fontSize: 22, fontWeight: '900', letterSpacing: -0.4 },
  backBtn: { padding: 4 },
  hero: { borderRadius: 24, padding: 18, borderWidth: 1 },
  heroTitle: { fontSize: 24, fontWeight: '900' },
  heroSubtitle: { marginTop: 6, fontSize: 14, lineHeight: 21, fontWeight: '600' },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  badgeText: { fontSize: 12, fontWeight: '800' },
  chip: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '700' },
  tagGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tagCount: { fontSize: 12, fontWeight: '700', width: '100%', marginTop: 2 },
  btnWrap: {
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    flexDirection: 'row',
  },
  btnGrad: {
    minHeight: 48,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    flexDirection: 'row',
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', textAlign: 'center' },
  flex1: { flex: 1 },
  disabled: { opacity: 0.42 },
  btnPressed: { transform: [{ scale: 0.97 }] },
  orb: { position: 'absolute', borderRadius: 999 },
  emptyWrap: { alignItems: 'center', paddingVertical: 32, gap: 12 },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  emptySubtitle: { fontSize: 14, fontWeight: '600', textAlign: 'center', lineHeight: 20, paddingHorizontal: 16 },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(4,10,7,0.65)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    paddingBottom: 32,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 6,
  },
  sheetTitle: { fontSize: 20, fontWeight: '900' },
  sheetMessage: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  reportLabel: { flex: 1, fontSize: 15, fontWeight: '700' },
  sectionHeader: { gap: 2, paddingBottom: 2 },
  sectionTitle: { fontSize: 18, fontWeight: '900' },
  sectionSubtitle: { fontSize: 13, fontWeight: '600' },
});
