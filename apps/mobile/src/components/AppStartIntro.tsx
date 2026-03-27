import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  StyleSheet,
  View,
} from 'react-native';
import { ZenvyLogo } from './ZenvyLogo';

const { width } = Dimensions.get('window');

export function AppStartIntro() {
  const fade = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.24)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const shimmer = useRef(new Animated.Value(-width)).current;

  useEffect(() => {
    const sequence = Animated.sequence([
      Animated.parallel([
        Animated.timing(fade, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.exp),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          speed: 16,
          bounciness: 8,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(shimmer, {
          toValue: width + 260,
          duration: 680,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]);

    sequence.start();
    return () => sequence.stop();
  }, [fade, logoOpacity, logoScale, shimmer]);

  return (
    <Animated.View style={[styles.overlay, { opacity: fade }]}>
      <View style={styles.center}>
        <Animated.View
          style={[
            styles.logoWrap,
            { opacity: logoOpacity, transform: [{ scale: logoScale }] },
          ]}
        >
          <ZenvyLogo size={98} withWordmark dark animated />
        </Animated.View>
      </View>
      <Animated.View
        style={[
          styles.shimmer,
          {
            transform: [{ translateX: shimmer }, { rotate: '12deg' }],
          },
        ]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#04100A',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
  },
  center: {
    alignItems: 'center',
    gap: 14,
  },
  logoWrap: { alignItems: 'center', justifyContent: 'center' },
  shimmer: {
    position: 'absolute',
    width: 120,
    height: '100%',
    backgroundColor: 'rgba(99,178,151,0.08)',
  },
});
