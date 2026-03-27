import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

import { LocationApi, MediaApi, ProfileApi, resolveMediaUrl } from '../api/client';
import { OptionPickerModal, SelectField } from '../components/OptionPickerModal';
import { ActionButton, AppShell, Card, TopBar } from '../ui/primitives';
import { decodeError, getPalette, inputStyle } from '../ui/tokens';

const GENDER_OPTIONS = ['woman', 'man', 'non_binary'] as const;
const STEPS = [
  {
    title: 'Basics',
    subtitle: 'Who you are and where you are based.',
    optional: false,
  },
  {
    title: 'Match Preferences',
    subtitle: 'Who you want to meet and your discovery range.',
    optional: false,
  },
  {
    title: 'Your Vibe',
    subtitle: 'Relationship goals and interest graph.',
    optional: false,
  },
  {
    title: 'Lifestyle',
    subtitle: 'Compatibility cues that improve ranking quality.',
    optional: true,
  },
  {
    title: 'Prompts',
    subtitle: 'Make your profile more conversational.',
    optional: true,
  },
  {
    title: 'Photos',
    subtitle: 'Add clear photos to unlock discover.',
    optional: false,
  },
];

const INTENT_OPTIONS = [
  'serious',
  'long-term',
  'friendship',
  'explore',
  'casual',
];
const INTEREST_OPTIONS = [
  'travel',
  'coffee',
  'music',
  'fitness',
  'books',
  'movies',
  'food',
  'photography',
  'gaming',
  'hiking',
  'startups',
  'art',
];
const LIFESTYLE_OPTIONS = [
  'non-smoker',
  'social-drinker',
  'early-riser',
  'night-owl',
  'fitness-focused',
  'pet-lover',
  'vegetarian-friendly',
];
const VALUE_OPTIONS = [
  'communication',
  'kindness',
  'respect',
  'ambition',
  'family',
  'honesty',
  'consistency',
];
const PERSONALITY_OPTIONS = [
  'introvert',
  'extrovert',
  'ambivert',
  'planner',
  'spontaneous',
  'creative',
  'calm',
];
const OPENING_MOVE_OPTIONS = [
  'What is one thing that instantly makes your day better?',
  'Coffee date, walk date, or activity date?',
  'Which city should we travel to first together?',
  'What is your green flag in a relationship?',
];
const PROMPT_OPTIONS = [
  'My ideal Sunday is...',
  'The way to my heart is...',
  'I get along best with people who...',
  'A fun fact about me...',
  'My most spontaneous decision...',
  'My biggest green flag...',
];
const CONVERSATION_STYLE_OPTIONS = ['warm', 'playful', 'direct', 'thoughtful'];
const DATE_PACE_OPTIONS = ['slow', 'balanced', 'fast'];

export function OnboardingScreen({
  isDark,
  onCompleted,
}: {
  isDark: boolean;
  onCompleted: () => Promise<void>;
}) {
  const palette = getPalette(isDark);
  const qc = useQueryClient();
  const [step, setStep] = useState(0);

  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState(24);
  const [city, setCity] = useState('Bengaluru');
  const [country, setCountry] = useState('India');
  const [countryCode, setCountryCode] = useState('IN');
  const [stateName, setStateName] = useState('Karnataka');
  const [stateCode, setStateCode] = useState('KA');
  const [district, setDistrict] = useState('Bangalore Urban');
  const [pincode, setPincode] = useState('');
  const [gender, setGender] = useState<'woman' | 'man' | 'non_binary'>(
    'non_binary',
  );
  const [pickerMode, setPickerMode] = useState<
    'country' | 'state' | 'district' | 'city' | null
  >(null);
  const [lookingFor, setLookingFor] = useState<
    ('woman' | 'man' | 'non_binary')[]
  >(['woman', 'man']);
  const [preferredAgeMin, setPreferredAgeMin] = useState(21);
  const [preferredAgeMax, setPreferredAgeMax] = useState(32);
  const [maxDistanceKm, setMaxDistanceKm] = useState(80);
  const [ageDealbreaker, setAgeDealbreaker] = useState(false);
  const [distanceDealbreaker, setDistanceDealbreaker] = useState(false);
  const [showPeopleOutsidePreferences, setShowPeopleOutsidePreferences] =
    useState(true);
  const [travelModeEnabled, setTravelModeEnabled] = useState(false);
  const [travelModeCity, setTravelModeCity] = useState('');

  const [intents, setIntents] = useState<string[]>(['serious', 'long-term']);
  const [interests, setInterests] = useState<string[]>([
    'travel',
    'coffee',
    'music',
  ]);
  const [lifestyleTags, setLifestyleTags] = useState<string[]>([
    'non-smoker',
    'social-drinker',
  ]);
  const [values, setValues] = useState<string[]>([
    'communication',
    'kindness',
    'respect',
  ]);
  const [personalityTags, setPersonalityTags] = useState<string[]>([
    'ambivert',
    'planner',
  ]);
  const [conversationStyle, setConversationStyle] = useState('warm');
  const [datePace, setDatePace] = useState('balanced');

  const [jobTitle, setJobTitle] = useState('');
  const [education, setEducation] = useState('');
  const [bio, setBio] = useState('');
  const [openingMoves, setOpeningMoves] = useState<string[]>([
    OPENING_MOVE_OPTIONS[0],
  ]);
  const [customOpeningMove, setCustomOpeningMove] = useState('');
  const [prompts, setPrompts] = useState<string[]>([
    PROMPT_OPTIONS[0],
    PROMPT_OPTIONS[5],
  ]);

  const [locationLat, setLocationLat] = useState<number | undefined>(undefined);
  const [locationLng, setLocationLng] = useState<number | undefined>(undefined);

  const normalizedPersonalityTags = useMemo(() => {
    const base = personalityTags.filter((item) => !item.startsWith('style:'));
    return [...base, `style:${conversationStyle}`];
  }, [conversationStyle, personalityTags]);

  const normalizedLifestyleTags = useMemo(() => {
    const base = lifestyleTags.filter((item) => !item.startsWith('pace:'));
    return [...base, `pace:${datePace}`];
  }, [datePace, lifestyleTags]);

  const profileQuery = useQuery({
    queryKey: ['profile-me'],
    queryFn: ProfileApi.me,
  });
  const countriesQuery = useQuery({
    queryKey: ['location-countries'],
    queryFn: LocationApi.countries,
    staleTime: 24 * 60 * 60 * 1000,
  });
  const statesQuery = useQuery({
    queryKey: ['location-states', countryCode],
    queryFn: () => LocationApi.states(countryCode),
    enabled: Boolean(countryCode),
    staleTime: 24 * 60 * 60 * 1000,
  });
  const districtsQuery = useQuery({
    queryKey: ['location-districts', countryCode, stateCode],
    queryFn: () => LocationApi.districts(countryCode, stateCode),
    enabled: Boolean(countryCode === 'IN' && stateCode),
    staleTime: 24 * 60 * 60 * 1000,
  });
  const citiesQuery = useQuery({
    queryKey: ['location-cities', countryCode, stateCode, district],
    queryFn: () =>
      LocationApi.cities({
        countryCode,
        stateCode,
        district,
        limit: 200,
      }),
    enabled: Boolean(countryCode && stateCode),
    staleTime: 24 * 60 * 60 * 1000,
  });
  const photos = useMemo(
    () => (profileQuery.data?.photos || []).slice(0, 6),
    [profileQuery.data?.photos],
  );
  const countryOptions = useMemo(
    () =>
      (countriesQuery.data || []).map((item) => ({
        value: item.code,
        label: item.name,
      })),
    [countriesQuery.data],
  );
  const stateOptions = useMemo(
    () =>
      (statesQuery.data || []).map((item) => ({
        value: item.code,
        label: item.name,
      })),
    [statesQuery.data],
  );
  const districtOptions = useMemo(
    () =>
      (districtsQuery.data || []).map((item) => ({
        value: item.code,
        label: item.name,
      })),
    [districtsQuery.data],
  );
  const cityOptions = useMemo(
    () =>
      (citiesQuery.data || []).map((item) => ({
        value: item.code,
        label: item.name,
      })),
    [citiesQuery.data],
  );

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setAge(profile.age || 24);
    setCity(profile.city || 'Bengaluru');
    setCountry(profile.country || 'India');
    setCountryCode(profile.countryCode || 'IN');
    setStateName(profile.state || 'Karnataka');
    setStateCode(profile.stateCode || 'KA');
    setDistrict(profile.district || 'Bangalore Urban');
    setPincode(profile.pincode || '');
    setGender(
      (profile.gender as 'woman' | 'man' | 'non_binary') || 'non_binary',
    );
    setLookingFor(
      (profile.lookingFor?.length
        ? profile.lookingFor
        : ['woman', 'man']) as ('woman' | 'man' | 'non_binary')[],
    );
    setPreferredAgeMin(profile.preferredAgeMin || 21);
    setPreferredAgeMax(profile.preferredAgeMax || 32);
    setMaxDistanceKm(profile.maxDistanceKm || 80);
    setAgeDealbreaker(profile.ageDealbreaker ?? false);
    setDistanceDealbreaker(profile.distanceDealbreaker ?? false);
    setShowPeopleOutsidePreferences(
      profile.showPeopleOutsidePreferences ?? true,
    );
    setTravelModeEnabled(profile.travelModeEnabled ?? false);
    setTravelModeCity(profile.travelModeCity || '');
    setIntents(profile.intents?.length ? profile.intents : ['serious']);
    setInterests(
      profile.interests?.length ? profile.interests : ['travel', 'coffee', 'music'],
    );
    const lifestyleWithDefaults =
      profile.lifestyleTags?.length
        ? profile.lifestyleTags
        : ['non-smoker', 'social-drinker'];
    const styleTag = (profile.personalityTags || []).find((item) =>
      item.startsWith('style:'),
    );
    const paceTag = lifestyleWithDefaults.find((item) => item.startsWith('pace:'));
    setConversationStyle(styleTag?.split(':')[1] || 'warm');
    setDatePace(paceTag?.split(':')[1] || 'balanced');
    setLifestyleTags(
      lifestyleWithDefaults.filter((item) => !item.startsWith('pace:')),
    );
    setValues(profile.values?.length ? profile.values : ['communication']);
    setPersonalityTags(
      (profile.personalityTags?.length ? profile.personalityTags : ['ambivert']).filter(
        (item) => !item.startsWith('style:'),
      ),
    );
    setJobTitle(profile.jobTitle || '');
    setEducation(profile.education || '');
    setBio(profile.bio || '');
    setOpeningMoves(
      profile.openingMoves?.length
        ? profile.openingMoves.slice(0, 3)
        : profile.openingMove
          ? [profile.openingMove]
          : [OPENING_MOVE_OPTIONS[0]],
    );
    setCustomOpeningMove(profile.openingMoves?.[0] || profile.openingMove || '');
    setPrompts(
      profile.prompts?.length ? profile.prompts.slice(0, 3) : [PROMPT_OPTIONS[0]],
    );
    setLocationLat(profile.locationLat);
    setLocationLng(profile.locationLng);
  }, [profileQuery.data]);

  const handleCountrySelect = (value: string) => {
    const selected = (countriesQuery.data || []).find((item) => item.code === value);
    setCountryCode(value);
    setCountry(selected?.name || 'India');
    setStateCode('');
    setStateName('');
    setDistrict('');
    setCity('');
    setPincode('');
  };

  const handleStateSelect = (value: string) => {
    const selected = (statesQuery.data || []).find((item) => item.code === value);
    setStateCode(value);
    setStateName(selected?.name || '');
    setDistrict('');
    setCity('');
    setPincode('');
  };

  const handleDistrictSelect = (value: string) => {
    const selected = (districtsQuery.data || []).find((item) => item.code === value);
    setDistrict(selected?.name || '');
    setCity('');
    setPincode('');
  };

  const handleCitySelect = (value: string) => {
    const selected = (citiesQuery.data || []).find((item) => item.code === value);
    setCity(selected?.name || '');
  };

  const saveProgressMutation = useMutation({
    mutationFn: async () => {
      const resolvedOpeningMoves = Array.from(
        new Set(
          [
            customOpeningMove.trim(),
            ...openingMoves,
          ].filter(Boolean),
        ),
      ).slice(0, 3);

      return ProfileApi.update({
        displayName: displayName.trim() || 'Zenvy User',
        age,
        city: city.trim() || 'Bengaluru',
        country: country.trim() || 'India',
        countryCode: countryCode || 'IN',
        state: stateName.trim() || 'Karnataka',
        stateCode: stateCode || 'KA',
        district: countryCode === 'IN' ? district.trim() || 'Bangalore Urban' : '',
        pincode: pincode.trim(),
        gender,
        lookingFor,
        preferredAgeMin,
        preferredAgeMax,
        maxDistanceKm,
        ageDealbreaker,
        distanceDealbreaker,
        showPeopleOutsidePreferences,
        travelModeEnabled,
        travelModeCity: travelModeCity.trim(),
        intents,
        interests,
        jobTitle: jobTitle.trim(),
        education: education.trim(),
        lifestyleTags: normalizedLifestyleTags,
        values,
        personalityTags: normalizedPersonalityTags,
        bio: bio.trim(),
        openingMove: resolvedOpeningMoves[0] || '',
        openingMoves: resolvedOpeningMoves,
        prompts: prompts.map((item) => item.trim()).filter(Boolean),
        locationLat,
        locationLng,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
    },
    onError: (error) =>
      Alert.alert('Onboarding', decodeError(error, 'Unable to save progress')),
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      if (photos.length < 3) {
        throw new Error('Please upload at least 3 photos to complete onboarding.');
      }
      await ProfileApi.update({
        onboardingCompleted: true,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      await onCompleted();
    },
    onError: (error) =>
      Alert.alert('Onboarding', decodeError(error, 'Unable to finish onboarding')),
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: async () => {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        throw new Error('Photo permission is required.');
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.88,
        allowsMultipleSelection: true,
        selectionLimit: 6,
      });
      if (picked.canceled || picked.assets.length === 0) return;
      const toUpload = picked.assets.slice(0, 6);
      await Promise.all(
        toUpload.map((asset) =>
          MediaApi.upload({
            kind: 'profile_photo',
            file: {
              uri: asset.uri,
              name: asset.fileName || `profile-${Date.now()}.jpg`,
              type: asset.mimeType || 'image/jpeg',
            },
          }),
        ),
      );
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
    },
    onError: (error) =>
      Alert.alert('Upload', decodeError(error, 'Unable to upload photo')),
  });

  const removePhotoMutation = useMutation({
    mutationFn: async (photoUrl: string) => {
      const nextPhotos = photos.filter((photo) => photo !== photoUrl);
      return ProfileApi.update({ photos: nextPhotos });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
    },
    onError: (error) =>
      Alert.alert('Photo', decodeError(error, 'Unable to remove photo')),
  });

  const syncLocationMutation = useMutation({
    mutationFn: async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        throw new Error('Location permission is required for nearby recommendations.');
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
        countryCode: reverse[0]?.isoCountryCode || countryCode,
        country: reverse[0]?.country || country,
        state: reverse[0]?.region || reverse[0]?.subregion || stateName,
        district: reverse[0]?.district || reverse[0]?.subregion || district,
        city: detectedCity || city,
        pincode: reverse[0]?.postalCode || pincode,
      });
      setLocationLat(current.coords.latitude);
      setLocationLng(current.coords.longitude);
      setCountry(resolved.country);
      setCountryCode(resolved.countryCode);
      setStateName(resolved.state);
      setStateCode(resolved.stateCode);
      setDistrict(resolved.supportsDistricts ? resolved.district : '');
      setCity(resolved.city || detectedCity || city);
      setPincode(resolved.pincode || reverse[0]?.postalCode || '');
      await ProfileApi.update({
        country: resolved.country,
        countryCode: resolved.countryCode,
        state: resolved.state,
        stateCode: resolved.stateCode,
        district: resolved.supportsDistricts ? resolved.district : '',
        pincode: resolved.pincode || reverse[0]?.postalCode || '',
        locationLat: current.coords.latitude,
        locationLng: current.coords.longitude,
        city: resolved.city || detectedCity || city,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
    },
    onError: (error) =>
      Alert.alert('Location', decodeError(error, 'Unable to sync location')),
  });

  const pincodeLookupMutation = useMutation({
    mutationFn: async () => {
      const normalized = pincode.replace(/\D/g, '').slice(0, 6);
      if (normalized.length !== 6) {
        throw new Error('Enter a valid 6-digit pincode.');
      }
      return LocationApi.lookupPincode(normalized);
    },
    onSuccess: (result) => {
      if (!result.isValid) {
        Alert.alert('Pincode', 'No location found for that pincode.');
        return;
      }
      setPincode(result.pincode);
      setCountry(result.country);
      setCountryCode(result.countryCode);
      setStateName(result.state);
      setStateCode(result.stateCode);
      setDistrict(result.district);
      setCity(result.city);
      if (typeof result.locationLat === 'number') setLocationLat(result.locationLat);
      if (typeof result.locationLng === 'number') setLocationLng(result.locationLng);
    },
    onError: (error) =>
      Alert.alert('Pincode', decodeError(error, 'Unable to validate pincode')),
  });

  const toggleLookingFor = (value: 'woman' | 'man' | 'non_binary') => {
    setLookingFor((prev) =>
      prev.includes(value) ? prev.filter((entry) => entry !== value) : [...prev, value],
    );
  };

  const toggleStringSelection = (
    value: string,
    setValue: React.Dispatch<React.SetStateAction<string[]>>,
    maxPick?: number,
  ) => {
    setValue((prev) => {
      if (prev.includes(value)) return prev.filter((item) => item !== value);
      if (typeof maxPick === 'number' && prev.length >= maxPick) return prev;
      return [...prev, value];
    });
  };

  const adjustNumber = (
    setter: React.Dispatch<React.SetStateAction<number>>,
    value: number,
    min: number,
    max: number,
    delta: number,
  ) => {
    setter(Math.max(min, Math.min(max, value + delta)));
  };

  const nextStep = async () => {
    if (step === 0) {
      if (!displayName.trim()) return Alert.alert('Basics', 'Enter your name.');
      if (age < 18 || age > 60) return Alert.alert('Basics', 'Choose valid age.');
      if (!countryCode || !stateCode || (countryCode === 'IN' && !district.trim())) {
        return Alert.alert(
          'Basics',
          'Select your country, state, and district before continuing.',
        );
      }
      if (!city.trim()) {
        return Alert.alert('Basics', 'Add your city or locality.');
      }
    }
    if (step === 1) {
      if (lookingFor.length === 0) {
        return Alert.alert('Preferences', 'Select who you want to meet.');
      }
      if (preferredAgeMin > preferredAgeMax) {
        return Alert.alert('Preferences', 'Age min should be <= age max.');
      }
    }
    if (step === 2) {
      if (intents.length === 0) {
        return Alert.alert('Vibe', 'Pick at least one relationship intent.');
      }
      if (interests.length < 3) {
        return Alert.alert('Vibe', 'Pick at least 3 interests.');
      }
    }
    if (step === 4) {
      if (!bio.trim()) return Alert.alert('Prompts', 'Write a short bio.');
      if (prompts.length < 2) {
        return Alert.alert('Prompts', 'Select at least 2 prompts.');
      }
    }
    await saveProgressMutation.mutateAsync();
    setStep((value) => Math.min(STEPS.length - 1, value + 1));
  };

  const prevStep = () => setStep((value) => Math.max(0, value - 1));
  const currentStep = STEPS[step];
  const stepIsOptional = currentStep.optional;

  const skipOptionalStep = async () => {
    await saveProgressMutation.mutateAsync();
    setStep((value) => Math.min(STEPS.length - 1, value + 1));
  };

  return (
    <AppShell isDark={isDark}>
      <TopBar
        isDark={isDark}
        title="Set up your profile"
        badge={`${step + 1}/${STEPS.length}`}
      />

      <Card isDark={isDark}>
        <View style={styles.stepHeader}>
          <Text style={[styles.stepTitle, { color: palette.text }]}>
            {currentStep.title}
          </Text>
          {stepIsOptional ? (
            <Text style={[styles.optionalPill, { color: palette.muted }]}>Optional</Text>
          ) : null}
        </View>
        <Text style={[styles.stepSubtitle, { color: palette.muted }]}>
          {currentStep.subtitle}
        </Text>
        <View style={styles.stepDots}>
          {STEPS.map((entry, index) => (
            <View
              key={`${entry.title}-${index}`}
              style={[
                styles.stepDot,
                {
                  backgroundColor:
                    index <= step ? palette.accent2 : isDark ? '#29473C' : '#D4DED3',
                },
              ]}
            />
          ))}
        </View>
        <View style={styles.progressBarWrap}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${((step + 1) / STEPS.length) * 100}%`,
                backgroundColor: palette.accent2,
              },
            ]}
          />
        </View>
      </Card>

      {step === 0 ? (
        <Card isDark={isDark}>
          <TextInput
            style={[styles.input, inputStyle(isDark)]}
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="First name"
            placeholderTextColor={palette.muted}
          />
          <StepperField
            isDark={isDark}
            label="Your age"
            value={age}
            onMinus={() => adjustNumber(setAge, age, 18, 60, -1)}
            onPlus={() => adjustNumber(setAge, age, 18, 60, +1)}
          />
          <SelectField
            isDark={isDark}
            label="Country"
            value={country}
            placeholder={
              countriesQuery.isPending ? 'Loading countries...' : 'Select country'
            }
            onPress={() => setPickerMode('country')}
            disabled={countriesQuery.isPending}
          />
          <SelectField
            isDark={isDark}
            label="State"
            value={stateName}
            placeholder={
              statesQuery.isPending ? 'Loading states...' : 'Select state'
            }
            onPress={() => setPickerMode('state')}
            disabled={!countryCode || statesQuery.isPending}
          />
          {countryCode === 'IN' ? (
            <SelectField
              isDark={isDark}
              label="District"
              value={district}
              placeholder={
                districtsQuery.isPending ? 'Loading districts...' : 'Select district'
              }
              onPress={() => setPickerMode('district')}
              disabled={!stateCode || districtsQuery.isPending}
            />
          ) : null}
          <SelectField
            isDark={isDark}
            label="City"
            value={city}
            placeholder={citiesQuery.isPending ? 'Loading cities...' : 'Select city'}
            onPress={() => setPickerMode('city')}
            disabled={!stateCode || citiesQuery.isPending}
          />
          {countryCode === 'IN' ? (
            <>
              <TextInput
                style={[styles.input, inputStyle(isDark)]}
                value={pincode}
                onChangeText={(value) => setPincode(value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Pincode (optional but recommended)"
                keyboardType="number-pad"
                placeholderTextColor={palette.muted}
              />
              <ActionButton
                isDark={isDark}
                variant="ghost"
                label={
                  pincodeLookupMutation.isPending ? 'Checking pincode...' : 'Use pincode'
                }
                onPress={() => pincodeLookupMutation.mutate()}
                disabled={pincodeLookupMutation.isPending}
              />
            </>
          ) : null}
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label={
              syncLocationMutation.isPending
                ? 'Syncing location...'
                : 'Use current location'
            }
            onPress={() => syncLocationMutation.mutate()}
            disabled={syncLocationMutation.isPending}
          />
          <Text style={[styles.hint, { color: palette.muted }]}>
            Structured location improves nearby ranking, safety review, and state/district accuracy.
          </Text>
          <Text style={[styles.label, { color: palette.muted }]}>Gender</Text>
          <View style={styles.chipWrap}>
            {GENDER_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={gender === option}
                label={option}
                onPress={() => setGender(option)}
              />
            ))}
          </View>
        </Card>
      ) : null}

      {step === 1 ? (
        <Card isDark={isDark}>
          <Text style={[styles.label, { color: palette.muted }]}>Show me</Text>
          <View style={styles.chipWrap}>
            {GENDER_OPTIONS.map((option) => (
              <ChoiceChip
                key={`lf-${option}`}
                isDark={isDark}
                selected={lookingFor.includes(option)}
                label={option}
                onPress={() => toggleLookingFor(option)}
              />
            ))}
          </View>
          <StepperField
            isDark={isDark}
            label="Preferred age min"
            value={preferredAgeMin}
            onMinus={() =>
              adjustNumber(setPreferredAgeMin, preferredAgeMin, 18, 60, -1)
            }
            onPlus={() =>
              adjustNumber(setPreferredAgeMin, preferredAgeMin, 18, 60, +1)
            }
          />
          <StepperField
            isDark={isDark}
            label="Preferred age max"
            value={preferredAgeMax}
            onMinus={() =>
              adjustNumber(setPreferredAgeMax, preferredAgeMax, 18, 60, -1)
            }
            onPlus={() =>
              adjustNumber(setPreferredAgeMax, preferredAgeMax, 18, 60, +1)
            }
          />
          <StepperField
            isDark={isDark}
            label="Max distance (km)"
            value={maxDistanceKm}
            onMinus={() =>
              adjustNumber(setMaxDistanceKm, maxDistanceKm, 5, 300, -5)
            }
            onPlus={() =>
              adjustNumber(setMaxDistanceKm, maxDistanceKm, 5, 300, +5)
            }
          />
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label={
              syncLocationMutation.isPending ? 'Syncing location...' : 'Use current location'
            }
            onPress={() => syncLocationMutation.mutate()}
            disabled={syncLocationMutation.isPending}
          />
          <Text style={[styles.label, { color: palette.muted }]}>
            Dealbreakers and fallback
          </Text>
          <View style={styles.chipWrap}>
            <ChoiceChip
              isDark={isDark}
              selected={ageDealbreaker}
              label="Age dealbreaker"
              onPress={() => setAgeDealbreaker((value) => !value)}
            />
            <ChoiceChip
              isDark={isDark}
              selected={distanceDealbreaker}
              label="Distance dealbreaker"
              onPress={() => setDistanceDealbreaker((value) => !value)}
            />
            <ChoiceChip
              isDark={isDark}
              selected={showPeopleOutsidePreferences}
              label="Show others if pool is low"
              onPress={() =>
                setShowPeopleOutsidePreferences((value) => !value)
              }
            />
          </View>
          <Text style={[styles.label, { color: palette.muted }]}>Travel mode</Text>
          <View style={styles.chipWrap}>
            <ChoiceChip
              isDark={isDark}
              selected={travelModeEnabled}
              label="Enable travel mode"
              onPress={() => setTravelModeEnabled((value) => !value)}
            />
          </View>
          {travelModeEnabled ? (
            <TextInput
              style={[styles.input, inputStyle(isDark)]}
              value={travelModeCity}
              onChangeText={setTravelModeCity}
              placeholder="Travel mode city"
              placeholderTextColor={palette.muted}
            />
          ) : null}
        </Card>
      ) : null}

      {step === 2 ? (
        <Card isDark={isDark}>
          <Text style={[styles.label, { color: palette.muted }]}>
            Relationship goals (pick 1-3)
          </Text>
          <View style={styles.chipWrap}>
            {INTENT_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={intents.includes(option)}
                label={option}
                onPress={() => toggleStringSelection(option, setIntents, 3)}
              />
            ))}
          </View>
          <Text style={[styles.label, { color: palette.muted }]}>
            Interests (pick at least 3)
          </Text>
          <View style={styles.chipWrap}>
            {INTEREST_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={interests.includes(option)}
                label={option}
                onPress={() => toggleStringSelection(option, setInterests)}
              />
            ))}
          </View>
        </Card>
      ) : null}

      {step === 3 ? (
        <Card isDark={isDark}>
          <Text style={[styles.label, { color: palette.muted }]}>
            Lifestyle (pick what matches you)
          </Text>
          <View style={styles.chipWrap}>
            {LIFESTYLE_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={lifestyleTags.includes(option)}
                label={option}
                onPress={() => toggleStringSelection(option, setLifestyleTags)}
              />
            ))}
          </View>
          <Text style={[styles.label, { color: palette.muted }]}>Values</Text>
          <View style={styles.chipWrap}>
            {VALUE_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={values.includes(option)}
                label={option}
                onPress={() => toggleStringSelection(option, setValues, 4)}
              />
            ))}
          </View>
          <Text style={[styles.label, { color: palette.muted }]}>Personality</Text>
          <View style={styles.chipWrap}>
            {PERSONALITY_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={personalityTags.includes(option)}
                label={option}
                onPress={() => toggleStringSelection(option, setPersonalityTags, 3)}
              />
            ))}
          </View>
          <Text style={[styles.label, { color: palette.muted }]}>
            Conversation style (unique to Zenvy AI assist)
          </Text>
          <View style={styles.chipWrap}>
            {CONVERSATION_STYLE_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={conversationStyle === option}
                label={option}
                onPress={() => setConversationStyle(option)}
              />
            ))}
          </View>
          <Text style={[styles.label, { color: palette.muted }]}>
            Dating pace preference
          </Text>
          <View style={styles.chipWrap}>
            {DATE_PACE_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={datePace === option}
                label={option}
                onPress={() => setDatePace(option)}
              />
            ))}
          </View>
          <TextInput
            style={[styles.input, inputStyle(isDark)]}
            value={jobTitle}
            onChangeText={setJobTitle}
            placeholder="Work (optional)"
            placeholderTextColor={palette.muted}
          />
          <TextInput
            style={[styles.input, inputStyle(isDark)]}
            value={education}
            onChangeText={setEducation}
            placeholder="Education (optional)"
            placeholderTextColor={palette.muted}
          />
        </Card>
      ) : null}

      {step === 4 ? (
        <Card isDark={isDark}>
          <TextInput
            style={[styles.input, inputStyle(isDark), styles.bio]}
            value={bio}
            onChangeText={setBio}
            placeholder="Write a short bio"
            placeholderTextColor={palette.muted}
            multiline
          />
          <Text style={[styles.label, { color: palette.muted }]}>
            Opening moves (pick up to 3)
          </Text>
          <View style={styles.chipWrap}>
            {OPENING_MOVE_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={openingMoves.includes(option)}
                label={option}
                onPress={() => toggleStringSelection(option, setOpeningMoves, 3)}
              />
            ))}
          </View>
          <TextInput
            style={[styles.input, inputStyle(isDark)]}
            value={customOpeningMove}
            onChangeText={setCustomOpeningMove}
            placeholder="Custom opening move for your profile"
            placeholderTextColor={palette.muted}
          />
          <Text style={[styles.label, { color: palette.muted }]}>
            Profile prompts (pick 2-3)
          </Text>
          <View style={styles.chipWrap}>
            {PROMPT_OPTIONS.map((option) => (
              <ChoiceChip
                key={option}
                isDark={isDark}
                selected={prompts.includes(option)}
                label={option}
                onPress={() => toggleStringSelection(option, setPrompts, 3)}
              />
            ))}
          </View>
        </Card>
      ) : null}

      {step === 5 ? (
        <Card isDark={isDark}>
          <Text style={[styles.label, { color: palette.muted }]}>
            Upload at least 3 photos
          </Text>
          <View style={styles.photoRow}>
            {photos.map((url) => (
              <View key={url} style={styles.photoWrap}>
                <Image source={{ uri: resolveMediaUrl(url) }} style={styles.photo} />
                <Pressable
                  onPress={() => removePhotoMutation.mutate(url)}
                  style={styles.photoRemove}
                >
                  <Text style={styles.photoRemoveText}>x</Text>
                </Pressable>
              </View>
            ))}
          </View>
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label={uploadPhotoMutation.isPending ? 'Uploading...' : 'Upload photos'}
            onPress={() => uploadPhotoMutation.mutate()}
            disabled={uploadPhotoMutation.isPending}
          />
          <Text style={[styles.hint, { color: palette.muted }]}>
            Progress: {profileQuery.data?.profileCompleteness || 0}% complete
          </Text>
          <View
            style={[
              styles.previewCard,
              { backgroundColor: isDark ? '#173127' : '#EEF5EA' },
            ]}
          >
            <Text style={[styles.previewTitle, { color: palette.text }]}>
              Preview: {displayName || 'Your profile'}, {age}
            </Text>
            <Text style={[styles.hint, { color: palette.muted }]}>
              {district || city}, {stateName || country} |{' '}
              {intents.slice(0, 2).join(', ') || 'Intent pending'} | style:{' '}
              {conversationStyle}
            </Text>
            <Text style={[styles.hint, { color: palette.muted }]}>
              Pace: {datePace} | Interests: {interests.slice(0, 3).join(', ')}
            </Text>
          </View>
          <ActionButton
            isDark={isDark}
            label={completeMutation.isPending ? 'Finishing...' : 'Complete onboarding'}
            onPress={() => completeMutation.mutate()}
            disabled={completeMutation.isPending}
          />
        </Card>
      ) : null}

      <View style={styles.row}>
        <ActionButton
          isDark={isDark}
          variant="ghost"
          label="Back"
          onPress={prevStep}
          compact
          disabled={step === 0 || saveProgressMutation.isPending}
        />
        {stepIsOptional && step < STEPS.length - 1 ? (
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label="Skip for now"
            onPress={skipOptionalStep}
            compact
            disabled={saveProgressMutation.isPending}
          />
        ) : null}
      {step < STEPS.length - 1 ? (
          <ActionButton
            isDark={isDark}
            label={saveProgressMutation.isPending ? 'Saving...' : 'Next'}
            onPress={nextStep}
            compact
            disabled={saveProgressMutation.isPending}
          />
        ) : null}
      </View>

      <OptionPickerModal
        isDark={isDark}
        visible={pickerMode === 'country'}
        title="Select country"
        options={countryOptions}
        selectedValue={countryCode}
        onClose={() => setPickerMode(null)}
        onSelect={handleCountrySelect}
        searchPlaceholder="Search country"
      />
      <OptionPickerModal
        isDark={isDark}
        visible={pickerMode === 'state'}
        title="Select state"
        options={stateOptions}
        selectedValue={stateCode}
        onClose={() => setPickerMode(null)}
        onSelect={handleStateSelect}
        searchPlaceholder="Search state"
      />
      <OptionPickerModal
        isDark={isDark}
        visible={pickerMode === 'district'}
        title="Select district"
        options={districtOptions}
        selectedValue={districtOptions.find((item) => item.label === district)?.value}
        onClose={() => setPickerMode(null)}
        onSelect={handleDistrictSelect}
        searchPlaceholder="Search district"
      />
      <OptionPickerModal
        isDark={isDark}
        visible={pickerMode === 'city'}
        title="Select city"
        options={cityOptions}
        selectedValue={cityOptions.find((item) => item.label === city)?.value}
        onClose={() => setPickerMode(null)}
        onSelect={handleCitySelect}
        searchPlaceholder="Search city"
      />
    </AppShell>
  );
}

function ChoiceChip({
  isDark,
  selected,
  label,
  onPress,
}: {
  isDark: boolean;
  selected: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.choiceChip,
        {
          backgroundColor: selected
            ? isDark
              ? '#203A2E'
              : '#EEF5EA'
            : isDark
              ? '#112019'
              : '#FFFFFF',
          borderColor: isDark ? '#315244' : '#D4DED3',
        },
      ]}
    >
      <Text
        style={{
          color: selected ? '#2F8A69' : isDark ? '#EBF4EE' : '#15211B',
          fontSize: 13,
          fontWeight: '800',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function StepperField({
  isDark,
  label,
  value,
  onMinus,
  onPlus,
}: {
  isDark: boolean;
  label: string;
  value: number;
  onMinus: () => void;
  onPlus: () => void;
}) {
  return (
    <View style={styles.stepperWrap}>
      <Text style={[styles.label, { color: isDark ? '#93A69B' : '#62756B' }]}>
        {label}
      </Text>
      <View
        style={[
          styles.stepperRow,
          {
            borderColor: isDark ? '#315244' : '#D4DED3',
            backgroundColor: isDark ? '#112019' : '#FFFFFF',
          },
        ]}
      >
        <Pressable onPress={onMinus} style={styles.stepperButton}>
          <Text style={styles.stepperSymbol}>-</Text>
        </Pressable>
        <Text
          style={[
            styles.stepperValue,
            { color: isDark ? '#EBF4EE' : '#15211B' },
          ]}
        >
          {value}
        </Text>
        <Pressable onPress={onPlus} style={styles.stepperButton}>
          <Text style={styles.stepperSymbol}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepTitle: { fontSize: 19, fontWeight: '900' },
  stepSubtitle: { fontSize: 13, fontWeight: '600' },
  optionalPill: {
    fontSize: 11,
    fontWeight: '800',
    borderWidth: 1,
    borderColor: '#4B665B',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  stepDots: { flexDirection: 'row', gap: 6, marginTop: 2 },
  stepDot: { flex: 1, height: 4, borderRadius: 99 },
  progressBarWrap: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D4DED3',
    overflow: 'hidden',
  },
  progressFill: { height: '100%' },
  row: { flexDirection: 'row', gap: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choiceChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  stepperWrap: { gap: 6 },
  stepperRow: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  stepperButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(47,138,105,0.16)',
  },
  stepperSymbol: { color: '#2F8A69', fontSize: 22, fontWeight: '900' },
  stepperValue: { fontSize: 17, fontWeight: '900' },
  label: { fontSize: 13, fontWeight: '700' },
  hint: { fontSize: 13, fontWeight: '600' },
  bio: { minHeight: 86, textAlignVertical: 'top' },
  previewCard: {
    borderRadius: 12,
    padding: 10,
    gap: 3,
  },
  previewTitle: { fontSize: 15, fontWeight: '800' },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoWrap: { position: 'relative' },
  photo: { width: 74, height: 74, borderRadius: 10, backgroundColor: '#E5EDF4' },
  photoRemove: {
    position: 'absolute',
    right: -5,
    top: -5,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#C75E56',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRemoveText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
});
