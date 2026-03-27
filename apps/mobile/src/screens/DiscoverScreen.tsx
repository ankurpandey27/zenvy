import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
import { ActionButton, AppShell, Badge, Card, Chip, TopBar } from '../ui/primitives';
import { buildSlots, decodeError, getPalette } from '../ui/tokens';

interface RewindState {
  rewindCredits?: number;
}

type SwipeAction = 'left' | 'right' | 'super';
const SWIPE_X_THRESHOLD = 110;
const SWIPE_Y_THRESHOLD = -120;

const TOUR_STEPS = [
  {
    title: 'Swipe verified profiles',
    body: 'Use left/right/up gestures. If you have open slots, you can keep swiping with no daily cap.',
  },
  {
    title: '3 match slots',
    body: 'Maximum 3 active slots. Pending unmatched slots auto-expire in 24 hours.',
  },
  {
    title: 'Paid Liked You list',
    body: 'Active paid plan unlocks full incoming likes so you can accept or remove instantly.',
  },
];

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
  const pan = useRef(new Animated.ValueXY()).current;
  const tourVisible = !firstTimeTourSeen;

  const profileQuery = useQuery({ queryKey: ['profile-me'], queryFn: ProfileApi.me });
  const cardsQuery = useQuery({
    queryKey: ['discover-cards'],
    queryFn: () => DiscoverApi.cards(20),
  });
  const matchesQuery = useQuery({ queryKey: ['matches'], queryFn: MatchApi.list });
  const rewindQuery = useQuery({
    queryKey: ['rewind-state'],
    queryFn: () => RewindApi.state() as Promise<RewindState>,
  });
  const subscriptionQuery = useQuery({
    queryKey: ['subscription'],
    queryFn: BillingApi.subscription,
  });
  const likedYouQuery = useQuery({
    queryKey: ['liked-you'],
    queryFn: DiscoverApi.likedYou,
    enabled: Boolean(subscriptionQuery.data?.status === 'active'),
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

  useFocusEffect(
    useCallback(() => {
      void qc.invalidateQueries({ queryKey: ['discover-cards'] });
      void qc.invalidateQueries({ queryKey: ['matches'] });
      void qc.invalidateQueries({ queryKey: ['profile-me'] });
      if (subscriptionQuery.data?.status === 'active') {
        void qc.invalidateQueries({ queryKey: ['liked-you'] });
      }
      void qc.invalidateQueries({ queryKey: ['curated-picks'] });
      if (profileQuery.data?.crossPathEnabled) {
        void qc.invalidateQueries({ queryKey: ['cross-paths'] });
      }
    }, [
      qc,
      profileQuery.data?.crossPathEnabled,
      subscriptionQuery.data?.status,
    ]),
  );

  useEffect(() => {
    if (cardsQuery.data?.cards) {
      setCardQueue(cardsQuery.data.cards);
    }
  }, [cardsQuery.data]);

  useEffect(() => {
    if (undoSeconds <= 0) return;
    const timer = setInterval(() => setUndoSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [undoSeconds]);

  useEffect(() => {
    const urls = Array.from(
      new Set(
        cardQueue
          .slice(0, 6)
          .flatMap((card) => [
            ...(card.photos || []).slice(0, 3),
            card.primaryPhotoUrl || '',
          ])
          .map((item) => resolveMediaUrl(item))
          .filter((item) => Boolean(item)),
      ),
    );
    urls.forEach((url) => {
      void Image.prefetch(url);
    });
  }, [cardQueue]);

  const activeProfileId = cardQueue[0]?.profileId;
  useEffect(() => {
    setPhotoIndex(0);
  }, [activeProfileId]);

  const activeCard = cardQueue[0] ?? null;
  const nextCard = cardQueue[1] ?? null;
  const farCard = cardQueue[2] ?? null;
  const activePhotos = useMemo(() => {
    if (!activeCard) return [];
    if (activeCard.photos?.length) return activeCard.photos;
    if (activeCard.primaryPhotoUrl) return [activeCard.primaryPhotoUrl];
    return [];
  }, [activeCard]);
  const activePhotoUrl = activePhotos[photoIndex]
    ? resolveMediaUrl(activePhotos[photoIndex])
    : null;

  useEffect(() => {
    if (!activePhotos.length) return;
    const nextIndex = Math.min(activePhotos.length - 1, photoIndex + 1);
    const nextUrl = resolveMediaUrl(activePhotos[nextIndex]);
    if (nextUrl) {
      void Image.prefetch(nextUrl);
    }
  }, [activePhotos, photoIndex]);

  const locationSyncMutation = useMutation({
    mutationFn: async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new Error('Location permission is required for nearby discover and cross paths.');
      }
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const reverse = await Location.reverseGeocodeAsync({
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      });
      const detectedCity =
        reverse[0]?.city || reverse[0]?.subregion || reverse[0]?.region;
      const resolved = await LocationApi.resolve({
        countryCode: reverse[0]?.isoCountryCode || profileQuery.data?.countryCode,
        country: reverse[0]?.country || profileQuery.data?.country,
        state:
          reverse[0]?.region ||
          reverse[0]?.subregion ||
          profileQuery.data?.state,
        district:
          reverse[0]?.district ||
          reverse[0]?.subregion ||
          profileQuery.data?.district,
        city: detectedCity || profileQuery.data?.city || 'Bengaluru',
        pincode: reverse[0]?.postalCode || profileQuery.data?.pincode,
      });
      await ProfileApi.update({
        city: resolved.city || detectedCity || profileQuery.data?.city || 'Bengaluru',
        country: resolved.country,
        countryCode: resolved.countryCode,
        state: resolved.state,
        stateCode: resolved.stateCode,
        district: resolved.supportsDistricts ? resolved.district : '',
        pincode: resolved.pincode || reverse[0]?.postalCode || '',
        locationLat: current.coords.latitude,
        locationLng: current.coords.longitude,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      await qc.invalidateQueries({ queryKey: ['cross-paths'] });
    },
    onError: (error) => {
      Alert.alert('Location', decodeError(error, 'Unable to sync location'));
    },
  });

  const hasLocation =
    typeof profileQuery.data?.locationLat === 'number' &&
    typeof profileQuery.data?.locationLng === 'number';
  const hasProfile = Boolean(profileQuery.data);

  useEffect(() => {
    if (locationRequested) return;
    if (!session.user.verified) return;
    if (!hasProfile) return;
    if (hasLocation) return;
    setLocationRequested(true);
    locationSyncMutation.mutate();
  }, [
    hasLocation,
    hasProfile,
    locationRequested,
    locationSyncMutation,
    session.user.verified,
  ]);

  const consumeTopCard = (profileId: string) => {
    setCardQueue((prev) =>
      prev[0]?.profileId === profileId
        ? prev.slice(1)
        : prev.filter((card) => card.profileId !== profileId),
    );
  };

  const prioritizeCurated = (profileId: string) => {
    const prioritized = (curatedQuery.data || []).find((card) => card.profileId === profileId);
    if (!prioritized) return;
    setCardQueue((prev) => {
      const next = prev.filter((card) => card.profileId !== profileId);
      return [prioritized, ...next];
    });
    setPhotoIndex(0);
  };

  const resetCardPosition = () => {
    Animated.spring(pan, {
      toValue: { x: 0, y: 0 },
      useNativeDriver: false,
      friction: 7,
      tension: 70,
    }).start();
  };

  const animateSwipe = (action: SwipeAction, callback: () => void) => {
    const target =
      action === 'left'
        ? { x: -460, y: 40 }
        : action === 'right'
          ? { x: 460, y: 40 }
          : { x: 0, y: -560 };
    Animated.timing(pan, {
      toValue: target,
      duration: 220,
      useNativeDriver: false,
    }).start(() => {
      pan.setValue({ x: 0, y: 0 });
      callback();
    });
  };

  const swipeMutation = useMutation({
    mutationFn: ({ action, profileId }: { action: SwipeAction; profileId: string }) =>
      DiscoverApi.swipe({
        profileId,
        action,
        idempotencyKey: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      }),
    onSuccess: async (result, vars) => {
      if (vars.action === 'left') setUndoSeconds(6);
      if (result.matched) {
        Alert.alert('Match found', 'Go to Matches and open chat.');
      }
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['liked-you'] });
      if (cardQueue.length <= 2) {
        await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      }
    },
    onError: async (error) => {
      Alert.alert('Swipe', decodeError(error, 'Swipe failed'));
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    },
  });

  const performSwipe = (action: SwipeAction) => {
    if (!activeCard || swipeMutation.isPending) return;
    const profileId = activeCard.profileId;
    animateSwipe(action, () => consumeTopCard(profileId));
    swipeMutation.mutate({ action, profileId });
  };

  const goPrevPhoto = () => {
    if (!activePhotos.length) return;
    setPhotoIndex((value) => Math.max(0, value - 1));
  };

  const goNextPhoto = () => {
    if (!activePhotos.length) return;
    setPhotoIndex((value) => Math.min(activePhotos.length - 1, value + 1));
  };

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => Boolean(activeCard),
    onMoveShouldSetPanResponder: (_, gesture) =>
      Math.abs(gesture.dx) > 8 || Math.abs(gesture.dy) > 8,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
      useNativeDriver: false,
    }),
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dx > SWIPE_X_THRESHOLD) return performSwipe('right');
      if (gesture.dx < -SWIPE_X_THRESHOLD) return performSwipe('left');
      if (gesture.dy < SWIPE_Y_THRESHOLD) return performSwipe('super');
      resetCardPosition();
    },
  });

  const doUndo = async () => {
    try {
      await RewindApi.instantUndo();
      setUndoSeconds(0);
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    } catch (error) {
      Alert.alert('Rewind', decodeError(error, 'Instant undo failed'));
    }
  };

  const doDeepRewind = async () => {
    try {
      await RewindApi.deep();
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    } catch (error) {
      Alert.alert('Rewind', decodeError(error, 'Deep rewind failed'));
    }
  };

  const blockMutation = useMutation({
    mutationFn: (profileId: string) =>
      DiscoverApi.blockProfile(profileId, 'blocked_from_discover'),
    onSuccess: async () => {
      if (activeCard) consumeTopCard(activeCard.profileId);
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      await qc.invalidateQueries({ queryKey: ['liked-you'] });
      Alert.alert('Blocked', 'Profile blocked and removed from recommendations.');
    },
    onError: (error) => Alert.alert('Block', decodeError(error, 'Unable to block profile')),
  });

  const likedYouActionMutation = useMutation({
    mutationFn: ({
      profileId,
      action,
    }: {
      profileId: string;
      action: 'accept' | 'remove';
    }) => DiscoverApi.respondLikedYou({ profileId, action }),
    onSuccess: async (result, vars) => {
      if (vars.action === 'accept' && result?.matched) {
        Alert.alert('Matched', 'You matched from Liked You list.');
      }
      await qc.invalidateQueries({ queryKey: ['liked-you'] });
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    },
    onError: (error) =>
      Alert.alert('Liked You', decodeError(error, 'Unable to update like')),
  });

  const reportMutation = useMutation({
    mutationFn: (payload: {
      targetUserId: string;
      reasonCategory:
        | 'fake_profile'
        | 'harassment'
        | 'abusive_language'
        | 'inappropriate_content'
        | 'offline_safety'
        | 'other';
      detail: string;
    }) =>
      SafetyApi.report({
        targetUserId: payload.targetUserId,
        source: 'discover',
        reasonCategory: payload.reasonCategory,
        detail: payload.detail,
      }),
    onSuccess: () =>
      Alert.alert('Reported', 'The profile has been sent to moderation review.'),
    onError: (error) =>
      Alert.alert('Report', decodeError(error, 'Unable to report profile')),
  });

  const slots = buildSlots(matchesQuery.data || []);
  const conversationStyle =
    profileQuery.data?.personalityTags
      ?.find((item) => item.startsWith('style:'))
      ?.split(':')[1] || 'warm';
  const datePace =
    profileQuery.data?.lifestyleTags
      ?.find((item) => item.startsWith('pace:'))
      ?.split(':')[1] || 'balanced';
  const rotate = pan.x.interpolate({
    inputRange: [-220, 0, 220],
    outputRange: ['-13deg', '0deg', '13deg'],
  });
  const likeOpacity = pan.x.interpolate({
    inputRange: [20, 120],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const nopeOpacity = pan.x.interpolate({
    inputRange: [-120, -20],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const superOpacity = pan.y.interpolate({
    inputRange: [-180, -60],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const closeTour = async () => completeFirstTimeTour();
  const nextTourStep = async () => {
    if (tourStep >= TOUR_STEPS.length - 1) return closeTour();
    setTourStep((prev) => prev + 1);
  };

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="Discover" badge={`${slots.filter((s) => s.state !== 'open').length}/3 slots used`} />

      <Card isDark={isDark} soft>
        <View style={styles.filterHeader}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Discovery mode</Text>
          <Badge isDark={isDark} tone="good">No spinner flow</Badge>
        </View>
        <View style={styles.chips}>
          <Chip isDark={isDark}>Style: {conversationStyle}</Chip>
          <Chip isDark={isDark}>Pace: {datePace}</Chip>
          <Chip isDark={isDark}>
            Radius: {profileQuery.data?.maxDistanceKm || 80}km
          </Chip>
          <Chip isDark={isDark}>
            Age: {profileQuery.data?.preferredAgeMin || 21}-
            {profileQuery.data?.preferredAgeMax || 32}
          </Chip>
          <Chip isDark={isDark}>
            {profileQuery.data?.ageDealbreaker ? 'Strict age' : 'Flexible age'}
          </Chip>
          <Chip isDark={isDark}>
            {profileQuery.data?.distanceDealbreaker
              ? 'Strict distance'
              : 'Flexible distance'}
          </Chip>
          <Chip isDark={isDark}>
            {profileQuery.data?.showPeopleOutsidePreferences === false
              ? 'Stay in preferences'
              : 'Broaden when pool is low'}
          </Chip>
          {profileQuery.data?.travelModeEnabled &&
          profileQuery.data?.travelModeCity ? (
            <Chip isDark={isDark}>
              Travel mode: {profileQuery.data.travelModeCity}
            </Chip>
          ) : null}
        </View>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Profiles are preloaded in queue so swipe stays smooth even on weak networks.
        </Text>
      </Card>

      {!session.user.verified ? (
        <Card isDark={isDark} soft>
          <Text style={{ color: palette.warning, fontWeight: '800', fontSize: 15 }}>
            Verification pending. Complete verification in Safety tab.
          </Text>
        </Card>
      ) : null}

      {session.user.verified &&
      (typeof profileQuery.data?.locationLat !== 'number' ||
        typeof profileQuery.data?.locationLng !== 'number') ? (
        <Card isDark={isDark} soft>
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Enable location for better discover
          </Text>
          <Text style={[styles.meta, { color: palette.muted }]}>
            Location helps rank nearby profiles and unlock Cross Paths like Happn.
          </Text>
          <ActionButton
            isDark={isDark}
            label={locationSyncMutation.isPending ? 'Syncing location...' : 'Enable location'}
            onPress={() => locationSyncMutation.mutate()}
            disabled={locationSyncMutation.isPending}
          />
        </Card>
      ) : null}

      {curatedQuery.data?.length ? (
        <Card isDark={isDark} soft>
          <View style={styles.filterHeader}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>Curated picks</Text>
            <Badge isDark={isDark} tone="hot">High fit</Badge>
          </View>
          <Text style={[styles.meta, { color: palette.muted }]}>
            A shortlist ranked higher on compatibility, trust, and profile quality.
          </Text>
          <View style={styles.curatedList}>
            {curatedQuery.data.slice(0, 3).map((card) => {
              const photo = resolveMediaUrl(card.photos?.[0] || card.primaryPhotoUrl || '');
              return (
                <View
                  key={`curated-${card.profileId}`}
                  style={[
                    styles.curatedCard,
                    {
                      borderColor: palette.line,
                      backgroundColor: isDark ? '#112019' : '#FFFFFF',
                    },
                  ]}
                >
                  {photo ? <Image source={{ uri: photo }} style={styles.curatedPhoto} /> : null}
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[styles.cardTitle, { color: palette.text }]}>
                      {card.maskedName}, {card.age}
                    </Text>
                    <Text style={[styles.meta, { color: palette.muted }]}>
                      {card.city} | Trust {card.trustScore}
                    </Text>
                    <View style={styles.chips}>
                      {card.matchReasons.slice(0, 2).map((reason) => (
                        <Chip key={`${card.profileId}-${reason}`} isDark={isDark}>
                          {reason}
                        </Chip>
                      ))}
                    </View>
                  </View>
                  <ActionButton
                    isDark={isDark}
                    variant="secondary"
                    label="Load"
                    compact
                    onPress={() => prioritizeCurated(card.profileId)}
                  />
                </View>
              );
            })}
          </View>
        </Card>
      ) : null}

      <View style={styles.deckWrap}>
        {farCard ? <DeckPreviewCard card={farCard} depth={2} /> : null}
        {nextCard ? <DeckPreviewCard card={nextCard} depth={1} /> : null}
        {activeCard ? (
          <Animated.View
            style={[
              styles.profileCard,
              { transform: [...pan.getTranslateTransform(), { rotate }] },
            ]}
            {...panResponder.panHandlers}
          >
            {activePhotoUrl ? (
              <Image source={{ uri: activePhotoUrl }} style={styles.coverImage} />
            ) : null}
            <View style={styles.overlay} />
            <View style={styles.photoProgressWrap}>
              {(activePhotos.length ? activePhotos : [activeCard.primaryPhotoUrl]).map(
                (_, index) => (
                  <View key={`progress-${index}`} style={styles.photoProgressTrack}>
                    <View
                      style={[
                        styles.photoProgressFill,
                        { opacity: index <= photoIndex ? 1 : 0.35 },
                      ]}
                    />
                  </View>
                ),
              )}
            </View>
            <View style={styles.photoTapZones}>
              <Pressable style={styles.photoTapHalf} onPress={goPrevPhoto} />
              <Pressable style={styles.photoTapHalf} onPress={goNextPhoto} />
            </View>

            <Animated.View
              style={[styles.labelBadge, styles.labelLike, { opacity: likeOpacity }]}
            >
              <Text style={styles.labelText}>LIKE</Text>
            </Animated.View>
            <Animated.View
              style={[styles.labelBadge, styles.labelNope, { opacity: nopeOpacity }]}
            >
              <Text style={styles.labelText}>NOPE</Text>
            </Animated.View>
            <Animated.View
              style={[styles.labelBadge, styles.labelSuper, { opacity: superOpacity }]}
            >
              <Text style={styles.labelText}>SUPER</Text>
            </Animated.View>

            <View style={styles.profileTop}>
              <Badge isDark={isDark}>Trust {activeCard.trustScore}%</Badge>
              <Text style={styles.photoIndex}>
                {Math.min(photoIndex + 1, Math.max(activePhotos.length, 1))}/
                {Math.max(activePhotos.length, 1)}
              </Text>
            </View>

            <View>
              <Text style={styles.profileName}>
                {activeCard.maskedName}, {activeCard.age}
              </Text>
              <Text style={styles.profileMeta}>
                {activeCard.city} | Compatibility {activeCard.compatibilityScore}%
              </Text>
              {typeof activeCard.distanceKm === 'number' ? (
                <Text style={styles.profileMeta}>
                  Approx {activeCard.distanceKm} km away
                </Text>
              ) : null}
              {!!activeCard.matchReasons?.length ? (
                <View style={styles.chips}>
                  {activeCard.matchReasons.slice(0, 2).map((reason) => (
                    <Chip key={reason} isDark={isDark}>
                      {reason}
                    </Chip>
                  ))}
                </View>
              ) : null}
              <View style={styles.chips}>
                {activeCard.intents.map((intent) => (
                  <Chip key={intent} isDark={isDark}>
                    {intent}
                  </Chip>
                ))}
              </View>
              <View style={styles.chips}>
                {activeCard.interests.slice(0, 4).map((interest) => (
                  <Chip key={interest} isDark={isDark}>
                    {interest}
                  </Chip>
                ))}
              </View>
              {activeCard.teaserBio ? (
                <Text style={styles.profileTeaser}>{activeCard.teaserBio}</Text>
              ) : null}
              {activeCard.openingMove ? (
                <Text style={styles.profileTeaser}>
                  Opening move: {activeCard.openingMove}
                </Text>
              ) : null}
            </View>

            <View style={styles.actions}>
              <CircleButton icon="close" onPress={() => performSwipe('left')} />
              <CircleButton icon="reload" onPress={doDeepRewind} />
              <CircleButton icon="flash" onPress={() => performSwipe('super')} />
              <CircleButton icon="heart" onPress={() => performSwipe('right')} warm />
              <CircleButton
                icon="ban"
                onPress={() => blockMutation.mutate(activeCard.profileId)}
                danger
              />
            </View>
            <Text style={styles.swipeHint}>Swipe left to pass, right to like, up to super-like</Text>
          </Animated.View>
        ) : (
          <Card isDark={isDark}>
            <Text style={[styles.cardTitle, { color: palette.text }]}>
              No fresh profiles right now
            </Text>
            <Text style={[styles.meta, { color: palette.muted }]}>
              Pull to refresh or wait for new verified profiles.
            </Text>
            <ActionButton
              isDark={isDark}
              variant="secondary"
              label="Refresh discover"
              onPress={() => qc.invalidateQueries({ queryKey: ['discover-cards'] })}
            />
          </Card>
        )}
      </View>

      {activeCard ? (
        <Card isDark={isDark} soft>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Safety controls</Text>
          <Text style={[styles.meta, { color: palette.muted }]}>
            If a profile feels fake or unsafe, report it for moderator review or block it immediately.
          </Text>
          <View style={styles.row}>
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label={reportMutation.isPending ? 'Reporting...' : 'Report profile'}
              onPress={() =>
                reportMutation.mutate({
                  targetUserId: activeCard.userId,
                  reasonCategory: 'fake_profile',
                  detail: 'Reported from discover deck.',
                })
              }
              compact
              disabled={reportMutation.isPending}
            />
            <ActionButton
              isDark={isDark}
              variant="danger"
              label={blockMutation.isPending ? 'Blocking...' : 'Block profile'}
              onPress={() => blockMutation.mutate(activeCard.profileId)}
              compact
              disabled={blockMutation.isPending}
            />
          </View>
        </Card>
      ) : null}

      {profileQuery.data?.crossPathEnabled ? (
        <Card isDark={isDark}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Cross Paths</Text>
          {(crossPathsQuery.data || []).length === 0 ? (
            <Text style={[styles.meta, { color: palette.muted }]}>
              No recent crossings yet. Keep location on while moving around.
            </Text>
          ) : (
            (crossPathsQuery.data || []).slice(0, 5).map((profile) => (
              <View key={profile.profileId} style={styles.likedRow}>
                {resolveMediaUrl(profile.photos?.[0] || profile.primaryPhotoUrl || '') ? (
                  <Image
                    source={{
                      uri: resolveMediaUrl(
                        profile.photos?.[0] || profile.primaryPhotoUrl || '',
                      ),
                    }}
                    style={styles.likedAvatar}
                  />
                ) : (
                  <View style={styles.likedAvatar} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontSize: 15, fontWeight: '800' }}>
                    {profile.maskedName}, {profile.age}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 13, fontWeight: '600' }}>
                    {profile.city}
                    {typeof profile.distanceKm === 'number'
                      ? ` · ${profile.distanceKm} km`
                      : ''}
                  </Text>
                </View>
                <View style={styles.likedActions}>
                  <ActionButton
                    isDark={isDark}
                    variant="secondary"
                    label="Like"
                    compact
                    onPress={() =>
                      swipeMutation.mutate({
                        action: 'right',
                        profileId: profile.profileId,
                      })
                    }
                  />
                  <ActionButton
                    isDark={isDark}
                    variant="ghost"
                    label="Pass"
                    compact
                    onPress={() =>
                      swipeMutation.mutate({
                        action: 'left',
                        profileId: profile.profileId,
                      })
                    }
                  />
                </View>
              </View>
            ))
          )}
        </Card>
      ) : (
        <Card isDark={isDark} soft>
          <Text style={[styles.cardTitle, { color: palette.text }]}>
            Cross Paths disabled
          </Text>
          <Text style={[styles.meta, { color: palette.muted }]}>
            Turn it on in Profile to discover people you crossed paths with.
          </Text>
        </Card>
      )}

      <Card isDark={isDark} soft>
        <Text style={[styles.cardTitle, { color: palette.text }]}>
          Rewind {undoSeconds > 0 ? `${undoSeconds}s` : ''}
        </Text>
        <View style={styles.row}>
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label={undoSeconds > 0 ? `Instant undo (${undoSeconds})` : 'Instant undo'}
            onPress={doUndo}
            compact
            disabled={undoSeconds === 0}
          />
          <ActionButton
            isDark={isDark}
            variant="ghost"
            label="Deep rewind"
            onPress={doDeepRewind}
            compact
          />
        </View>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Rewind credits: {rewindQuery.data?.rewindCredits ?? 0}
        </Text>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.cardTitle, { color: palette.text }]}>
          Zenvy intent advantage
        </Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Your profile is ranked higher when your selected goals, values, and conversation style match strongly with the other person.
        </Text>
        <View style={styles.row}>
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label="Tune profile preferences"
            compact
            onPress={() => navigation.navigate('More', { screen: 'Profile' })}
          />
          <ActionButton
            isDark={isDark}
            variant="ghost"
            label="Refresh match pool"
            compact
            onPress={() => qc.invalidateQueries({ queryKey: ['discover-cards'] })}
          />
        </View>
      </Card>

      {subscriptionQuery.data?.status === 'active' ? (
        <Card isDark={isDark}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Liked You</Text>
          {(likedYouQuery.data || []).length === 0 ? (
            <Text style={[styles.meta, { color: palette.muted }]}>
              No pending likes right now.
            </Text>
          ) : (
            (likedYouQuery.data || []).slice(0, 12).map((likedProfile) => (
              <View key={likedProfile.profileId} style={styles.likedRow}>
                {resolveMediaUrl(
                  likedProfile.photos?.[0] || likedProfile.primaryPhotoUrl || '',
                ) ? (
                  <Image
                    source={{
                      uri: resolveMediaUrl(
                        likedProfile.photos?.[0] || likedProfile.primaryPhotoUrl || '',
                      ),
                    }}
                    style={styles.likedAvatar}
                  />
                ) : (
                  <View style={styles.likedAvatar} />
                )}
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontSize: 15, fontWeight: '800' }}>
                    {likedProfile.maskedName}, {likedProfile.age}
                  </Text>
                  <Text style={{ color: palette.muted, fontSize: 13, fontWeight: '600' }}>
                    {likedProfile.city}
                  </Text>
                </View>
                <View style={styles.likedActions}>
                  <ActionButton
                    isDark={isDark}
                    variant="secondary"
                    label="Accept"
                    compact
                    onPress={() =>
                      likedYouActionMutation.mutate({
                        profileId: likedProfile.profileId,
                        action: 'accept',
                      })
                    }
                  />
                  <ActionButton
                    isDark={isDark}
                    variant="ghost"
                    label="Remove"
                    compact
                    onPress={() =>
                      likedYouActionMutation.mutate({
                        profileId: likedProfile.profileId,
                        action: 'remove',
                      })
                    }
                  />
                  <ActionButton
                    isDark={isDark}
                    variant="danger"
                    label="Block"
                    compact
                    onPress={() => blockMutation.mutate(likedProfile.profileId)}
                  />
                </View>
              </View>
            ))
          )}
        </Card>
      ) : (
        <Card isDark={isDark} soft>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Liked You (Paid)</Text>
          <Text style={[styles.meta, { color: palette.muted }]}>
            Activate a paid plan to see full incoming likes and decide instantly.
          </Text>
        </Card>
      )}

      <Modal visible={tourVisible} animationType="fade" transparent statusBarTranslucent>
        <View style={styles.tourBackdrop}>
          <View
            style={[
              styles.tourCard,
              {
                backgroundColor: isDark ? '#102338' : '#FFFFFF',
                borderColor: palette.line,
              },
            ]}
          >
            <Text style={[styles.tourTitle, { color: palette.text }]}>
              {TOUR_STEPS[tourStep]?.title}
            </Text>
            <Text style={[styles.tourBody, { color: palette.muted }]}>
              {TOUR_STEPS[tourStep]?.body}
            </Text>
            <View style={styles.row}>
              <ActionButton isDark={isDark} variant="ghost" label="Skip" onPress={closeTour} compact />
              <ActionButton
                isDark={isDark}
                label={tourStep === TOUR_STEPS.length - 1 ? 'Start' : 'Next'}
                onPress={nextTourStep}
                compact
              />
            </View>
          </View>
        </View>
      </Modal>
    </AppShell>
  );
}

function DeckPreviewCard({ card, depth }: { card: DiscoverCard; depth: 1 | 2 }) {
  const photo = resolveMediaUrl(card.photos?.[0] || card.primaryPhotoUrl || '');
  return (
    <View
      pointerEvents="none"
      style={[
        styles.previewCard,
        depth === 1 ? styles.previewNear : styles.previewFar,
      ]}
    >
      {photo ? <Image source={{ uri: photo }} style={styles.coverImage} /> : null}
      <View style={styles.previewOverlay} />
      <Text style={styles.previewText}>
        {card.maskedName}, {card.age}
      </Text>
    </View>
  );
}

function CircleButton({
  icon,
  onPress,
  warm,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  warm?: boolean;
  danger?: boolean;
}) {
  return (
    <Pressable
      style={[
        styles.circle,
        warm ? styles.circleWarm : null,
        danger ? styles.circleDanger : null,
      ]}
      onPress={onPress}
    >
      <Ionicons name={icon} size={22} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  deckWrap: {
    minHeight: 500,
    justifyContent: 'flex-end',
  },
  previewCard: {
    position: 'absolute',
    left: 8,
    right: 8,
    borderRadius: 24,
    minHeight: 470,
    overflow: 'hidden',
    backgroundColor: '#0B1B2C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  previewNear: {
    bottom: 10,
    transform: [{ scale: 0.985 }],
    opacity: 0.86,
  },
  previewFar: {
    bottom: 20,
    transform: [{ scale: 0.97 }],
    opacity: 0.7,
  },
  previewOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(6,14,24,0.5)',
  },
  previewText: {
    position: 'absolute',
    bottom: 18,
    left: 16,
    color: '#E5F5FF',
    fontSize: 17,
    fontWeight: '800',
  },
  profileCard: {
    borderRadius: 26,
    minHeight: 470,
    padding: 14,
    justifyContent: 'space-between',
    backgroundColor: '#112019',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  coverImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(8,16,27,0.42)',
  },
  photoProgressWrap: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    gap: 4,
    zIndex: 4,
  },
  photoProgressTrack: {
    flex: 1,
    height: 3.5,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.3)',
    overflow: 'hidden',
  },
  photoProgressFill: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  photoTapZones: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 300,
    flexDirection: 'row',
    zIndex: 3,
  },
  photoTapHalf: { flex: 1 },
  labelBadge: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    zIndex: 3,
  },
  labelLike: { right: 20, top: 20, transform: [{ rotate: '12deg' }] },
  labelNope: { left: 20, top: 20, transform: [{ rotate: '-12deg' }] },
  labelSuper: { top: 20, alignSelf: 'center' },
  labelText: { color: '#FFFFFF', fontWeight: '900', letterSpacing: 1 },
  profileTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 2,
  },
  photoControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  photoArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoIndex: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  profileName: { color: '#F4FBFF', fontSize: 28, fontWeight: '900' },
  profileMeta: { color: '#D7ECFF', fontSize: 14, fontWeight: '600' },
  profileTeaser: {
    color: '#D7ECFF',
    fontSize: 14,
    fontWeight: '500',
    marginTop: 10,
    lineHeight: 20,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 10, zIndex: 2 },
  swipeHint: {
    color: '#D7ECFF',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 8,
    zIndex: 2,
  },
  circle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.36)',
    backgroundColor: 'rgba(255,255,255,0.17)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleWarm: { backgroundColor: '#2F8A69' },
  circleDanger: { backgroundColor: '#C75E56' },
  cardTitle: { fontSize: 18, fontWeight: '800' },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  row: { flexDirection: 'row', gap: 8 },
  meta: { fontSize: 14, fontWeight: '600' },
  curatedList: { gap: 10, marginTop: 10 },
  curatedCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  curatedPhoto: {
    width: 66,
    height: 86,
    borderRadius: 14,
    backgroundColor: '#E6EEF8',
  },
  likedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  likedAvatar: { width: 56, height: 56, borderRadius: 12, backgroundColor: '#E6EEF8' },
  likedActions: { gap: 6, width: 112 },
  tourBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6,12,22,0.58)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  tourCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  tourTitle: { fontSize: 22, fontWeight: '900' },
  tourBody: { fontSize: 14, fontWeight: '600', lineHeight: 22 },
});
