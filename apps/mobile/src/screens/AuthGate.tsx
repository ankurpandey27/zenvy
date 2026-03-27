import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';

import { AuthApi } from '../api/client';
import { ZenvyLogo } from '../components/ZenvyLogo';
import { AuthSession } from '../types';
import { ActionButton, Badge, Card, HeroCard } from '../ui/primitives';
import { decodeError, getPalette, inputStyle } from '../ui/tokens';

const AUTH_DRAFT_KEY = 'zenvy_auth_draft_v1';
const PRIVACY_URL = 'https://zenvy.app/privacy';
const TERMS_URL = 'https://zenvy.app/terms';
const VALUE_POINTS = [
  'Verified-only profiles',
  '3 active match slots',
  'INR 20 unlock per match or credit',
];

export function AuthGate({
  isDark,
  onAuthenticated,
}: {
  isDark: boolean;
  onAuthenticated: (session: AuthSession) => Promise<void>;
}) {
  const palette = getPalette(isDark);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [policyVisible, setPolicyVisible] = useState(false);

  useEffect(() => {
    const loadDraft = async () => {
      try {
        const raw = await SecureStore.getItemAsync(AUTH_DRAFT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as { email?: string; phone?: string };
        setEmail(parsed.email || '');
        setPhone(parsed.phone || '');
      } catch {
        // Ignore invalid draft payload.
      }
    };
    void loadDraft();
  }, []);

  useEffect(() => {
    const persistDraft = async () => {
      await SecureStore.setItemAsync(
        AUTH_DRAFT_KEY,
        JSON.stringify({
          email,
          phone,
        }),
      );
    };
    void persistDraft();
  }, [email, phone]);

  const submit = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Sign in', 'Please enter email and password.');
      return;
    }
    if (mode === 'register' && !phone.trim()) {
      Alert.alert('Create account', 'Please enter your phone number.');
      return;
    }

    setSubmitting(true);
    try {
      const session =
        mode === 'login'
          ? await AuthApi.login({ email, password })
          : await AuthApi.register({ email, phone, password });
      await onAuthenticated(session);
    } catch (error) {
      Alert.alert('Auth', decodeError(error, 'Authentication failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.full, { backgroundColor: palette.bg }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.top}>
          <ZenvyLogo size={58} withWordmark dark={isDark} />
          <Badge isDark={isDark}>Verified profiles only</Badge>
        </View>
        <HeroCard
          isDark={isDark}
          title="Find genuine matches"
          subtitle="Every profile is verified before discovery. You unlock chat only when you're ready."
        />
        <Card isDark={isDark} soft>
          <Text style={[styles.valueTitle, { color: palette.text }]}>Why Zenvy feels better</Text>
          <View style={styles.valueWrap}>
            {VALUE_POINTS.map((item) => (
              <Badge key={item} isDark={isDark} tone="good">
                {item}
              </Badge>
            ))}
          </View>
        </Card>
        <Card isDark={isDark}>
          <Text style={[styles.title, { color: palette.text }]}>
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </Text>
          <View style={styles.modeRow}>
            <Pressable
              onPress={() => setMode('login')}
              style={[
                styles.modePill,
                {
                  borderColor: palette.line,
                  backgroundColor:
                    mode === 'login'
                      ? isDark
                        ? '#203A2E'
                        : '#EEF5EA'
                      : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.modeText,
                  { color: mode === 'login' ? palette.accent2 : palette.text },
                ]}
              >
                Sign in
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMode('register')}
              style={[
                styles.modePill,
                {
                  borderColor: palette.line,
                  backgroundColor:
                    mode === 'register'
                      ? isDark
                        ? '#203A2E'
                        : '#EEF5EA'
                      : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.modeText,
                  { color: mode === 'register' ? palette.accent2 : palette.text },
                ]}
              >
                Create account
              </Text>
            </Pressable>
          </View>
          <TextInput
            style={[styles.input, inputStyle(isDark)]}
            placeholder="Email"
            placeholderTextColor={palette.muted}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          {mode === 'register' ? (
            <TextInput
              style={[styles.input, inputStyle(isDark)]}
              placeholder="Phone"
              placeholderTextColor={palette.muted}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
          ) : null}
          <TextInput
            style={[styles.input, inputStyle(isDark)]}
            placeholder="Password"
            placeholderTextColor={palette.muted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <Text style={[styles.note, { color: palette.muted }]}>
            Use 8+ chars. Your profile stays private until mutual match.
          </Text>
          <ActionButton
            isDark={isDark}
            label={
              submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'
            }
            onPress={submit}
            disabled={submitting}
          />
          <Text style={[styles.note, { color: palette.muted }]}>
            By continuing, you agree to Zenvy{' '}
            <Text style={styles.link} onPress={() => setPolicyVisible(true)}>
              Terms
            </Text>{' '}
            and{' '}
            <Text style={styles.link} onPress={() => setPolicyVisible(true)}>
              Privacy Policy
            </Text>
            .
          </Text>
        </Card>
      </ScrollView>

      <Modal visible={policyVisible} transparent animationType="slide">
        <View style={styles.policyBackdrop}>
          <View
            style={[
              styles.policyCard,
              {
                backgroundColor: isDark ? '#102338' : '#FFFFFF',
                borderColor: palette.line,
              },
            ]}
          >
            <Text style={[styles.title, { color: palette.text }]}>
              Terms and Privacy
            </Text>
            <Text style={[styles.note, { color: palette.muted }]}>
              We use your profile data only to run verified matching, safety
              checks, and consent-based communication. You can request account
              and profile deletion anytime from settings.
            </Text>
            <ActionButton
              isDark={isDark}
              variant="secondary"
              label="Open Privacy Policy"
              onPress={() => Linking.openURL(PRIVACY_URL)}
            />
            <ActionButton
              isDark={isDark}
              variant="secondary"
              label="Open Terms"
              onPress={() => Linking.openURL(TERMS_URL)}
            />
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label="Close"
              onPress={() => setPolicyVisible(false)}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 70, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 20, fontWeight: '900' },
  valueTitle: { fontSize: 15, fontWeight: '800' },
  valueWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modeRow: { flexDirection: 'row', gap: 8 },
  modePill: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modeText: { fontSize: 13, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
  },
  note: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  link: { color: '#2A7A5D', fontWeight: '800' },
  policyBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,11,20,0.55)',
    justifyContent: 'flex-end',
  },
  policyCard: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
});
