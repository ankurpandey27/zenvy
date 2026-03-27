import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ActionButton, Card } from '../ui/primitives';
import { getPalette, inputStyle } from '../ui/tokens';

export interface PickerOption {
  value: string;
  label: string;
  subtitle?: string;
}

export function SelectField({
  isDark,
  label,
  value,
  placeholder,
  onPress,
  disabled,
}: {
  isDark: boolean;
  label: string;
  value?: string;
  placeholder: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const palette = getPalette(isDark);

  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, { color: palette.muted }]}>{label}</Text>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={[
          styles.fieldButton,
          inputStyle(isDark),
          disabled ? styles.disabled : null,
        ]}
      >
        <Text
          style={{
            color: value ? palette.text : palette.muted,
            fontSize: 15,
            fontWeight: '700',
            flex: 1,
          }}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
        <Text style={{ color: palette.accent2, fontWeight: '900', fontSize: 16 }}>
          v
        </Text>
      </Pressable>
    </View>
  );
}

export function OptionPickerModal({
  isDark,
  visible,
  title,
  options,
  selectedValue,
  onClose,
  onSelect,
  searchPlaceholder = 'Search',
  emptyLabel = 'No options found.',
}: {
  isDark: boolean;
  visible: boolean;
  title: string;
  options: PickerOption[];
  selectedValue?: string;
  onClose: () => void;
  onSelect: (value: string) => void;
  searchPlaceholder?: string;
  emptyLabel?: string;
}) {
  const palette = getPalette(isDark);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!visible) setQuery('');
  }, [visible]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return options;
    return options.filter((option) =>
      `${option.label} ${option.subtitle || ''}`.toLowerCase().includes(normalized),
    );
  }, [options, query]);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <Card isDark={isDark}>
          <Text style={[styles.modalTitle, { color: palette.text }]}>{title}</Text>
          {options.length > 8 ? (
            <TextInput
              style={[styles.searchInput, inputStyle(isDark)]}
              value={query}
              onChangeText={setQuery}
              placeholder={searchPlaceholder}
              placeholderTextColor={palette.muted}
            />
          ) : null}
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.value}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const selected = item.value === selectedValue;
              return (
                <Pressable
                  onPress={() => {
                    onSelect(item.value);
                    onClose();
                  }}
                  style={[
                    styles.optionRow,
                    {
                      borderColor: palette.line,
                      backgroundColor: selected
                        ? isDark
                          ? '#173127'
                          : '#EEF5EA'
                        : 'transparent',
                    },
                  ]}
                >
                  <View style={styles.optionTextWrap}>
                    <Text style={[styles.optionLabel, { color: palette.text }]}>
                      {item.label}
                    </Text>
                    {item.subtitle ? (
                      <Text style={[styles.optionSubtitle, { color: palette.muted }]}>
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>
                  {selected ? (
                    <Text style={[styles.optionCheck, { color: palette.accent2 }]}>Selected</Text>
                  ) : null}
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <Text style={[styles.emptyText, { color: palette.muted }]}>{emptyLabel}</Text>
            }
          />
          <ActionButton isDark={isDark} variant="ghost" label="Close" onPress={onClose} />
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fieldWrap: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '700' },
  fieldButton: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  disabled: { opacity: 0.55 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 12, 9, 0.58)',
    justifyContent: 'center',
    padding: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: '900' },
  searchInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
  },
  list: { maxHeight: 360 },
  optionRow: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionTextWrap: { flex: 1, gap: 3 },
  optionLabel: { fontSize: 15, fontWeight: '800' },
  optionSubtitle: { fontSize: 12, fontWeight: '600' },
  optionCheck: { fontSize: 12, fontWeight: '800' },
  emptyText: { fontSize: 13, fontWeight: '600', textAlign: 'center', paddingVertical: 24 },
});
