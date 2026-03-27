import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAppSession } from '../../app-context';
import {
  FLOW_CATALOG,
  FLOW_GROUP_ORDER,
  FlowItem,
} from '../../data/flowCatalog';
import { AppShell, Badge, Card, Chip, TopBar } from '../../ui/primitives';
import { getPalette, inputStyle } from '../../ui/tokens';
import { FlowStackParamList } from './FlowNavigator';

type Props = NativeStackScreenProps<FlowStackParamList, 'FlowIndex'>;

export function FlowIndexScreen({ navigation }: Props) {
  const { isDark } = useAppSession();
  const palette = getPalette(isDark);
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<FlowItem['group'] | 'All'>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FLOW_CATALOG.filter((flow) => {
      const groupOk = groupFilter === 'All' || flow.group === groupFilter;
      if (!groupOk) return false;
      if (!q) return true;
      return (
        flow.title.toLowerCase().includes(q) ||
        flow.group.toLowerCase().includes(q) ||
        flow.summary.toLowerCase().includes(q) ||
        String(flow.id).includes(q)
      );
    });
  }, [groupFilter, query]);

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="Flow Library" badge={`${FLOW_CATALOG.length} screens`} tone="good" />

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>All flow options enabled</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Each flow opens as an individual screen with state variants and transition presets.
        </Text>
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={query}
          onChangeText={setQuery}
          placeholder="Search screen id/title/group..."
          placeholderTextColor={palette.muted}
        />
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.subtitle, { color: palette.text }]}>Groups</Text>
        <View style={styles.groupWrap}>
          <Pressable
            style={[
              styles.groupBtn,
              {
                borderColor: palette.line,
                backgroundColor:
                  groupFilter === 'All'
                    ? isDark
                      ? '#203A2E'
                      : '#EEF5EA'
                    : palette.surface,
              },
            ]}
            onPress={() => setGroupFilter('All')}
          >
            <Text style={{ color: groupFilter === 'All' ? palette.accent2 : palette.text, fontWeight: '800' }}>
              All
            </Text>
          </Pressable>
          {FLOW_GROUP_ORDER.map((group) => (
            <Pressable
              key={group}
              style={[
                styles.groupBtn,
                {
                  borderColor: palette.line,
                  backgroundColor:
                    groupFilter === group
                      ? isDark
                        ? '#203A2E'
                        : '#EEF5EA'
                      : palette.surface,
                },
              ]}
              onPress={() => setGroupFilter(group)}
            >
              <Text
                style={{
                  color: groupFilter === group ? palette.accent2 : palette.text,
                  fontWeight: '800',
                }}
              >
                {group}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

      {FLOW_GROUP_ORDER.map((group) => {
        const rows = filtered.filter((flow) => flow.group === group);
        if (rows.length === 0) return null;
        return (
          <Card key={group} isDark={isDark}>
            <View style={styles.groupHead}>
              <Text style={[styles.subtitle, { color: palette.text }]}>{group}</Text>
              <Badge isDark={isDark}>{rows.length}</Badge>
            </View>
            {rows.map((flow) => (
              <Pressable
                key={flow.id}
                style={[styles.row, { borderColor: palette.line, backgroundColor: palette.surface }]}
                onPress={() => navigation.navigate('FlowDetail', { flowId: flow.id })}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>
                    {String(flow.id).padStart(2, '0')} - {flow.title}
                  </Text>
                  <Text style={[styles.meta, { color: palette.muted }]}>{flow.summary}</Text>
                </View>
                <View style={styles.rowRight}>
                  <Chip isDark={isDark}>Options</Chip>
                  <Ionicons name="chevron-forward" size={18} color={palette.muted} />
                </View>
              </Pressable>
            ))}
          </Card>
        );
      })}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 16, fontWeight: '800' },
  subtitle: { fontSize: 15, fontWeight: '800' },
  meta: { fontSize: 12, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: '600',
  },
  groupWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  groupBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  groupHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rowTitle: { fontSize: 13, fontWeight: '800' },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
