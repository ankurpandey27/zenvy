import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ZenvyLogo } from '../components/ZenvyLogo';
import { getPalette } from '../ui/tokens';

export function LoadingScreen({ isDark }: { isDark: boolean }) {
  const palette = getPalette(isDark);
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 2200,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    pulseLoop.start();
    return () => {
      loop.stop();
      pulseLoop.stop();
    };
  }, [spin, pulse]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const glow = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] });

  return (
    <SafeAreaView style={[styles.full, { backgroundColor: palette.bg }]}>
      <View style={styles.center}>
        <View style={styles.logoWrap}>
          <Animated.View
            style={[
              styles.halo,
              {
                backgroundColor: isDark
                  ? 'rgba(47,138,105,0.28)'
                  : 'rgba(42,122,93,0.22)',
                opacity: glow,
              },
            ]}
          />
          <Animated.View
            style={[
              styles.ring,
              {
                borderColor: isDark
                  ? 'rgba(135,156,68,0.45)'
                  : 'rgba(127,152,64,0.45)',
                transform: [{ rotate }],
              },
            ]}
          />
          <ZenvyLogo size={94} withWordmark={false} dark={isDark} animated />
        </View>
        <Text style={[styles.brand, { color: palette.text }]}>Zenvy</Text>
        <Text style={[styles.sub, { color: palette.muted }]}>Verified Dating</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  logoWrap: { width: 128, height: 128, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  ring: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 62,
    borderWidth: 2,
    borderTopColor: 'transparent',
  },
  brand: { fontSize: 36, fontWeight: '900', letterSpacing: -0.8 },
  sub: { fontSize: 14, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
});
