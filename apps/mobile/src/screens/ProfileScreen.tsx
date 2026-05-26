import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

import { LocationApi, MediaApi, ProfileApi, resolveMediaUrl } from '../api/client';
import { useAppSession } from '../app-context';
import { OptionPickerModal, SelectField } from '../components/OptionPickerModal';
import {
  ActionButton, AppShell, Card, ConfirmSheet, SectionHeader, TagChipSelector, TopBar,
} from '../ui/primitives';
import { decodeError, formatGenderLabel, getPalette, haptic, inputStyle } from '../ui/tokens';

const GENDER_OPTIONS = ['woman', 'man', 'non_binary'] as const;
const INTENT_OPTIONS = ['serious', 'long-term', 'friendship', 'explore', 'casual'];
const INTEREST_OPTIONS = ['travel', 'coffee', 'music', 'fitness', 'books', 'movies', 'food', 'photography', 'gaming', 'hiking', 'startups', 'art'];
const LIFESTYLE_OPTIONS = ['non-smoker', 'social-drinker', 'early-riser', 'night-owl', 'fitness-focused', 'pet-lover', 'vegetarian-friendly'];
const VALUE_OPTIONS = ['communication', 'kindness', 'respect', 'ambition', 'family', 'honesty', 'consistency'];
const PERSONALITY_OPTIONS = ['introvert', 'extrovert', 'ambivert', 'planner', 'spontaneous', 'creative', 'calm'];
const THEME_OPTIONS = ['system', 'light', 'dark'] as const;

export function ProfileScreen() {
  const { isDark, session, themeMode, setThemeMode, logout } = useAppSession();
  const palette = getPalette(isDark);
  const qc = useQueryClient();

  // ── form state ──────────────────────────────────────────────────────────────
  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState('24');
  const [city, setCity] = useState('Bengaluru');
  const [country, setCountry] = useState('India');
  const [countryCode, setCountryCode] = useState('IN');
  const [stateName, setStateName] = useState('Karnataka');
  const [stateCode, setStateCode] = useState('KA');
  const [district, setDistrict] = useState('Bangalore Urban');
  const [pincode, setPincode] = useState('');
  const [gender, setGender] = useState<'woman' | 'man' | 'non_binary'>('non_binary');
  const [pickerMode, setPickerMode] = useState<'country' | 'state' | 'district' | 'city' | null>(null);
  const [lookingFor, setLookingFor] = useState<('woman' | 'man' | 'non_binary')[]>(['woman', 'man']);
  const [preferredAgeMin, setPreferredAgeMin] = useState('21');
  const [preferredAgeMax, setPreferredAgeMax] = useState('32');
  const [maxDistanceKm, setMaxDistanceKm] = useState('80');
  const [ageDealbreaker, setAgeDealbreaker] = useState(false);
  const [distanceDealbreaker, setDistanceDealbreaker] = useState(false);
  const [showPeopleOutsidePreferences, setShowPeopleOutsidePreferences] = useState(true);
  const [travelModeEnabled, setTravelModeEnabled] = useState(false);
  const [travelModeCity, setTravelModeCity] = useState('');
  const [intents, setIntents] = useState<string[]>(['serious', 'long-term']);
  const [interests, setInterests] = useState<string[]>(['travel', 'coffee']);
  const [jobTitle, setJobTitle] = useState('');
  const [company, setCompany] = useState('');
  const [education, setEducation] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [languages, setLanguages] = useState('English,Hindi');
  const [lifestyleTags, setLifestyleTags] = useState<string[]>([]);
  const [values, setValues] = useState<string[]>([]);
  const [personalityTags, setPersonalityTags] = useState<string[]>([]);
  const [prompts, setPrompts] = useState('');
  const [openingMovesText, setOpeningMovesText] = useState('');
  const [bio, setBio] = useState('');
  const [crossPathEnabled, setCrossPathEnabled] = useState(true);
  const [crossPathRadiusKm, setCrossPathRadiusKm] = useState('2');
  const [discoverable, setDiscoverable] = useState(true);
  const [locationLat, setLocationLat] = useState<number | undefined>(undefined);
  const [locationLng, setLocationLng] = useState<number | undefined>(undefined);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  // ── queries ─────────────────────────────────────────────────────────────────
  const profileQuery = useQuery({ queryKey: ['profile-me'], queryFn: ProfileApi.me });
  const countriesQuery = useQuery({ queryKey: ['location-countries'], queryFn: LocationApi.countries, staleTime: 86400000 });
  const statesQuery = useQuery({ queryKey: ['location-states', countryCode], queryFn: () => LocationApi.states(countryCode), enabled: Boolean(countryCode), staleTime: 86400000 });
  const districtsQuery = useQuery({ queryKey: ['location-districts', countryCode, stateCode], queryFn: () => LocationApi.districts(countryCode, stateCode), enabled: Boolean(countryCode === 'IN' && stateCode), staleTime: 86400000 });
  const citiesQuery = useQuery({ queryKey: ['location-cities', countryCode, stateCode, district], queryFn: () => LocationApi.cities({ countryCode, stateCode, district, limit: 200 }), enabled: Boolean(countryCode && stateCode), staleTime: 86400000 });

  const profilePhotos = useMemo(() => (profileQuery.data?.photos || []).slice(0, 6), [profileQuery.data?.photos]);
  const countryOptions = useMemo(() => (countriesQuery.data || []).map((c) => ({ value: c.code, label: c.name })), [countriesQuery.data]);
  const stateOptions = useMemo(() => (statesQuery.data || []).map((s) => ({ value: s.code, label: s.name })), [statesQuery.data]);
  const districtOptions = useMemo(() => (districtsQuery.data || []).map((d) => ({ value: d.code, label: d.name })), [districtsQuery.data]);
  const cityOptions = useMemo(() => (citiesQuery.data || []).map((c) => ({ value: c.code, label: c.name })), [citiesQuery.data]);

  // ── populate from API ────────────────────────────────────────────────────────
  useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    setDisplayName(p.displayName || '');
    setAge(String(p.age || 24));
    setCity(p.city || 'Bengaluru');
    setCountry(p.country || 'India');
    setCountryCode(p.countryCode || 'IN');
    setStateName(p.state || 'Karnataka');
    setStateCode(p.stateCode || 'KA');
    setDistrict(p.district || 'Bangalore Urban');
    setPincode(p.pincode || '');
    setGender((p.gender as any) || 'non_binary');
    setLookingFor((p.lookingFor?.length ? p.lookingFor : ['woman', 'man']) as any);
    setPreferredAgeMin(String(p.preferredAgeMin || 21));
    setPreferredAgeMax(String(p.preferredAgeMax || 32));
    setMaxDistanceKm(String(p.maxDistanceKm || 80));
    setAgeDealbreaker(p.ageDealbreaker ?? false);
    setDistanceDealbreaker(p.distanceDealbreaker ?? false);
    setShowPeopleOutsidePreferences(p.showPeopleOutsidePreferences ?? true);
    setTravelModeEnabled(p.travelModeEnabled ?? false);
    setTravelModeCity(p.travelModeCity || '');
    setIntents(p.intents?.length ? p.intents : ['serious']);
    setInterests(p.interests?.length ? p.interests : ['travel', 'coffee']);
    setJobTitle(p.jobTitle || '');
    setCompany(p.company || '');
    setEducation(p.education || '');
    setHeightCm(p.heightCm ? String(p.heightCm) : '');
    setLanguages((p.languages || []).join(','));
    setLifestyleTags((p.lifestyleTags || []).filter((t) => !t.startsWith('pace:')));
    setValues(p.values || []);
    setPersonalityTags((p.personalityTags || []).filter((t) => !t.startsWith('style:')));
    setPrompts((p.prompts || []).join('\n'));
    setOpeningMovesText((p.openingMoves?.length ? p.openingMoves : p.openingMove ? [p.openingMove] : []).join('\n'));
    setBio(p.bio || '');
    setCrossPathEnabled(p.crossPathEnabled ?? true);
    setCrossPathRadiusKm(String(p.crossPathRadiusKm || 2));
    setDiscoverable(p.discoverable ?? true);
    setLocationLat(p.locationLat);
    setLocationLng(p.locationLng);
  }, [profileQuery.data]);

  // ── location handlers ────────────────────────────────────────────────────────
  const handleCountrySelect = (v: string) => {
    const found = (countriesQuery.data || []).find((c) => c.code === v);
    setCountryCode(v); setCountry(found?.name || 'India');
    setStateCode(''); setStateName(''); setDistrict(''); setCity(''); setPincode('');
  };
  const handleStateSelect = (v: string) => {
    const found = (statesQuery.data || []).find((s) => s.code === v);
    setStateCode(v); setStateName(found?.name || '');
    setDistrict(''); setCity(''); setPincode('');
  };
  const handleDistrictSelect = (v: string) => {
    const found = (districtsQuery.data || []).find((d) => d.code === v);
    setDistrict(found?.name || ''); setCity(''); setPincode('');
  };
  const handleCitySelect = (v: string) => {
    const found = (citiesQuery.data || []).find((c) => c.code === v);
    setCity(found?.name || '');
  };

  // ── mutations ────────────────────────────────────────────────────────────────
  const pincodeMutation = useMutation({
    mutationFn: async () => {
      const n = pincode.replace(/\D/g, '').slice(0, 6);
      if (n.length !== 6) throw new Error('Enter a valid 6-digit pincode.');
      return LocationApi.lookupPincode(n);
    },
    onSuccess: (r) => {
      if (!r.isValid) { Alert.alert('Pincode', 'No location found.'); return; }
      setPincode(r.pincode); setCountry(r.country); setCountryCode(r.countryCode);
      setStateName(r.state); setStateCode(r.stateCode); setDistrict(r.district); setCity(r.city);
      if (typeof r.locationLat === 'number') setLocationLat(r.locationLat);
      if (typeof r.locationLng === 'number') setLocationLng(r.locationLng);
    },
    onError: (e) => Alert.alert('Pincode', decodeError(e, 'Unable to validate pincode')),
  });

  const syncLocationMutation = useMutation({
    mutationFn: async () => {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('Location permission required.');
      const cur = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const rev = await Location.reverseGeocodeAsync({ latitude: cur.coords.latitude, longitude: cur.coords.longitude });
      const detectedCity = rev[0]?.city || rev[0]?.subregion || rev[0]?.region;
      const resolved = await LocationApi.resolve({
        countryCode: rev[0]?.isoCountryCode || countryCode, country: rev[0]?.country || country,
        state: rev[0]?.region || rev[0]?.subregion || stateName,
        district: rev[0]?.district || rev[0]?.subregion || district,
        city: detectedCity || city, pincode: rev[0]?.postalCode || pincode,
      });
      setLocationLat(cur.coords.latitude); setLocationLng(cur.coords.longitude);
      setCountry(resolved.country); setCountryCode(resolved.countryCode);
      setStateName(resolved.state); setStateCode(resolved.stateCode);
      setDistrict(resolved.supportsDistricts ? resolved.district : '');
      setCity(resolved.city || detectedCity || city);
      setPincode(resolved.pincode || rev[0]?.postalCode || '');
      await ProfileApi.update({
        country: resolved.country, countryCode: resolved.countryCode,
        state: resolved.state, stateCode: resolved.stateCode,
        district: resolved.supportsDistricts ? resolved.district : '',
        pincode: resolved.pincode || rev[0]?.postalCode || '',
        locationLat: cur.coords.latitude, locationLng: cur.coords.longitude,
        city: resolved.city || detectedCity || city,
      });
    },
    onSuccess: async () => {
      haptic.success();
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      Alert.alert('Location', 'Location synced.');
    },
    onError: (e) => Alert.alert('Location', decodeError(e, 'Unable to sync location')),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!displayName.trim()) throw new Error('Display name is required.');
      if (!countryCode || !stateCode || (countryCode === 'IN' && !district.trim())) throw new Error('Select country, state, and district.');
      if (!city.trim()) throw new Error('City is required.');
      const openingMoves = openingMovesText.split('\n').map((v) => v.trim()).filter(Boolean).slice(0, 3);
      return ProfileApi.update({
        displayName: displayName.trim(), age: Number(age) || 24,
        city: city.trim(), country: country.trim(), countryCode, state: stateName.trim(), stateCode,
        district: countryCode === 'IN' ? district.trim() : '', pincode: pincode.trim(),
        gender, lookingFor,
        preferredAgeMin: Number(preferredAgeMin) || 21, preferredAgeMax: Number(preferredAgeMax) || 32,
        maxDistanceKm: Number(maxDistanceKm) || 80, ageDealbreaker, distanceDealbreaker,
        showPeopleOutsidePreferences, travelModeEnabled, travelModeCity: travelModeCity.trim(),
        intents, interests, jobTitle: jobTitle.trim(), company: company.trim(), education: education.trim(),
        heightCm: Number(heightCm) || undefined,
        languages: languages.split(',').map((v) => v.trim()).filter(Boolean),
        lifestyleTags, values, personalityTags,
        prompts: prompts.split('\n').map((v) => v.trim()).filter(Boolean),
        openingMove: openingMoves[0] || '', openingMoves,
        bio: bio.trim(), crossPathEnabled, crossPathRadiusKm: Number(crossPathRadiusKm) || 2,
        locationLat, locationLng, discoverable,
      });
    },
    onSuccess: async () => {
      haptic.success();
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      Alert.alert('Saved', 'Profile updated.');
    },
    onError: (e) => Alert.alert('Profile', decodeError(e, 'Failed to update profile')),
  });

  const deleteMutation = useMutation({
    mutationFn: () => ProfileApi.remove(),
    onSuccess: async () => {
      setDeleteConfirmVisible(false);
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      Alert.alert('Deleted', 'Profile data deleted.');
    },
    onError: (e) => Alert.alert('Profile', decodeError(e, 'Failed to delete profile')),
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: async () => {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) throw new Error('Media library permission required.');
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.88, allowsMultipleSelection: true, selectionLimit: 6 });
      if (picked.canceled || !picked.assets.length) return 0;
      const results = await Promise.all(picked.assets.slice(0, 6).map((a) => MediaApi.upload({ kind: 'profile_photo', file: { uri: a.uri, name: a.fileName || `profile-${Date.now()}.jpg`, type: a.mimeType || 'image/jpeg' } })));
      return results.length;
    },
    onSuccess: async (count) => {
      if (!count) return;
      haptic.success();
      await qc.invalidateQueries({ queryKey: ['profile-me'] });
      Alert.alert('Uploaded', `${count} photo(s) added.`);
    },
    onError: (e) => Alert.alert('Upload', decodeError(e, 'Unable to upload photos')),
  });

  const removePhotoMutation = useMutation({
    mutationFn: (url: string) => ProfileApi.update({ photos: (profileQuery.data?.photos || []).filter((p) => p !== url) }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['profile-me'] }); },
    onError: (e) => Alert.alert('Photo', decodeError(e, 'Unable to remove photo')),
  });

  const toggleLookingFor = (v: 'woman' | 'man' | 'non_binary') =>
    setLookingFor((prev) => prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]);

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="Profile" badge={session.user.verified ? 'Verified' : 'Pending'} tone={session.user.verified ? 'good' : 'warn'} />

      {/* Save button (top) */}
      <ActionButton isDark={isDark} label={saveMutation.isPending ? 'Saving...' : 'Save profile'} onPress={() => saveMutation.mutate()} disabled={saveMutation.isPending} icon="checkmark-outline" />

      {/* Account info */}
      <Card isDark={isDark} soft>
        <SectionHeader isDark={isDark} title="Account" subtitle={session.user.email} />
        <View style={styles.row}>
          {THEME_OPTIONS.map((t) => (
            <Pressable key={t} onPress={() => { haptic.selection(); setThemeMode(t); }}
              style={[styles.pill, { borderColor: themeMode === t ? palette.accent2 : palette.line, backgroundColor: themeMode === t ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
              <Text style={{ color: themeMode === t ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '800' }}>{t}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Completion: {profileQuery.data?.profileCompleteness ?? 0}%
        </Text>
        <ActionButton isDark={isDark} variant="ghost" label="Sign out" onPress={logout} icon="log-out-outline" />
      </Card>

      {/* Photos */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Photos" subtitle="Add at least 3 clear photos" />
        <View style={styles.photoRow}>
          {profilePhotos.map((url) => {
            const resolved = resolveMediaUrl(url);
            return (
              <View key={url} style={styles.photoWrap}>
                <Image source={{ uri: resolved }} style={styles.photo} />
                <Pressable onPress={() => removePhotoMutation.mutate(url)} style={styles.photoRemove}>
                  <Ionicons name="close" size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            );
          })}
          {profilePhotos.length < 6 ? (
            <Pressable onPress={() => uploadPhotoMutation.mutate()} disabled={uploadPhotoMutation.isPending}
              style={[styles.photoAdd, { borderColor: palette.line, backgroundColor: palette.surface }]}>
              <Ionicons name={uploadPhotoMutation.isPending ? 'hourglass-outline' : 'add'} size={28} color={palette.accent2} />
            </Pressable>
          ) : null}
        </View>
      </Card>

      {/* Core details */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Core details" />
        <TextInput style={[styles.input, inputStyle(isDark)]} value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor={palette.muted} />
        <View style={styles.row}>
          <TextInput style={[styles.input, inputStyle(isDark), { flex: 1 }]} value={age} onChangeText={setAge} placeholder="Age" keyboardType="number-pad" placeholderTextColor={palette.muted} />
          <TextInput style={[styles.input, inputStyle(isDark), { flex: 1 }]} value={heightCm} onChangeText={setHeightCm} placeholder="Height (cm)" keyboardType="number-pad" placeholderTextColor={palette.muted} />
        </View>
        <Text style={[styles.label, { color: palette.muted }]}>Gender</Text>
        <View style={styles.row}>
          {GENDER_OPTIONS.map((g) => (
            <Pressable key={g} onPress={() => { haptic.selection(); setGender(g); }}
              style={[styles.pill, { borderColor: gender === g ? palette.accent2 : palette.line, backgroundColor: gender === g ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
              <Text style={{ color: gender === g ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '800' }}>{formatGenderLabel(g)}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.label, { color: palette.muted }]}>Looking for</Text>
        <View style={styles.row}>
          {GENDER_OPTIONS.map((g) => (
            <Pressable key={`lf-${g}`} onPress={() => { haptic.selection(); toggleLookingFor(g); }}
              style={[styles.pill, { borderColor: lookingFor.includes(g) ? palette.accent2 : palette.line, backgroundColor: lookingFor.includes(g) ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
              <Text style={{ color: lookingFor.includes(g) ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '800' }}>{formatGenderLabel(g)}</Text>
            </Pressable>
          ))}
        </View>
      </Card>

      {/* Location */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Location" />
        <SelectField isDark={isDark} label="Country" value={country} placeholder={countriesQuery.isPending ? 'Loading...' : 'Select country'} onPress={() => setPickerMode('country')} disabled={countriesQuery.isPending} />
        <SelectField isDark={isDark} label="State" value={stateName} placeholder={statesQuery.isPending ? 'Loading...' : 'Select state'} onPress={() => setPickerMode('state')} disabled={!countryCode || statesQuery.isPending} />
        {countryCode === 'IN' ? <SelectField isDark={isDark} label="District" value={district} placeholder={districtsQuery.isPending ? 'Loading...' : 'Select district'} onPress={() => setPickerMode('district')} disabled={!stateCode || districtsQuery.isPending} /> : null}
        <SelectField isDark={isDark} label="City" value={city} placeholder={citiesQuery.isPending ? 'Loading...' : 'Select city'} onPress={() => setPickerMode('city')} disabled={!stateCode || citiesQuery.isPending} />
        {countryCode === 'IN' ? (
          <View style={styles.row}>
            <TextInput style={[styles.input, inputStyle(isDark), { flex: 1 }]} value={pincode} onChangeText={(v) => setPincode(v.replace(/\D/g, '').slice(0, 6))} placeholder="Pincode" keyboardType="number-pad" placeholderTextColor={palette.muted} />
            <ActionButton isDark={isDark} variant="ghost" label={pincodeMutation.isPending ? '...' : 'Lookup'} onPress={() => pincodeMutation.mutate()} compact disabled={pincodeMutation.isPending} />
          </View>
        ) : null}
        <ActionButton isDark={isDark} variant="secondary" label={syncLocationMutation.isPending ? 'Syncing...' : 'Use current location'} onPress={() => syncLocationMutation.mutate()} disabled={syncLocationMutation.isPending} icon="location-outline" />
      </Card>

      {/* Preferences */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Preferences" />
        <View style={styles.row}>
          <TextInput style={[styles.input, inputStyle(isDark), { flex: 1 }]} value={preferredAgeMin} onChangeText={setPreferredAgeMin} placeholder="Age min" keyboardType="number-pad" placeholderTextColor={palette.muted} />
          <TextInput style={[styles.input, inputStyle(isDark), { flex: 1 }]} value={preferredAgeMax} onChangeText={setPreferredAgeMax} placeholder="Age max" keyboardType="number-pad" placeholderTextColor={palette.muted} />
          <TextInput style={[styles.input, inputStyle(isDark), { flex: 1 }]} value={maxDistanceKm} onChangeText={setMaxDistanceKm} placeholder="km" keyboardType="number-pad" placeholderTextColor={palette.muted} />
        </View>
        <View style={styles.row}>
          {[
            { label: 'Age dealbreaker', value: ageDealbreaker, set: setAgeDealbreaker },
            { label: 'Distance dealbreaker', value: distanceDealbreaker, set: setDistanceDealbreaker },
          ].map(({ label, value, set }) => (
            <Pressable key={label} onPress={() => { haptic.selection(); set((v) => !v); }}
              style={[styles.pill, { borderColor: value ? palette.accent2 : palette.line, backgroundColor: value ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
              <Text style={{ color: value ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '800' }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.row}>
          <Pressable onPress={() => { haptic.selection(); setShowPeopleOutsidePreferences(true); }}
            style={[styles.pill, { flex: 1, borderColor: showPeopleOutsidePreferences ? palette.accent2 : palette.line, backgroundColor: showPeopleOutsidePreferences ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
            <Text style={{ color: showPeopleOutsidePreferences ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '800' }}>Broaden if pool low</Text>
          </Pressable>
          <Pressable onPress={() => { haptic.selection(); setShowPeopleOutsidePreferences(false); }}
            style={[styles.pill, { flex: 1, borderColor: !showPeopleOutsidePreferences ? palette.accent2 : palette.line, backgroundColor: !showPeopleOutsidePreferences ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
            <Text style={{ color: !showPeopleOutsidePreferences ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '800' }}>Stay strict</Text>
          </Pressable>
        </View>
        <View style={styles.row}>
          <Pressable onPress={() => { haptic.selection(); setTravelModeEnabled((v) => !v); }}
            style={[styles.pill, { borderColor: travelModeEnabled ? palette.accent2 : palette.line, backgroundColor: travelModeEnabled ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
            <Text style={{ color: travelModeEnabled ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '800' }}>Travel mode</Text>
          </Pressable>
        </View>
        {travelModeEnabled ? <TextInput style={[styles.input, inputStyle(isDark)]} value={travelModeCity} onChangeText={setTravelModeCity} placeholder="Travel city" placeholderTextColor={palette.muted} /> : null}
      </Card>

      {/* Intents */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Relationship goals" subtitle="What are you looking for?" />
        <TagChipSelector isDark={isDark} options={INTENT_OPTIONS} selected={intents} onToggle={(v) => setIntents((p) => p.includes(v) ? p.filter((x) => x !== v) : [...p, v])} />
      </Card>

      {/* Interests */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Interests" subtitle="Pick at least 3" />
        <TagChipSelector isDark={isDark} options={INTEREST_OPTIONS} selected={interests} onToggle={(v) => setInterests((p) => p.includes(v) ? p.filter((x) => x !== v) : [...p, v])} maxSelect={10} />
      </Card>

      {/* About you */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="About you" />
        <TextInput style={[styles.input, inputStyle(isDark)]} value={jobTitle} onChangeText={setJobTitle} placeholder="Job title" placeholderTextColor={palette.muted} />
        <TextInput style={[styles.input, inputStyle(isDark)]} value={company} onChangeText={setCompany} placeholder="Company" placeholderTextColor={palette.muted} />
        <TextInput style={[styles.input, inputStyle(isDark)]} value={education} onChangeText={setEducation} placeholder="Education" placeholderTextColor={palette.muted} />
        <TextInput style={[styles.input, inputStyle(isDark)]} value={languages} onChangeText={setLanguages} placeholder="Languages (comma separated)" placeholderTextColor={palette.muted} />
        <TextInput style={[styles.input, inputStyle(isDark), { minHeight: 80 }]} value={bio} onChangeText={setBio} placeholder="Bio" placeholderTextColor={palette.muted} multiline />
      </Card>

      {/* Lifestyle */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Lifestyle" />
        <TagChipSelector isDark={isDark} options={LIFESTYLE_OPTIONS} selected={lifestyleTags} onToggle={(v) => setLifestyleTags((p) => p.includes(v) ? p.filter((x) => x !== v) : [...p, v])} />
      </Card>

      {/* Values */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Values" />
        <TagChipSelector isDark={isDark} options={VALUE_OPTIONS} selected={values} onToggle={(v) => setValues((p) => p.includes(v) ? p.filter((x) => x !== v) : [...p, v])} />
      </Card>

      {/* Personality */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Personality" />
        <TagChipSelector isDark={isDark} options={PERSONALITY_OPTIONS} selected={personalityTags} onToggle={(v) => setPersonalityTags((p) => p.includes(v) ? p.filter((x) => x !== v) : [...p, v])} />
      </Card>

      {/* Prompts & opening moves */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Prompts & openers" subtitle="One per line, up to 3" />
        <TextInput style={[styles.input, inputStyle(isDark), { minHeight: 80 }]} value={prompts} onChangeText={setPrompts} placeholder="My ideal Sunday is..." placeholderTextColor={palette.muted} multiline />
        <TextInput style={[styles.input, inputStyle(isDark), { minHeight: 60 }]} value={openingMovesText} onChangeText={setOpeningMovesText} placeholder="Opening move (one per line)" placeholderTextColor={palette.muted} multiline />
      </Card>

      {/* Discovery settings */}
      <Card isDark={isDark}>
        <SectionHeader isDark={isDark} title="Discovery settings" />
        <View style={styles.row}>
          <Pressable onPress={() => { haptic.selection(); setDiscoverable((v) => !v); }}
            style={[styles.pill, { borderColor: discoverable ? palette.accent2 : palette.line, backgroundColor: discoverable ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
            <Text style={{ color: discoverable ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '800' }}>Discoverable</Text>
          </Pressable>
          <Pressable onPress={() => { haptic.selection(); setCrossPathEnabled((v) => !v); }}
            style={[styles.pill, { borderColor: crossPathEnabled ? palette.accent2 : palette.line, backgroundColor: crossPathEnabled ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
            <Text style={{ color: crossPathEnabled ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '800' }}>Cross Paths</Text>
          </Pressable>
        </View>
        {crossPathEnabled ? (
          <TextInput style={[styles.input, inputStyle(isDark)]} value={crossPathRadiusKm} onChangeText={setCrossPathRadiusKm} placeholder="Cross Paths radius (km)" keyboardType="number-pad" placeholderTextColor={palette.muted} />
        ) : null}
      </Card>

      {/* Save button (bottom) */}
      <ActionButton isDark={isDark} label={saveMutation.isPending ? 'Saving...' : 'Save profile'} onPress={() => saveMutation.mutate()} disabled={saveMutation.isPending} icon="checkmark-outline" />

      {/* Danger zone */}
      <Card isDark={isDark} soft>
        <SectionHeader isDark={isDark} title="Danger zone" />
        <ActionButton isDark={isDark} variant="danger" label="Delete profile data" onPress={() => setDeleteConfirmVisible(true)} icon="trash-outline" />
      </Card>

      {/* Pickers */}
      <OptionPickerModal isDark={isDark} visible={pickerMode === 'country'} title="Select country" options={countryOptions} selectedValue={countryCode} onClose={() => setPickerMode(null)} onSelect={handleCountrySelect} searchPlaceholder="Search countries" />
      <OptionPickerModal isDark={isDark} visible={pickerMode === 'state'} title="Select state" options={stateOptions} selectedValue={stateCode} onClose={() => setPickerMode(null)} onSelect={handleStateSelect} searchPlaceholder="Search states" />
      <OptionPickerModal isDark={isDark} visible={pickerMode === 'district'} title="Select district" options={districtOptions} selectedValue={district} onClose={() => setPickerMode(null)} onSelect={handleDistrictSelect} searchPlaceholder="Search districts" />
      <OptionPickerModal isDark={isDark} visible={pickerMode === 'city'} title="Select city" options={cityOptions} selectedValue={city} onClose={() => setPickerMode(null)} onSelect={handleCitySelect} searchPlaceholder="Search cities" />

      <ConfirmSheet isDark={isDark} visible={deleteConfirmVisible} title="Delete profile data?" message="This removes your profile. Your account remains. You can recreate it anytime." confirmLabel="Delete" onConfirm={() => deleteMutation.mutate()} onCancel={() => setDeleteConfirmVisible(false)} danger />
    </AppShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  label: { fontSize: 13, fontWeight: '700' },
  meta: { fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, fontWeight: '600', minHeight: 48 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoWrap: { position: 'relative' },
  photo: { width: 88, height: 88, borderRadius: 14 },
  photoRemove: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  photoAdd: { width: 88, height: 88, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
});
