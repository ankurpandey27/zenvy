import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAppSession } from '../../app-context';
import {
  FLOW_CATALOG,
  FlowOption,
  FlowVariant,
  getFlowById,
  getFlowOptions,
} from '../../data/flowCatalog';
import { ActionButton, AppShell, Badge, Card, Chip } from '../../ui/primitives';
import { getPalette } from '../../ui/tokens';
import { FlowStackParamList } from './FlowNavigator';

type Props = NativeStackScreenProps<FlowStackParamList, 'FlowDetail'>;
type MotionPreset = 'slide' | 'fade' | 'spring' | 'scale';

const VARIANTS: FlowVariant[] = [
  'default',
  'loading',
  'success',
  'empty',
  'restricted',
  'error',
  'recovery',
];

const MOTIONS: MotionPreset[] = ['slide', 'fade', 'spring', 'scale'];

export function FlowDetailScreen({ navigation, route }: Props) {
  const { isDark } = useAppSession();
  const palette = getPalette(isDark);
  const flow = getFlowById(route.params.flowId);
  const [variant, setVariant] = useState<FlowVariant>('default');
  const [motion, setMotion] = useState<MotionPreset>('slide');
  const fade = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  const flowIndex = useMemo(
    () => FLOW_CATALOG.findIndex((item) => item.id === route.params.flowId),
    [route.params.flowId],
  );
  const prev = flowIndex > 0 ? FLOW_CATALOG[flowIndex - 1] : null;
  const next = flowIndex < FLOW_CATALOG.length - 1 ? FLOW_CATALOG[flowIndex + 1] : null;

  useEffect(() => {
    fade.setValue(motion === 'fade' ? 0.15 : 0.9);
    translateY.setValue(motion === 'slide' ? 18 : 0);
    scale.setValue(motion === 'scale' ? 0.93 : 1);

    const animation =
      motion === 'spring'
        ? Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            friction: 7,
            tension: 65,
          })
        : Animated.parallel([
            Animated.timing(fade, {
              toValue: 1,
              duration: 260,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(translateY, {
              toValue: 0,
              duration: 260,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(scale, {
              toValue: 1,
              duration: 260,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]);
    animation.start();
  }, [fade, motion, route.params.flowId, scale, translateY, variant]);

  if (!flow) {
    return (
      <AppShell isDark={isDark}>
        <Card isDark={isDark}>
          <Text style={{ color: palette.text, fontWeight: '800' }}>Flow not found.</Text>
          <ActionButton
            isDark={isDark}
            label="Back to flow index"
            onPress={() => navigation.replace('FlowIndex')}
          />
        </Card>
      </AppShell>
    );
  }

  const options = getFlowOptions(flow);
  const preview = getVariantCopy(flow.title, flow.summary, variant);

  return (
    <AppShell isDark={isDark}>
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={[styles.iconBtn, { borderColor: palette.line, backgroundColor: palette.surface }]}
        >
          <Ionicons name="arrow-back" size={18} color={palette.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Flow {String(flow.id).padStart(2, '0')}</Text>
        <Badge isDark={isDark} tone="good">
          {flow.group}
        </Badge>
      </View>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>{flow.title}</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>{flow.summary}</Text>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>State Variants</Text>
        <View style={styles.wrap}>
          {VARIANTS.map((v) => (
            <Pressable
              key={v}
              onPress={() => setVariant(v)}
              style={[
                styles.pill,
                {
                  borderColor: palette.line,
                  backgroundColor:
                    variant === v
                      ? isDark
                        ? '#203A2E'
                        : '#EEF5EA'
                      : palette.surface,
                },
              ]}
            >
              <Text style={{ color: variant === v ? palette.accent2 : palette.text, fontWeight: '800' }}>
                {v}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>Animation Presets</Text>
        <View style={styles.wrap}>
          {MOTIONS.map((m) => (
            <Pressable
              key={m}
              onPress={() => setMotion(m)}
              style={[
                styles.pill,
                {
                  borderColor: palette.line,
                  backgroundColor:
                    motion === m
                      ? isDark
                        ? '#203A2E'
                        : '#EEF5EA'
                      : palette.surface,
                },
              ]}
            >
              <Text style={{ color: motion === m ? palette.accent2 : palette.text, fontWeight: '800' }}>
                {m}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Animated.View
        style={{
          opacity: fade,
          transform: [{ translateY }, { scale }],
        }}
      >
        <Card isDark={isDark}>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>Preview</Text>
          <Text style={[styles.previewTitle, { color: palette.text }]}>{preview.title}</Text>
          <Text style={[styles.meta, { color: palette.muted }]}>{preview.body}</Text>
          <View style={styles.previewActions}>
            <Chip isDark={isDark}>{preview.badge}</Chip>
            <Chip isDark={isDark}>Motion: {motion}</Chip>
          </View>
        </Card>
      </Animated.View>

      <Card isDark={isDark}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>All Options</Text>
        {options.map((option) => (
          <OptionRow key={option.id} isDark={isDark} option={option} />
        ))}
      </Card>

      <Card isDark={isDark} soft>
        <View style={styles.navRow}>
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label={prev ? `Prev ${String(prev.id).padStart(2, '0')}` : 'No previous'}
            onPress={() => prev && navigation.replace('FlowDetail', { flowId: prev.id })}
            disabled={!prev}
            compact
          />
          <ActionButton
            isDark={isDark}
            label={next ? `Next ${String(next.id).padStart(2, '0')}` : 'Complete'}
            onPress={() =>
              next
                ? navigation.replace('FlowDetail', { flowId: next.id })
                : navigation.replace('FlowIndex')
            }
            compact
          />
        </View>
      </Card>
    </AppShell>
  );
}

function OptionRow({
  isDark,
  option,
}: {
  isDark: boolean;
  option: FlowOption;
}) {
  const palette = getPalette(isDark);
  const icon =
    option.type === 'monetization'
      ? 'wallet-outline'
      : option.type === 'safety'
        ? 'shield-checkmark-outline'
        : option.type === 'ops'
          ? 'settings-outline'
          : 'flash-outline';
  return (
    <View style={[styles.optionRow, { borderColor: palette.line, backgroundColor: palette.surface }]}>
      <View style={[styles.optionIcon, { backgroundColor: isDark ? '#203A2E' : '#EEF5EA' }]}>
        <Ionicons name={icon} size={16} color={palette.accent2} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: palette.text, fontWeight: '800', fontSize: 13 }}>{option.label}</Text>
        <Text style={{ color: palette.muted, fontWeight: '600', fontSize: 12 }}>{option.detail}</Text>
      </View>
      <Badge isDark={isDark}>{option.type}</Badge>
    </View>
  );
}

function getVariantCopy(title: string, summary: string, variant: FlowVariant) {
  if (variant === 'loading') {
    return {
      title: 'Loading state',
      body: 'Skeleton placeholders and progressive fetch keep interaction responsive.',
      badge: 'loading',
    };
  }
  if (variant === 'success') {
    return {
      title: 'Success state',
      body: 'Primary action completed with clear confirmation and next-step CTA.',
      badge: 'success',
    };
  }
  if (variant === 'empty') {
    return {
      title: 'Empty state',
      body: 'Contextual empty state with user guidance and recovery action.',
      badge: 'empty',
    };
  }
  if (variant === 'restricted') {
    return {
      title: 'Restricted state',
      body: 'Access gated by verification/payment/rule conditions with rationale.',
      badge: 'restricted',
    };
  }
  if (variant === 'error') {
    return {
      title: 'Error state',
      body: 'Recoverable error with retry path and non-blocking fallback.',
      badge: 'error',
    };
  }
  if (variant === 'recovery') {
    return {
      title: 'Recovery state',
      body: 'System auto-recovers user flow and preserves previous intent.',
      badge: 'recovery',
    };
  }
  return { title, body: summary, badge: 'default' };
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { fontSize: 18, fontWeight: '900', letterSpacing: -0.3 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '900' },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  meta: { fontSize: 12, fontWeight: '600' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  previewTitle: { fontSize: 14, fontWeight: '800' },
  previewActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  optionRow: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRow: { flexDirection: 'row', gap: 8 },
});
