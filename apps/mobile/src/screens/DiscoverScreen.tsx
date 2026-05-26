import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Easing,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';

import {
  BillingApi,
  DiscoverApi,
  LocationApi,
  MatchApi,
  ProfileApi,
  resolveMediaUrl,
  RewindApi,
  SafetyApi,
} from '../api/client';
import { useAppSession } from '../app-context';
import { DiscoverCard } from '../types';
import {
  AppShell,
  Badge,
  Chip,
  ConfirmSheet,
  EmptyState,
  ReportSheet,
  TopBar,
} from '../ui/primitives';
import { buildSlots, decodeError, getPalette, haptic } from '../ui/tokens';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const CARD_W = SCREEN_W - 24;
const CARD_H = SCREEN_H * 0.66;
const SWIPE_X_THRESHOLD = 100;
const SWIPE_Y_THRESHOLD = -110;
const PEEK_HEIGHT = 200;

interface RewindState { rewindCredits?: number }
type SwipeAction = 'left' | 'right' | 'super';

const TOUR_STEPS = [
  { title: 'Swipe verified profiles', body: 'Swipe left to pass, right to like, or up to super like.' },
  { title: '3 match slots', body: 'Max 3 active slots. Pending slots auto-expire in 24 hours.' },
  { title: 'Tap for more info', body: 'Tap the card bottom arrow to peek at prompts and opening moves.' },
];

// ─── Action button with size hierarchy ───────────────────────────────────────
function CircleButton({
  icon, onPress, variant = 'default', size = 52,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  variant?: 'default' | 'like' | 'pass' | 'super' | 'danger';
  size?: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.88, duration: 80, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
      Animated.timing(scale, { toValue: 1, duration: 160, useNativeDriver: true, easing: Easing.out(Easing.cubic) }),
    ]).start();
    if (variant === 'like') haptic.success();
    else if (variant === 'super') haptic.heavy();
    else haptic.medium();
    onPress();
  };

  const colorMap = {
    like: { icon: '#FFFFFF', bg: '#2F8A69', border: '#2F8A69', shadow: '#2F8A69' },
    pass: { icon: '#C96E66', bg: 'rgba(201,110,102,0.15)', border: 'rgba(201,110,102,0.4)', shadow: 'transparent' },
    super: { icon: '#63B297', bg: 'rgba(99,178,151,0.18)', border: 'rgba(99,178,151,0.45)', shadow: 'transparent' },
    danger: { icon: '#C96E66', bg: 'rgba(201,110,102,0.14)', border: 'rgba(201,110,102,0.35)', shadow: 'transparent' },
    default: { icon: '#FFFFFF', bg: 'rgba(255,255,255,0.14)', border: 'rgba(255,255,255,0.22)', shadow: 'transparent' },
  };
  const c = colorMap[variant];

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={handlePress}
        style={[
          styles.circleBtn,
          {
            width: size, height: size, borderRadius: size / 2,
            backgroundColor: c.bg, borderColor: c.border,
            shadowColor: c.shadow, shadowOpacity: variant === 'like' ? 0.45 : 0,
            shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: variant === 'like' ? 8 : 0,
          },
        ]}
      >
        <Ionicons name={icon} size={size * 0.42} color={c.icon} />
      </Pressable>
    </Animated.View>
  );
}

// ─── Background deck preview cards ───────────────────────────────────────────
function DeckPreviewCard({ card, depth }: { card: DiscoverCard; depth: number }) {
  const photo = resolveMediaUrl(card.photos?.[0] || card.primaryPhotoUrl || '');
  const scale = 1 - depth * 0.035;
  const translateY = depth * 12;
  return (
    <View
      style={[
        styles.profileCard,
        {
          transform: [{ scale }, { translateY }],
          zIndex: -depth,
          opacity: 1 - depth * 0.18,
        },
      ]}
    >
      {photo ? <Image source={{ uri: photo }} style={styles.coverImage} resizeMode="cover" /> : null}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.55)']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 0, y: 1 }}
        pointerEvents="none"
      />
    </View>
  );
}

// ─── Info peek drawer (slides up from card bottom) ────────────────────────────
function ProfilePeek({
  card, isDark, visible, onClose,
}: {
  card: DiscoverCard;
  isDark: boolean;
  visible: boolean;
  onClose: () => void;
}) {
  const palette = getPalette(isDark);
  const slideY = useRef(new Animated.Value(PEEK_HEIGHT)).current;

  useEffect(() => {
    Animated.spring(slideY, {
      toValue: visible ? 0 : PEEK_HEIGHT,
      useNativeDriver: true,
      friction: 14,
      tension: 100,
    }).start();
  }, [visible, slideY]);

  return (
    <Animated.View
      style={[
        styles.peekDrawer,
        {
          backgroundColor: isDark ? 'rgba(17,32,25,0.96)' : 'rgba(255,255,255,0.96)',
          transform: [{ translateY: slideY }],
        },
      ]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      <Pressable onPress={onClose} style={styles.peekHandle}>
        <View style={[styles.peekBar, { backgroundColor: isDark ? '#3A5A46' : '#C8D8C5' }]} />
      </Pressable>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
        {card.teaserBio ? (
          <Text style={[styles.peekBio, { color: palette.text }]}>{card.teaserBio}</Text>
        ) : null}
        {card.openingMove ? (
          <View style={[styles.peekOpener, { backgroundColor: isDark ? 'rgba(47,138,105,0.18)' : 'rgba(42,122,93,0.09)', borderColor: isDark ? '#2A4A38' : '#C0D8CC' }]}>
            <Ionicons name="sparkles-outline" size={14} color={palette.accent2} />
            <Text style={[styles.peekOpenerText, { color: palette.accent2 }]}>{card.openingMove}</Text>
          </View>
        ) : null}
        {card.matchReasons?.length > 0 ? (
          <View style={styles.peekTagRow}>
            {card.matchReasons.slice(0, 4).map((r) => (
              <View key={r} style={[styles.peekTag, { backgroundColor: isDark ? 'rgba(135,156,68,0.2)' : 'rgba(127,152,64,0.12)' }]}>
                <Text style={{ color: isDark ? '#D8EEB8' : '#4A5E18', fontSize: 12, fontWeight: '700' }}>{r}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Animated.View>
  );
}

// ─── Main DiscoverScreen ──────────────────────────────────────────────────────
export function DiscoverScreen() {
  const { isDark, session, firstTimeTourSeen, completeFirstTimeTour } = useAppSession();
  const navigation = useNavigation<any>();
  const palette = getPalette(isDark);
  const qc = useQueryClient();

  const [cardQueue, setCardQueue] = useState<DiscoverCard[]>([]);
  const [undoSeconds, setUndoSeconds] = useState(0);
  const [tourStep, setTourStep] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [locationRequested, setLocationRequested] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);
  const [blockConfirmVisible, setBlockConfirmVisible] = useState(false);
  const [peekVisible, setPeekVisible] = useState(false);
  const pan = useRef(new Animated.ValueXY()).current;
  const cardOpacity = useRef(new Animated.Value(1)).current;
  const tourVisible = !firstTimeTourSeen;

  const profileQuery = useQuery({ queryKey: ['profile-me'], queryFn: ProfileApi.me });
  const cardsQuery = useQuery({ queryKey: ['discover-cards'], queryFn: () => DiscoverApi.cards(20) });
  const matchesQuery = useQuery({ queryKey: ['matches'], queryFn: MatchApi.list });
  const rewindQuery = useQuery({ queryKey: ['rewind-state'], queryFn: () => RewindApi.state() as Promise<RewindState> });
  const subscriptionQuery = useQuery({ queryKey: ['subscription'], queryFn: BillingApi.subscription });
  const likedYouQuery = useQuery({
    queryKey: ['liked-you'],
    queryFn: DiscoverApi.likedYou,
    enabled: subscriptionQuery.data?.status === 'active',
  });
  const curatedQuery = useQuery({
    queryKey: ['curated-picks'],
    queryFn: () => DiscoverApi.curated(6),
    enabled: session.user.verified,
  });
  const crossPathsQuery = useQuery({
    queryKey: ['cross-paths'],
    queryFn: () => DiscoverApi.crossPaths(8),
    enabled: Boolean(profileQuery.data?.crossPathEnabled),
  });

  useFocusEffect(useCallback(() => {
    void qc.invalidateQueries({ queryKey: ['discover-cards'] });
    void qc.invalidateQueries({ queryKey: ['matches'] });
    void qc.invalidateQueries({ queryKey: ['profile-me'] });
    if (subscriptionQuery.data?.status === 'active') void qc.invalidateQueries({ queryKey: ['liked-you'] });
    void qc.invalidateQueries({ queryKey: ['curated-picks'] });
    if (profileQuery.data?.crossPathEnabled) void qc.invalidateQueries({ queryKey: ['cross-paths'] });
  }, [qc, profileQuery.data?.crossPathEnabled, subscriptionQuery.data?.status]));

  useEffect(() => { if (cardsQuery.data?.cards) setCardQueue(cardsQuery.data.cards); }, [cardsQuery.data]);

  useEffect(() => {
    if (undoSeconds <= 0) return;
    const timer = setInterval(() => setUndoSeconds((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(timer);
  }, [undoSeconds]);

  useEffect(() => {
    const urls = Array.from(new Set(
      cardQueue.slice(0, 6)
        .flatMap((c) => [...(c.photos || []).slice(0, 3), c.primaryPhotoUrl || ''])
        .map((u) => resolveMediaUrl(u)).filter(Boolean),
    ));
    urls.forEach((url) => void Image.prefetch(url));
  }, [cardQueue]);

  const activeProfileId = cardQueue[0]?.profileId;
  useEffect(() => { setPhotoIndex(0); setPeekVisible(false); }, [activeProfileId]);

  const activeCard = cardQueue[0] ?? null;
  const nextCard = cardQueue[1] ?? null;
  const farCard = cardQueue[2] ?? null;

  const activePhotos = useMemo(() => {
    if (!activeCard) return [];
    if (activeCard.photos?.length) return activeCard.photos;
    if (activeCard.primaryPhotoUrl) return [activeCard.primaryPhotoUrl];
    return [];
  }, [activeCard]);

  const activePhotoUrl = activePhotos[photoIndex] ? resolveMediaUrl(activePhotos[photoIndex]) : null;

  useEffect(() => {
    if (!activePhotos.length) return;
    const nextIdx = Math.min(activePhotos.length - 1, photoIndex + 1);
    const nextUrl = resolveMediaUrl(activePhotos[nextIdx]);
    if (nextUrl) void Image.prefetch(nextUrl);
  }, [activePhotos, photoIndex]);

  const locationSyncMutation = useMutation({
    mutationFn: async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('Location permission required.');
      const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const rev = await Location.reverseGeocodeAsync({ latitude: cur.coords.latitude, longitude: cur.coords.longitude });
      const city = rev[0]?.city || rev[0]?.subregion || rev[0]?.region;
      const resolved = await LocationApi.resolve({
        countryCode: rev[0]?.isoCountryCode || profileQuery.data?.countryCode,
        country: rev[0]?.country || profileQuery.data?.country,
        state: rev[0]?.region || rev[0]?.subregion || profileQuery.data?.state,
        district: rev[0]?.district || rev[0]?.subregion || profileQuery.data?.district,
        city: city || profileQuery.data?.city || 'Bengaluru',
        pincode: rev[0]?.postalCode || profileQuery.data?.pincode,
      });
      await ProfileApi.update({
        city: resolved.city || city || profileQuery.data?.city || 'Bengaluru',
        country: resolved.country, countryCode: resolved.countryCode,
        state: resolved.state, stateCode: resolved.stateCode,
        district: resolved.supportsDistricts ? resolved.district : '',
        pincode: resolved.pincode || rev[0]?.postalCode || '',
        locationLat: cur.coords.latitude, locationLng: cur.coords.longitude,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      await qc.invalidateQueries({ queryKey: ['cross-paths'] });
    },
    onError: (e) => Alert.alert('Location', decodeError(e, 'Unable to sync location')),
  });

  const hasLocation = typeof profileQuery.data?.locationLat === 'number' && typeof profileQuery.data?.locationLng === 'number';
  const hasProfile = Boolean(profileQuery.data);

  useEffect(() => {
    if (locationRequested || !session.user.verified || !hasProfile || hasLocation) return;
    setLocationRequested(true);
    locationSyncMutation.mutate();
  }, [hasLocation, hasProfile, locationRequested, locationSyncMutation, session.user.verified]);

  const consumeTopCard = (profileId: string) => {
    setCardQueue((prev) => prev[0]?.profileId === profileId ? prev.slice(1) : prev.filter((c) => c.profileId !== profileId));
  };

  const resetCardPosition = () => {
    Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false, friction: 7, tension: 70 }).start();
  };

  const animateSwipe = (action: SwipeAction, callback: () => void) => {
    const target = action === 'left' ? { x: -500, y: 60 } : action === 'right' ? { x: 500, y: 60 } : { x: 0, y: -620 };
    Animated.parallel([
      Animated.timing(pan, { toValue: target, duration: 200, useNativeDriver: false, easing: Easing.out(Easing.cubic) }),
      Animated.timing(cardOpacity, { toValue: 0, duration: 180, useNativeDriver: false }),
    ]).start(() => {
      pan.setValue({ x: 0, y: 0 });
      cardOpacity.setValue(1);
      callback();
    });
  };

  const swipeMutation = useMutation({
    mutationFn: ({ action, profileId }: { action: SwipeAction; profileId: string }) =>
      DiscoverApi.swipe({ profileId, action, idempotencyKey: `${Date.now()}-${Math.random().toString(36).slice(2)}` }),
    onSuccess: async (result, vars) => {
      if (vars.action === 'left') setUndoSeconds(6);
      if (result.matched) { haptic.success(); Alert.alert("It's a match! 🎉", 'Go to Matches to unlock chat.'); }
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['liked-you'] });
      if (cardQueue.length <= 2) await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    },
    onError: async (e) => {
      Alert.alert('Swipe', decodeError(e, 'Swipe failed'));
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    },
  });

  const performSwipe = (action: SwipeAction) => {
    if (!activeCard || swipeMutation.isPending) return;
    setPeekVisible(false);
    const profileId = activeCard.profileId;
    animateSwipe(action, () => consumeTopCard(profileId));
    swipeMutation.mutate({ action, profileId });
  };

  const panResponder = require('react-native').PanResponder.create({
    onStartShouldSetPanResponder: () => Boolean(activeCard) && !peekVisible,
    onMoveShouldSetPanResponder: (_, g: any) => !peekVisible && (Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8),
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_: any, g: any) => {
      if (g.dx > SWIPE_X_THRESHOLD) return performSwipe('right');
      if (g.dx < -SWIPE_X_THRESHOLD) return performSwipe('left');
      if (g.dy < SWIPE_Y_THRESHOLD) return performSwipe('super');
      resetCardPosition();
    },
  });

  const doUndo = async () => {
    try {
      haptic.medium();
      await RewindApi.instantUndo();
      setUndoSeconds(0);
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    } catch (e) { Alert.alert('Rewind', decodeError(e, 'Instant undo failed')); }
  };

  const doDeepRewind = async () => {
    try {
      haptic.medium();
      await RewindApi.deep();
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    } catch (e) { Alert.alert('Rewind', decodeError(e, 'Deep rewind failed')); }
  };

  const blockMutation = useMutation({
    mutationFn: (profileId: string) => DiscoverApi.blockProfile(profileId, 'blocked_from_discover'),
    onSuccess: async () => {
      if (activeCard) consumeTopCard(activeCard.profileId);
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      await qc.invalidateQueries({ queryKey: ['liked-you'] });
    },
    onError: (e) => Alert.alert('Block', decodeError(e, 'Unable to block profile')),
  });

  const reportMutation = useMutation({
    mutationFn: (reasonCategory: string) =>
      SafetyApi.report({
        targetUserId: activeCard!.userId,
        source: 'discover',
        reasonCategory: reasonCategory as any,
        detail: 'Reported from discover deck.',
      }),
    onSuccess: () => { setReportVisible(false); Alert.alert('Reported', 'Sent to moderation review.'); },
    onError: (e) => Alert.alert('Report', decodeError(e, 'Unable to report profile')),
  });

  const slots = buildSlots(matchesQuery.data || []);
  const rotate = pan.x.interpolate({ inputRange: [-240, 0, 240], outputRange: ['-14deg', '0deg', '14deg'] });
  const likeOpacity = pan.x.interpolate({ inputRange: [20, 110], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOpacity = pan.x.interpolate({ inputRange: [-110, -20], outputRange: [1, 0], extrapolate: 'clamp' });
  const superOpacity = pan.y.interpolate({ inputRange: [-180, -60], outputRange: [1, 0], extrapolate: 'clamp' });

  const closeTour = async () => { haptic.light(); await completeFirstTimeTour(); };
  const nextTourStep = async () => {
    haptic.light();
    if (tourStep >= TOUR_STEPS.length - 1) return closeTour();
    setTourStep((p) => p + 1);
  };

  const isSubscribed = subscriptionQuery.data?.status === 'active';
  const rewindCredits = (rewindQuery.data as RewindState)?.rewindCredits ?? 0;

  return (
    <AppShell isDark={isDark} noScroll>
      <View style={styles.container}>

        {/* ── Header ── */}
        <View style={styles.header}>
          <TopBar
            isDark={isDark}
            title="Discover"
            badge={`${slots.filter((s) => s.state !== 'open').length}/3`}
            tone={slots.filter((s) => s.state !== 'open').length >= 3 ? 'warn' : 'good'}
          />
        </View>

        {/* ── Banners ── */}
        {!session.user.verified ? (
          <Pressable
            onPress={() => navigation.navigate('More')}
            style={[styles.banner, { backgroundColor: isDark ? 'rgba(211,175,89,0.16)' : 'rgba(207,166,74,0.10)', borderColor: isDark ? '#8A6922' : '#CFA64A' }]}
          >
            <Ionicons name="shield-outline" size={15} color={isDark ? '#D3AF59' : '#8A6922'} />
            <Text style={{ color: isDark ? '#D3AF59' : '#8A6922', fontWeight: '700', fontSize: 13, flex: 1 }}>
              Verify your profile to start swiping
            </Text>
            <Text style={{ color: isDark ? '#D3AF59' : '#8A6922', fontWeight: '900', fontSize: 13 }}>→</Text>
          </Pressable>
        ) : session.user.verified && !hasLocation ? (
          <Pressable
            onPress={() => locationSyncMutation.mutate()}
            disabled={locationSyncMutation.isPending}
            style={[styles.banner, { backgroundColor: isDark ? 'rgba(47,138,105,0.13)' : 'rgba(42,122,93,0.07)', borderColor: palette.line }]}
          >
            <Ionicons name="location-outline" size={15} color={palette.accent2} />
            <Text style={{ color: palette.text, fontWeight: '700', fontSize: 13, flex: 1 }}>Enable location for better matches</Text>
            <Text style={{ color: palette.accent2, fontWeight: '900', fontSize: 13 }}>
              {locationSyncMutation.isPending ? '...' : 'Enable →'}
            </Text>
          </Pressable>
        ) : null}

        {/* ── Deck ── */}
        <View style={styles.deckArea}>
          {farCard ? <DeckPreviewCard card={farCard} depth={2} /> : null}
          {nextCard ? <DeckPreviewCard card={nextCard} depth={1} /> : null}

          {activeCard ? (
            <Animated.View
              style={[
                styles.profileCard,
                {
                  transform: [...pan.getTranslateTransform(), { rotate }],
                  opacity: cardOpacity,
                },
              ]}
              {...panResponder.panHandlers}
            >
              {/* Cover photo */}
              {activePhotoUrl ? (
                <Image source={{ uri: activePhotoUrl }} style={styles.coverImage} resizeMode="cover" />
              ) : (
                <View style={[styles.coverImage, { backgroundColor: isDark ? '#1C3529' : '#D4E8D0' }]} />
              )}

              {/* Deep gradient overlay */}
              <LinearGradient
                colors={['transparent', 'transparent', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.88)']}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0.35 }}
                end={{ x: 0, y: 1 }}
                pointerEvents="none"
              />

              {/* Photo progress bars */}
              <View style={styles.photoProgressWrap}>
                {(activePhotos.length ? activePhotos : ['placeholder']).map((_, i) => (
                  <View key={i} style={[styles.photoProgressTrack, { backgroundColor: i <= photoIndex ? '#FFFFFF' : 'rgba(255,255,255,0.32)' }]} />
                ))}
              </View>

              {/* Photo tap zones */}
              <View style={styles.photoTapZones}>
                <Pressable style={styles.photoTapHalf} onPress={() => { haptic.selection(); setPhotoIndex((v) => Math.max(0, v - 1)); }} />
                <Pressable style={styles.photoTapHalf} onPress={() => { haptic.selection(); setPhotoIndex((v) => Math.min(activePhotos.length - 1, v + 1)); }} />
              </View>

              {/* Top badges row */}
              <View style={styles.cardTopRow}>
                <View style={styles.trustBadge}>
                  <Ionicons name="shield-checkmark" size={11} color="#3BA37B" />
                  <Text style={styles.trustText}>{activeCard.trustScore}%</Text>
                </View>
                {activeCard.crossPathAt ? (
                  <View style={styles.crossPathBadge}>
                    <Ionicons name="navigate" size={10} color="#63B297" />
                    <Text style={styles.crossPathText}>Crossed paths</Text>
                  </View>
                ) : null}
                <View style={{ flex: 1 }} />
                <Text style={styles.photoCounter}>
                  {Math.min(photoIndex + 1, Math.max(activePhotos.length, 1))}/{Math.max(activePhotos.length, 1)}
                </Text>
              </View>

              {/* Swipe direction labels */}
              <Animated.View style={[styles.labelBadge, styles.labelLike, { opacity: likeOpacity }]}>
                <Ionicons name="heart" size={18} color="#3BA37B" />
                <Text style={[styles.labelText, { color: '#3BA37B' }]}>LIKE</Text>
              </Animated.View>
              <Animated.View style={[styles.labelBadge, styles.labelNope, { opacity: nopeOpacity }]}>
                <Ionicons name="close" size={18} color="#C96E66" />
                <Text style={[styles.labelText, { color: '#C96E66' }]}>PASS</Text>
              </Animated.View>
              <Animated.View style={[styles.labelBadge, styles.labelSuper, { opacity: superOpacity }]}>
                <Ionicons name="flash" size={18} color="#63B297" />
                <Text style={[styles.labelText, { color: '#63B297' }]}>SUPER</Text>
              </Animated.View>

              {/* Profile info */}
              <View style={styles.profileInfo}>
                <View style={styles.profileNameRow}>
                  <Text style={styles.profileName} numberOfLines={1}>{activeCard.maskedName}, {activeCard.age}</Text>
                  <View style={styles.matchScorePill}>
                    <Text style={styles.matchScoreText}>{activeCard.compatibilityScore}%</Text>
                  </View>
                </View>
                <View style={styles.profileMetaRow}>
                  <Ionicons name="location-outline" size={13} color="rgba(255,255,255,0.75)" />
                  <Text style={styles.profileMeta}>{activeCard.city}</Text>
                  {typeof activeCard.distanceKm === 'number' ? (
                    <Text style={styles.profileMeta}> · {activeCard.distanceKm} km</Text>
                  ) : null}
                </View>
                <View style={styles.chipRow}>
                  {activeCard.intents.slice(0, 2).map((t) => <Chip key={t} isDark={true}>{t}</Chip>)}
                  {activeCard.interests.slice(0, 2).map((t) => <Chip key={t} isDark={true}>{t}</Chip>)}
                </View>

                {/* Peek toggle */}
                <Pressable
                  onPress={() => { haptic.selection(); setPeekVisible((v) => !v); }}
                  style={styles.peekToggle}
                >
                  <Ionicons
                    name={peekVisible ? 'chevron-down' : 'chevron-up'}
                    size={14}
                    color="rgba(255,255,255,0.65)"
                  />
                  <Text style={styles.peekToggleText}>
                    {peekVisible ? 'Less' : 'More info'}
                  </Text>
                </Pressable>
              </View>

              {/* Peek drawer */}
              {activeCard ? (
                <ProfilePeek
                  card={activeCard}
                  isDark={isDark}
                  visible={peekVisible}
                  onClose={() => setPeekVisible(false)}
                />
              ) : null}

              {/* Swipe hint (first-time only) */}
              {!firstTimeTourSeen ? (
                <Text style={styles.swipeHint}>← pass · like → · super ↑</Text>
              ) : null}
            </Animated.View>
          ) : (
            /* Empty deck */
            <View style={[styles.profileCard, { justifyContent: 'center', alignItems: 'center', backgroundColor: isDark ? '#112019' : '#FFFFFF' }]}>
              <EmptyState
                isDark={isDark}
                icon="flame-outline"
                title="You're all caught up"
                subtitle="New verified profiles appear regularly. Come back soon."
                action={() => qc.invalidateQueries({ queryKey: ['discover-cards'] })}
                actionLabel="Refresh"
              />
            </View>
          )}
        </View>

        {/* ── Action buttons ── */}
        <View style={styles.actionRow}>
          <CircleButton icon="close-outline" variant="pass" size={52} onPress={() => performSwipe('left')} />
          <CircleButton icon="refresh-outline" variant="default" size={44} onPress={doDeepRewind} />
          <CircleButton icon="heart" variant="like" size={64} onPress={() => performSwipe('right')} />
          <CircleButton icon="flash-outline" variant="super" size={44} onPress={() => performSwipe('super')} />
          <CircleButton icon="flag-outline" variant="danger" size={52} onPress={() => setReportVisible(true)} />
        </View>

        {/* ── Bottom info strip ── */}
        <View style={styles.bottomStrip}>
          {undoSeconds > 0 ? (
            <Pressable
              onPress={doUndo}
              style={[styles.stripRow, { backgroundColor: isDark ? 'rgba(47,138,105,0.2)' : 'rgba(42,122,93,0.10)', borderColor: palette.accent2 }]}
            >
              <Ionicons name="arrow-undo" size={14} color={palette.accent2} />
              <Text style={{ color: palette.accent2, fontWeight: '800', fontSize: 13 }}>Undo ({undoSeconds}s)</Text>
            </Pressable>
          ) : null}

          {!isSubscribed ? (
            <Pressable
              onPress={() => navigation.navigate('More', { screen: 'Billing' })}
              style={[styles.stripRow, { backgroundColor: isDark ? '#172A21' : '#EEF5EA', borderColor: palette.line }]}
            >
              <Ionicons name="heart" size={14} color={palette.danger} />
              <Text style={{ color: palette.text, fontWeight: '700', fontSize: 12, flex: 1 }}>See who liked you</Text>
              <Text style={{ color: palette.accent2, fontWeight: '800', fontSize: 12 }}>Unlock →</Text>
            </Pressable>
          ) : likedYouQuery.data?.length ? (
            <View style={[styles.stripRow, { backgroundColor: isDark ? 'rgba(47,138,105,0.13)' : 'rgba(42,122,93,0.07)', borderColor: palette.accent2 }]}>
              <Ionicons name="heart" size={14} color={palette.accent2} />
              <Text style={{ color: palette.accent2, fontWeight: '800', fontSize: 12 }}>{likedYouQuery.data.length} people liked you</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* ── Tour overlay ── */}
      {tourVisible ? (
        <View style={styles.tourOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={nextTourStep} />
          <View style={[styles.tourCard, { backgroundColor: isDark ? '#172A21' : '#FFFFFF', borderColor: palette.line }]}>
            <View style={styles.tourDots}>
              {TOUR_STEPS.map((_, i) => (
                <View key={i} style={[styles.tourDot, { backgroundColor: i === tourStep ? palette.accent2 : palette.line, width: i === tourStep ? 20 : 8 }]} />
              ))}
            </View>
            <Text style={[styles.tourTitle, { color: palette.text }]}>{TOUR_STEPS[tourStep].title}</Text>
            <Text style={[styles.tourBody, { color: palette.muted }]}>{TOUR_STEPS[tourStep].body}</Text>
            <Pressable onPress={nextTourStep} style={[styles.tourBtn, { backgroundColor: palette.accent2 }]}>
              <Text style={styles.tourBtnText}>{tourStep >= TOUR_STEPS.length - 1 ? 'Got it 👍' : 'Next'}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* ── Sheets ── */}
      <ReportSheet
        isDark={isDark}
        visible={reportVisible}
        onClose={() => setReportVisible(false)}
        onReport={(reason) => reportMutation.mutate(reason)}
        isPending={reportMutation.isPending}
      />
      <ConfirmSheet
        isDark={isDark}
        visible={blockConfirmVisible}
        title="Block this profile?"
        message="They won't appear in your discover feed and won't be able to match with you."
        confirmLabel="Block"
        onConfirm={() => {
          setBlockConfirmVisible(false);
          if (activeCard) blockMutation.mutate(activeCard.profileId);
        }}
        onCancel={() => setBlockConfirmVisible(false)}
        danger
      />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 12, paddingTop: 6 },
  header: { paddingBottom: 6 },
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9,
    marginBottom: 6,
  },
  deckArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  // Card
  profileCard: {
    position: 'absolute',
    width: CARD_W, height: CARD_H,
    borderRadius: 28, overflow: 'hidden',
    backgroundColor: '#0E1F17',
    shadowColor: '#000', shadowOpacity: 0.38, shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 }, elevation: 14,
  },
  coverImage: { ...StyleSheet.absoluteFillObject },

  // Photo progress
  photoProgressWrap: {
    position: 'absolute', top: 14, left: 14, right: 14,
    flexDirection: 'row', gap: 5,
  },
  photoProgressTrack: { flex: 1, height: 3, borderRadius: 2 },
  photoTapZones: { ...StyleSheet.absoluteFillObject, flexDirection: 'row' },
  photoTapHalf: { flex: 1 },

  // Top badge row
  cardTopRow: {
    position: 'absolute', top: 28, left: 14, right: 14,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  trustBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 999,
    paddingHorizontal: 9, paddingVertical: 4,
  },
  trustText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  crossPathBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 999,
    paddingHorizontal: 9, paddingVertical: 4,
  },
  crossPathText: { color: '#63B297', fontSize: 11, fontWeight: '800' },
  photoCounter: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '700' },

  // Swipe labels — pill style
  labelBadge: {
    position: 'absolute', top: 70,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 9,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 999, borderWidth: 2,
  },
  labelLike: { left: 20, borderColor: '#3BA37B', transform: [{ rotate: '-18deg' }] },
  labelNope: { right: 20, borderColor: '#C96E66', transform: [{ rotate: '18deg' }] },
  labelSuper: { alignSelf: 'center', left: '28%', borderColor: '#63B297', transform: [{ rotate: '-10deg' }] },
  labelText: { fontSize: 16, fontWeight: '900', letterSpacing: 1.5 },

  // Profile info overlay
  profileInfo: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: 16, paddingBottom: 14, paddingTop: 10, gap: 5,
  },
  profileNameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  profileName: { color: '#FFFFFF', fontSize: 26, fontWeight: '900', flex: 1, textShadowColor: 'rgba(0,0,0,0.4)', textShadowRadius: 4 },
  matchScorePill: {
    backgroundColor: '#2F8A69', borderRadius: 999,
    paddingHorizontal: 9, paddingVertical: 4,
  },
  matchScoreText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  profileMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  profileMeta: { color: 'rgba(255,255,255,0.80)', fontSize: 13, fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  peekToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 2 },
  peekToggleText: { color: 'rgba(255,255,255,0.60)', fontSize: 12, fontWeight: '700' },
  swipeHint: {
    position: 'absolute', bottom: -26, alignSelf: 'center',
    color: 'rgba(255,255,255,0.45)', fontSize: 11, fontWeight: '600',
  },

  // Peek drawer
  peekDrawer: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    paddingHorizontal: 16, paddingBottom: 12, maxHeight: PEEK_HEIGHT,
    overflow: 'hidden',
  },
  peekHandle: { alignItems: 'center', paddingTop: 10, paddingBottom: 8 },
  peekBar: { width: 36, height: 4, borderRadius: 2 },
  peekBio: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  peekOpener: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    borderWidth: 1, borderRadius: 12, padding: 10,
  },
  peekOpenerText: { flex: 1, fontSize: 13, fontWeight: '700', lineHeight: 18 },
  peekTagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  peekTag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },

  // Action buttons
  actionRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 14, paddingVertical: 12,
  },
  circleBtn: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },

  // Bottom strip
  bottomStrip: { gap: 6, paddingBottom: 88 },
  stripRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 9,
  },

  // Tour
  tourOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(4,10,7,0.72)',
    justifyContent: 'flex-end',
    zIndex: 100,
  },
  tourCard: {
    margin: 16, borderRadius: 24, borderWidth: 1,
    padding: 20, gap: 10, marginBottom: 100,
  },
  tourDots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  tourDot: { height: 8, borderRadius: 4 },
  tourTitle: { fontSize: 20, fontWeight: '900' },
  tourBody: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  tourBtn: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  tourBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
