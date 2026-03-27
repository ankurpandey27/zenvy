import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

interface ZenvyLogoProps {
  size?: number;
  withWordmark?: boolean;
  dark?: boolean;
  animated?: boolean;
}

export function ZenvyLogo({
  size = 54,
  withWordmark = true,
  dark = false,
  animated = true,
}: ZenvyLogoProps) {
  const orb = size;
  const stroke = Math.max(4, Math.round(size * 0.1));
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) return;
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 7200,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    spinLoop.start();
    pulseLoop.start();
    return () => {
      spinLoop.stop();
      pulseLoop.stop();
    };
  }, [animated, pulse, spin]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const reverseRotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });
  const scale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.08],
  });
  const glow = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0.95],
  });

  return (
    <View style={styles.row}>
      <View style={[styles.mark, { width: orb, height: orb }]}>
        <Animated.View
          style={[
            styles.outerGlow,
            {
              width: orb * 1.08,
              height: orb * 1.08,
              borderRadius: orb * 0.54,
              opacity: glow,
            },
          ]}
        />
        <Animated.View style={{ transform: [{ scale }] }}>
          <Svg width={orb} height={orb} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id="zenvyLogoCore" x1="8" y1="92" x2="92" y2="8">
                <Stop offset="0%" stopColor="#879C44" />
                <Stop offset="45%" stopColor="#2F8A69" />
                <Stop offset="100%" stopColor="#63B297" />
              </LinearGradient>
              <RadialGradient id="zenvyLogoDepth" cx="50%" cy="35%" r="68%">
                <Stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
                <Stop offset="50%" stopColor="rgba(255,255,255,0.10)" />
                <Stop offset="100%" stopColor="rgba(5,13,26,0.42)" />
              </RadialGradient>
              <LinearGradient id="zenvyLogoGlass" x1="10" y1="14" x2="80" y2="80">
                <Stop offset="0%" stopColor="rgba(255,255,255,0.55)" />
                <Stop offset="100%" stopColor="rgba(255,255,255,0.08)" />
              </LinearGradient>
            </Defs>

            <Circle cx="50" cy="50" r="47.5" fill="url(#zenvyLogoCore)" />
            <Circle cx="50" cy="50" r="45.5" fill="url(#zenvyLogoDepth)" />
            <Circle cx="50" cy="50" r="39" fill="url(#zenvyLogoGlass)" />
            <Path
              d="M26 28H74L30 72H76"
              stroke="#FFFFFF"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M24 72V36L50 62V28"
              stroke="rgba(255,255,255,0.96)"
              strokeWidth={Math.max(3, Math.round(stroke * 0.78))}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M56 28L68 44L80 28M68 44V72"
              stroke="rgba(255,255,255,0.96)"
              strokeWidth={Math.max(3, Math.round(stroke * 0.78))}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path
              d="M70 13c2.8-3.3 8.1-2.8 10.3 0.9 2 3.5.8 8-3 10.2L70 28l-7.3-3.9c-3.8-2.2-5-6.7-3-10.2 2.2-3.7 7.5-4.2 10.3-.9z"
              fill="rgba(255,255,255,0.92)"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          style={[
            styles.orbitTrack,
            {
              width: orb,
              height: orb,
              transform: [{ rotate }],
            },
          ]}
          pointerEvents="none"
        >
          <View
            style={[
              styles.orbitDot,
              {
                width: Math.max(6, Math.round(size * 0.12)),
                height: Math.max(6, Math.round(size * 0.12)),
                borderRadius: Math.max(3, Math.round(size * 0.06)),
              },
            ]}
          />
        </Animated.View>
        <Animated.View
          style={[
            styles.orbitTrack,
            {
              width: orb * 0.78,
              height: orb * 0.78,
              transform: [{ rotate: reverseRotate }],
            },
          ]}
          pointerEvents="none"
        >
          <View
            style={[
              styles.orbitDot,
              styles.secondaryOrbitDot,
              {
                width: Math.max(4, Math.round(size * 0.09)),
                height: Math.max(4, Math.round(size * 0.09)),
                borderRadius: Math.max(2, Math.round(size * 0.045)),
              },
            ]}
          />
        </Animated.View>
      </View>

      {withWordmark ? (
        <View style={styles.wordmarkWrap}>
          <Text style={[styles.wordmark, dark && styles.wordmarkDark]}>Zenvy</Text>
          <Text style={[styles.tagline, dark && styles.taglineDark]}>
            Verified Dating
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  mark: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerGlow: {
    position: 'absolute',
    backgroundColor: 'rgba(47,138,105,0.24)',
  },
  orbitTrack: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  orbitDot: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(47,138,105,0.35)',
  },
  secondaryOrbitDot: {
    backgroundColor: '#E2EDC3',
    borderColor: 'rgba(135,156,68,0.45)',
  },
  wordmarkWrap: {
    marginLeft: 10,
  },
  wordmark: {
    color: '#0B1220',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  wordmarkDark: {
    color: '#E6F2FF',
  },
  tagline: {
    color: '#546884',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginTop: -2,
  },
  taglineDark: {
    color: '#93A69B',
  },
});
