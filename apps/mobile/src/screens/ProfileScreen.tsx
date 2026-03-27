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
import { useAppSession } from '../app-context';
import { OptionPickerModal, SelectField } from '../components/OptionPickerModal';
import { ActionButton, AppShell, Card, TopBar } from '../ui/primitives';
import { decodeError, getPalette, inputStyle } from '../ui/tokens';

const GENDER_OPTIONS = ['woman', 'man', 'non_binary'] as const;

export function ProfileScreen() {
  const { isDark, session, themeMode, setThemeMode, logout } = useAppSession();
  const palette = getPalette(isDark);
  const qc = useQueryClient();

  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState('24');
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
  const [preferredAgeMin, setPreferredAgeMin] = useState('21');
  const [preferredAgeMax, setPreferredAgeMax] = useState('32');
  const [preferredCities, setPreferredCities] = useState('');
  const [maxDistanceKm, setMaxDistanceKm] = useState('80');
  const [ageDealbreaker, setAgeDealbreaker] = useState(false);
  const [distanceDealbreaker, setDistanceDealbreaker] = useState(false);
  const [showPeopleOutsidePreferences, setShowPeopleOutsidePreferences] =
    useState(true);
  const [travelModeEnabled, setTravelModeEnabled] = useState(false);
  const [travelModeCity, setTravelModeCity] = useState('');
  const [intents, setIntents] = useState('serious,long-term');
  const [interests, setInterests] = useState('travel,coffee');
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [education, setEducation] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [languages, setLanguages] = useState('English,Hindi');
  const [lifestyleTags, setLifestyleTags] = useState('');
  const [values, setValues] = useState('');
  const [personalityTags, setPersonalityTags] = useState('');
  const [prompts, setPrompts] = useState('');
  const [openingMovesText, setOpeningMovesText] = useState('');
  const [bio, setBio] = useState('');
  const [crossPathEnabled, setCrossPathEnabled] = useState(true);
  const [crossPathRadiusKm, setCrossPathRadiusKm] = useState('2');
  const [discoverable, setDiscoverable] = useState(true);
  const [locationLat, setLocationLat] = useState<number | undefined>(undefined);
  const [locationLng, setLocationLng] = useState<number | undefined>(undefined);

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

  const profilePhotos = useMemo(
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
    setAge(String(profile.age || 24));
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
    setPreferredAgeMin(String(profile.preferredAgeMin || 21));
    setPreferredAgeMax(String(profile.preferredAgeMax || 32));
    setPreferredCities((profile.preferredCities || []).join(','));
    setMaxDistanceKm(String(profile.maxDistanceKm || 80));
    setAgeDealbreaker(profile.ageDealbreaker ?? false);
    setDistanceDealbreaker(profile.distanceDealbreaker ?? false);
    setShowPeopleOutsidePreferences(
      profile.showPeopleOutsidePreferences ?? true,
    );
    setTravelModeEnabled(profile.travelModeEnabled ?? false);
    setTravelModeCity(profile.travelModeCity || '');
    setIntents((profile.intents || []).join(','));
    setInterests((profile.interests || []).join(','));
    setJobTitle(profile.jobTitle || '');
    setCompany(profile.company || '');
    setEducation(profile.education || '');
    setHeightCm(profile.heightCm ? String(profile.heightCm) : '');
    setLanguages((profile.languages || []).join(','));
    setLifestyleTags((profile.lifestyleTags || []).join(','));
    setValues((profile.values || []).join(','));
    setPersonalityTags((profile.personalityTags || []).join(','));
    setPrompts((profile.prompts || []).join('\n'));
    setOpeningMovesText(
      (profile.openingMoves?.length
        ? profile.openingMoves
        : profile.openingMove
          ? [profile.openingMove]
          : []
      ).join('\n'),
    );
    setBio(profile.bio || '');
    setCrossPathEnabled(profile.crossPathEnabled ?? true);
    setCrossPathRadiusKm(String(profile.crossPathRadiusKm || 2));
    setDiscoverable(profile.discoverable ?? true);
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

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!displayName.trim()) {
        throw new Error('Display name is required.');
      }
      if (!countryCode || !stateCode || (countryCode === 'IN' && !district.trim())) {
        throw new Error('Select your country, state, and district before saving.');
      }
      if (!city.trim()) {
        throw new Error('City or locality is required.');
      }

      const openingMoves = openingMovesText
        .split('\n')
        .map((v) => v.trim())
        .filter(Boolean)
        .slice(0, 3);

      return ProfileApi.update({
        displayName: displayName.trim() || 'Zenvy User',
        age: Number(age) || 24,
        city: city.trim() || 'Bengaluru',
        country: country.trim() || 'India',
        countryCode: countryCode || 'IN',
        state: stateName.trim() || 'Karnataka',
        stateCode: stateCode || 'KA',
        district: countryCode === 'IN' ? district.trim() || 'Bangalore Urban' : '',
        pincode: pincode.trim(),
        gender,
        lookingFor,
        preferredAgeMin: Number(preferredAgeMin) || 21,
        preferredAgeMax: Number(preferredAgeMax) || 32,
        preferredCities: preferredCities
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        maxDistanceKm: Number(maxDistanceKm) || 80,
        ageDealbreaker,
        distanceDealbreaker,
        showPeopleOutsidePreferences,
        travelModeEnabled,
        travelModeCity: travelModeCity.trim(),
        intents: intents
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        interests: interests
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        jobTitle: jobTitle.trim(),
        company: company.trim(),
        education: education.trim(),
        heightCm: Number(heightCm) || undefined,
        languages: languages
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        lifestyleTags: lifestyleTags
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        values: values
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        personalityTags: personalityTags
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
        prompts: prompts
          .split('\n')
          .map((v) => v.trim())
          .filter(Boolean),
        openingMove: openingMoves[0] || '',
        openingMoves,
        bio: bio.trim(),
        crossPathEnabled,
        crossPathRadiusKm: Number(crossPathRadiusKm) || 2,
        locationLat,
        locationLng,
        discoverable,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      await qc.invalidateQueries({ queryKey: ['cross-paths'] });
      Alert.alert('Profile', 'Profile updated');
    },
    onError: (error) => Alert.alert('Profile', decodeError(error, 'Failed to update profile')),
  });

  const deleteMutation = useMutation({
    mutationFn: () => ProfileApi.remove(),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      Alert.alert('Profile', 'Profile data deleted. You can create it again from this screen.');
    },
    onError: (error) => Alert.alert('Profile', decodeError(error, 'Failed to delete profile')),
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: async () => {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        throw new Error('Media library permission is required to upload photos.');
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.88,
        allowsMultipleSelection: true,
        selectionLimit: 6,
      });
      if (picked.canceled || picked.assets.length === 0) return 0;

      const uploads = picked.assets.slice(0, 6).map((asset) =>
        MediaApi.upload({
          kind: 'profile_photo',
          file: {
            uri: asset.uri,
            name: asset.fileName || `profile-${Date.now()}.jpg`,
            type: asset.mimeType || 'image/jpeg',
          },
        }),
      );
      const results = await Promise.all(uploads);
      return results.length;
    },
    onSuccess: async (count) => {
      if (!count) return;
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      Alert.alert('Photos uploaded', `${count} photo(s) uploaded to your profile.`);
    },
    onError: (error) =>
      Alert.alert('Upload failed', decodeError(error, 'Unable to upload photos')),
  });

  const removePhotoMutation = useMutation({
    mutationFn: async (photoUrl: string) => {
      const nextPhotos = (profileQuery.data?.photos || []).filter(
        (item) => item !== photoUrl,
      );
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
        throw new Error('Location permission is required.');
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
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      await qc.invalidateQueries({ queryKey: ['cross-paths'] });
      Alert.alert('Location', 'Location synced for nearby discovery.');
    },
    onError: (error) =>
      Alert.alert('Location', decodeError(error, 'Unable to sync location')),
  });

  const toggleLookingFor = (value: 'woman' | 'man' | 'non_binary') => {
    setLookingFor((prev) =>
      prev.includes(value) ? prev.filter((entry) => entry !== value) : [...prev, value],
    );
  };

  return (
    <AppShell isDark={isDark}>
      <TopBar
        isDark={isDark}
        title="Profile"
        badge={session.user.verified ? 'Verified profile' : 'Verification pending'}
        tone={session.user.verified ? 'good' : 'warn'}
      />

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>{session.user.email}</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Account type: {session.user.role === 'user' ? 'Member' : 'Admin'}
        </Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Onboarding: {profileQuery.data?.onboardingCompleted ? 'Complete' : 'Pending'} | Profile completion:{' '}
          {profileQuery.data?.profileCompleteness ?? 0}%
        </Text>
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Photos</Text>
        <View style={styles.photoRow}>
          {profilePhotos.length === 0 ? (
            <Text style={[styles.meta, { color: palette.muted }]}>
              Add at least 3 clear photos for better matches.
            </Text>
          ) : null}
          {profilePhotos.map((url) => {
            const resolved = resolveMediaUrl(url);
            return (
              <View key={resolved || url} style={styles.photoWrap}>
                <Image source={{ uri: resolved }} style={styles.photo} />
                <Pressable
                  onPress={() => removePhotoMutation.mutate(url)}
                  style={styles.photoRemove}
                >
                  <Text style={styles.photoRemoveText}>x</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
        <ActionButton
          isDark={isDark}
          variant="secondary"
          label={uploadPhotoMutation.isPending ? 'Uploading...' : 'Upload photos'}
          onPress={() => uploadPhotoMutation.mutate()}
          disabled={uploadPhotoMutation.isPending}
        />
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Core details</Text>
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={displayName}
          onChangeText={setDisplayName}
          placeholder="Display name"
          placeholderTextColor={palette.muted}
        />
        <View style={styles.row}>
          <TextInput
            style={[styles.input, inputStyle(isDark), { flex: 1 }]}
            value={age}
            onChangeText={setAge}
            placeholder="Age"
            keyboardType="number-pad"
            placeholderTextColor={palette.muted}
          />
          <TextInput
            style={[styles.input, inputStyle(isDark), { flex: 1 }]}
            value={heightCm}
            onChangeText={setHeightCm}
            placeholder="Height (cm)"
            keyboardType="number-pad"
            placeholderTextColor={palette.muted}
          />
        </View>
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
        <View style={styles.row}>
          {GENDER_OPTIONS.map((option) => (
            <Pressable
              key={option}
              onPress={() => setGender(option)}
              style={[
                styles.modePill,
                {
                  borderColor: palette.line,
                  backgroundColor:
                    option === gender
                      ? isDark
                        ? '#203A2E'
                        : '#EEF5EA'
                      : palette.surface,
                },
              ]}
            >
              <Text
                style={{
                  color: option === gender ? palette.accent2 : palette.text,
                  fontWeight: '800',
                  fontSize: 12,
                }}
              >
                {option}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.label, { color: palette.muted }]}>Looking for</Text>
        <View style={styles.row}>
          {GENDER_OPTIONS.map((option) => (
            <Pressable
              key={`lf-${option}`}
              onPress={() => toggleLookingFor(option)}
              style={[
                styles.modePill,
                {
                  borderColor: palette.line,
                  backgroundColor: lookingFor.includes(option)
                    ? isDark
                      ? '#203A2E'
                      : '#EEF5EA'
                    : palette.surface,
                },
              ]}
            >
              <Text
                style={{
                  color: lookingFor.includes(option) ? palette.accent2 : palette.text,
                  fontWeight: '800',
                  fontSize: 12,
                }}
              >
                {option}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Preferences</Text>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, inputStyle(isDark), { flex: 1 }]}
            value={preferredAgeMin}
            onChangeText={setPreferredAgeMin}
            placeholder="Preferred age min"
            keyboardType="number-pad"
            placeholderTextColor={palette.muted}
          />
          <TextInput
            style={[styles.input, inputStyle(isDark), { flex: 1 }]}
            value={preferredAgeMax}
            onChangeText={setPreferredAgeMax}
            placeholder="Preferred age max"
            keyboardType="number-pad"
            placeholderTextColor={palette.muted}
          />
        </View>
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={preferredCities}
          onChangeText={setPreferredCities}
          placeholder="Preferred cities (comma separated)"
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={maxDistanceKm}
          onChangeText={setMaxDistanceKm}
          placeholder="Max distance in km"
          keyboardType="number-pad"
          placeholderTextColor={palette.muted}
        />
        <Text style={[styles.label, { color: palette.muted }]}>
          Dealbreakers and fallback
        </Text>
        <View style={styles.row}>
          <Pressable
            onPress={() => setAgeDealbreaker((value) => !value)}
            style={[
              styles.modePill,
              {
                borderColor: palette.line,
                backgroundColor: ageDealbreaker
                  ? isDark
                    ? '#203A2E'
                    : '#EEF5EA'
                  : palette.surface,
              },
            ]}
          >
            <Text style={{ color: ageDealbreaker ? palette.accent2 : palette.text, fontWeight: '800', fontSize: 12 }}>
              Age dealbreaker
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setDistanceDealbreaker((value) => !value)}
            style={[
              styles.modePill,
              {
                borderColor: palette.line,
                backgroundColor: distanceDealbreaker
                  ? isDark
                    ? '#203A2E'
                    : '#EEF5EA'
                  : palette.surface,
              },
            ]}
          >
            <Text style={{ color: distanceDealbreaker ? palette.accent2 : palette.text, fontWeight: '800', fontSize: 12 }}>
              Distance dealbreaker
            </Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <Pressable
            onPress={() => setShowPeopleOutsidePreferences(true)}
            style={[
              styles.modePill,
              {
                borderColor: palette.line,
                backgroundColor: showPeopleOutsidePreferences
                  ? isDark
                    ? '#203A2E'
                    : '#EEF5EA'
                  : palette.surface,
              },
            ]}
          >
            <Text style={{ color: showPeopleOutsidePreferences ? palette.accent2 : palette.text, fontWeight: '800', fontSize: 12 }}>
              Show others if pool is low
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setShowPeopleOutsidePreferences(false)}
            style={[
              styles.modePill,
              {
                borderColor: palette.line,
                backgroundColor: !showPeopleOutsidePreferences
                  ? isDark
                    ? '#203A2E'
                    : '#EEF5EA'
                  : palette.surface,
              },
            ]}
          >
            <Text style={{ color: !showPeopleOutsidePreferences ? palette.accent2 : palette.text, fontWeight: '800', fontSize: 12 }}>
              Stay strict
            </Text>
          </Pressable>
        </View>
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={intents}
          onChangeText={setIntents}
          placeholder="Intent tags (comma separated)"
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={interests}
          onChangeText={setInterests}
          placeholder="Interest tags (comma separated)"
          placeholderTextColor={palette.muted}
        />
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>About you</Text>
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={jobTitle}
          onChangeText={setJobTitle}
          placeholder="Job title"
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={company}
          onChangeText={setCompany}
          placeholder="Company"
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={education}
          onChangeText={setEducation}
          placeholder="Education"
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={languages}
          onChangeText={setLanguages}
          placeholder="Languages (comma separated)"
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={lifestyleTags}
          onChangeText={setLifestyleTags}
          placeholder="Lifestyle tags (comma separated)"
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={values}
          onChangeText={setValues}
          placeholder="Values (comma separated)"
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={personalityTags}
          onChangeText={setPersonalityTags}
          placeholder="Personality tags (comma separated)"
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark), styles.bio]}
          value={openingMovesText}
          onChangeText={setOpeningMovesText}
          placeholder="Opening moves (one per line, up to 3)"
          multiline
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark), styles.bio]}
          value={prompts}
          onChangeText={setPrompts}
          placeholder="Prompts (one per line)"
          multiline
          placeholderTextColor={palette.muted}
        />
        <TextInput
          style={[styles.input, inputStyle(isDark), styles.bio]}
          value={bio}
          onChangeText={setBio}
          placeholder="Bio"
          multiline
          placeholderTextColor={palette.muted}
        />
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>
          Location and cross paths
        </Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Current coordinates:{' '}
          {typeof locationLat === 'number' && typeof locationLng === 'number'
            ? `${locationLat.toFixed(4)}, ${locationLng.toFixed(4)}`
            : 'not set'}
        </Text>
        <ActionButton
          isDark={isDark}
          variant="secondary"
          label={syncLocationMutation.isPending ? 'Syncing location...' : 'Use current location'}
          onPress={() => syncLocationMutation.mutate()}
          disabled={syncLocationMutation.isPending}
        />
        <View style={styles.row}>
          <ActionButton
            isDark={isDark}
            variant={crossPathEnabled ? 'primary' : 'ghost'}
            label="Cross Paths ON"
            onPress={() => setCrossPathEnabled(true)}
            compact
          />
          <ActionButton
            isDark={isDark}
            variant={!crossPathEnabled ? 'primary' : 'ghost'}
            label="Cross Paths OFF"
            onPress={() => setCrossPathEnabled(false)}
            compact
          />
        </View>
        <Text style={[styles.label, { color: palette.muted }]}>Travel mode</Text>
        <View style={styles.row}>
          <ActionButton
            isDark={isDark}
            variant={travelModeEnabled ? 'secondary' : 'ghost'}
            label="Travel mode ON"
            onPress={() => setTravelModeEnabled(true)}
            compact
          />
          <ActionButton
            isDark={isDark}
            variant={!travelModeEnabled ? 'secondary' : 'ghost'}
            label="Travel mode OFF"
            onPress={() => setTravelModeEnabled(false)}
            compact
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
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={crossPathRadiusKm}
          onChangeText={setCrossPathRadiusKm}
          keyboardType="number-pad"
          placeholder="Cross path radius in km"
          placeholderTextColor={palette.muted}
        />
        <View style={styles.row}>
          <ActionButton
            isDark={isDark}
            variant={discoverable ? 'secondary' : 'ghost'}
            label="Discoverable"
            onPress={() => setDiscoverable(true)}
            compact
          />
          <ActionButton
            isDark={isDark}
            variant={!discoverable ? 'secondary' : 'ghost'}
            label="Hidden"
            onPress={() => setDiscoverable(false)}
            compact
          />
        </View>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>Theme mode</Text>
        <View style={styles.row}>
          {(['system', 'light', 'dark'] as const).map((mode) => (
            <Pressable
              key={mode}
              onPress={() => setThemeMode(mode)}
              style={[
                styles.modePill,
                {
                  borderColor: palette.line,
                  backgroundColor:
                    mode === themeMode
                      ? isDark
                        ? '#203A2E'
                        : '#EEF5EA'
                      : palette.surface,
                },
              ]}
            >
              <Text
                style={{
                  color: mode === themeMode ? palette.accent2 : palette.text,
                  fontWeight: '800',
                }}
              >
                {mode}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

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

      <ActionButton
        isDark={isDark}
        label={saveMutation.isPending ? 'Saving...' : 'Save profile'}
        onPress={() => saveMutation.mutate()}
        disabled={saveMutation.isPending}
      />
      <ActionButton
        isDark={isDark}
        variant="danger"
        label={deleteMutation.isPending ? 'Deleting...' : 'Delete profile data'}
        onPress={() =>
          Alert.alert('Delete profile', 'This will remove your profile details. Continue?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate() },
          ])
        }
        disabled={deleteMutation.isPending}
      />
      <ActionButton isDark={isDark} variant="danger" label="Logout" onPress={logout} />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  meta: { fontSize: 14, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
  },
  bio: { minHeight: 80, textAlignVertical: 'top' },
  modePill: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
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
    backgroundColor: '#FF6B6B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoRemoveText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
});
