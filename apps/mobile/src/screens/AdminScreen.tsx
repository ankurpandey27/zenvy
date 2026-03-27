import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { AdminApi, LocationApi } from '../api/client';
import { useAppSession } from '../app-context';
import { OptionPickerModal, SelectField } from '../components/OptionPickerModal';
import { ActionButton, AppShell, Badge, Card, TopBar } from '../ui/primitives';
import { decodeError, getPalette, inputStyle } from '../ui/tokens';

type PickerMode = 'country' | 'state' | 'district' | 'city' | null;

interface SeedSummary {
  title: string;
  lines: string[];
}

export function AdminScreen() {
  const { isDark, session } = useAppSession();
  const palette = getPalette(isDark);
  const qc = useQueryClient();
  const isAdmin = session.user.role !== 'user';

  const [pickerMode, setPickerMode] = useState<PickerMode>(null);
  const [countryCode, setCountryCode] = useState('');
  const [countryName, setCountryName] = useState('');
  const [stateCode, setStateCode] = useState('');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [query, setQuery] = useState('');
  const [seedSummary, setSeedSummary] = useState<SeedSummary | null>(null);

  const filters = useMemo(
    () => ({
      countryCode: countryCode || undefined,
      stateCode: stateCode || undefined,
      district: district || undefined,
      city: city || undefined,
      pincode: pincode || undefined,
      query: query || undefined,
    }),
    [city, countryCode, district, pincode, query, stateCode],
  );

  const countriesQuery = useQuery({
    queryKey: ['location-countries'],
    queryFn: LocationApi.countries,
    staleTime: 24 * 60 * 60 * 1000,
    enabled: isAdmin,
  });
  const statesQuery = useQuery({
    queryKey: ['location-states', countryCode],
    queryFn: () => LocationApi.states(countryCode),
    staleTime: 24 * 60 * 60 * 1000,
    enabled: isAdmin && Boolean(countryCode),
  });
  const districtsQuery = useQuery({
    queryKey: ['location-districts', countryCode, stateCode],
    queryFn: () => LocationApi.districts(countryCode, stateCode),
    staleTime: 24 * 60 * 60 * 1000,
    enabled: isAdmin && countryCode === 'IN' && Boolean(stateCode),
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
    staleTime: 24 * 60 * 60 * 1000,
    enabled: isAdmin && Boolean(countryCode && stateCode),
  });

  const dashboardQuery = useQuery({
    queryKey: ['admin-dashboard', filters],
    queryFn: () => AdminApi.dashboard(filters),
    enabled: isAdmin,
  });
  const usersQuery = useQuery({
    queryKey: ['admin-users', filters],
    queryFn: () => AdminApi.users({ ...filters, limit: 40 }),
    enabled: isAdmin,
  });
  const reportsQuery = useQuery({
    queryKey: ['admin-reports'],
    queryFn: () => AdminApi.reports(12),
    enabled: isAdmin,
  });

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

  const handleCountrySelect = (value: string) => {
    const selected = (countriesQuery.data || []).find((item) => item.code === value);
    setCountryCode(value);
    setCountryName(selected?.name || '');
    setStateCode('');
    setStateName('');
    setDistrict('');
    setCity('');
  };

  const handleStateSelect = (value: string) => {
    const selected = (statesQuery.data || []).find((item) => item.code === value);
    setStateCode(value);
    setStateName(selected?.name || '');
    setDistrict('');
    setCity('');
  };

  const handleDistrictSelect = (value: string) => {
    const selected = (districtsQuery.data || []).find((item) => item.code === value);
    setDistrict(selected?.name || '');
    setCity('');
  };

  const handleCitySelect = (value: string) => {
    const selected = (citiesQuery.data || []).find((item) => item.code === value);
    setCity(selected?.name || '');
  };

  const resetFilters = () => {
    setCountryCode('');
    setCountryName('');
    setStateCode('');
    setStateName('');
    setDistrict('');
    setCity('');
    setPincode('');
    setQuery('');
  };

  const seedDemoMutation = useMutation({
    mutationFn: AdminApi.seedDemo,
    onSuccess: async (result) => {
      setSeedSummary({
        title: 'Demo dataset ready',
        lines: [
          `Created users: ${result.createdUsers}`,
          `Profiles: ${result.profilesSeeded}`,
          `Matches: ${result.matchesSeeded}`,
          `Admin: ${result.credentials.admin.email} / ${result.credentials.admin.password}`,
          `Primary member: ${result.credentials.users[0]?.email} / ${result.credentials.users[0]?.password}`,
        ],
      });
      await qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      await qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (error) => Alert.alert('Admin', decodeError(error, 'Seeding failed')),
  });

  const bulkSeedMutation = useMutation({
    mutationFn: (count: number) => AdminApi.seedBulk(count),
    onSuccess: async (result) => {
      setSeedSummary({
        title: `Bulk seed ready (${result.requested})`,
        lines: [
          `Created: ${result.createdUsers}`,
          `Updated: ${result.updatedUsers}`,
          `Women: ${result.womenSeeded}`,
          `Men: ${result.menSeeded}`,
          `Sample matches: ${result.sampleMatchesSeeded ?? 0}`,
          `Login: ${result.sampleCredential.email} / ${result.sampleCredential.password}`,
        ],
      });
      await qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      await qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (error) =>
      Alert.alert('Admin', decodeError(error, 'Bulk seeding failed')),
  });

  const reviewReportMutation = useMutation({
    mutationFn: ({
      reportId,
      status,
      resolutionAction,
    }: {
      reportId: string;
      status: 'reviewing' | 'resolved' | 'dismissed';
      resolutionAction?: string;
    }) =>
      AdminApi.reviewReport(reportId, {
        status,
        resolutionAction,
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      await qc.invalidateQueries({ queryKey: ['admin-reports'] });
      await qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (error) =>
      Alert.alert('Admin', decodeError(error, 'Unable to review report')),
  });

  if (!isAdmin) {
    return (
      <AppShell isDark={isDark}>
        <TopBar isDark={isDark} title="Admin" badge="Restricted" tone="warn" />
        <Card isDark={isDark} soft>
          <Text style={[styles.meta, { color: palette.warning }]}>Admin role required.</Text>
        </Card>
      </AppShell>
    );
  }

  const geoInsights = dashboardQuery.data?.geoInsights;

  return (
    <AppShell isDark={isDark}>
      <TopBar isDark={isDark} title="Admin Console" badge="Operations" tone="warn" />

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Filters</Text>
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={query}
          onChangeText={setQuery}
          placeholder="Search member, city, phone, pincode"
          placeholderTextColor={palette.muted}
        />
        <View style={styles.row}>
          <SelectField
            isDark={isDark}
            label="Country"
            value={countryName}
            placeholder="All countries"
            onPress={() => setPickerMode('country')}
            disabled={countriesQuery.isPending}
          />
          <SelectField
            isDark={isDark}
            label="State"
            value={stateName}
            placeholder="All states"
            onPress={() => setPickerMode('state')}
            disabled={!countryCode || statesQuery.isPending}
          />
        </View>
        <View style={styles.row}>
          <SelectField
            isDark={isDark}
            label="District"
            value={district}
            placeholder={countryCode === 'IN' ? 'All districts' : 'Not used'}
            onPress={() => setPickerMode('district')}
            disabled={countryCode !== 'IN' || !stateCode || districtsQuery.isPending}
          />
          <SelectField
            isDark={isDark}
            label="City"
            value={city}
            placeholder="All cities"
            onPress={() => setPickerMode('city')}
            disabled={!stateCode || citiesQuery.isPending}
          />
        </View>
        <TextInput
          style={[styles.input, inputStyle(isDark)]}
          value={pincode}
          onChangeText={(value) => setPincode(value.replace(/\D/g, '').slice(0, 6))}
          placeholder="Pincode"
          keyboardType="number-pad"
          placeholderTextColor={palette.muted}
        />
        <ActionButton
          isDark={isDark}
          variant="ghost"
          label="Reset filters"
          onPress={resetFilters}
        />
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>KPIs</Text>
        <View style={styles.kpiGrid}>
          <Kpi label="Users" value={dashboardQuery.data?.users ?? 0} color={palette.text} />
          <Kpi label="Verified" value={dashboardQuery.data?.verifiedUsers ?? 0} color={palette.text} />
          <Kpi label="Active matches" value={dashboardQuery.data?.activeMatches ?? 0} color={palette.text} />
          <Kpi label="Pending" value={dashboardQuery.data?.pendingMatches ?? 0} color={palette.text} />
          <Kpi label="Subscriptions" value={dashboardQuery.data?.activeSubscriptions ?? 0} color={palette.text} />
          <Kpi label="Open reports" value={dashboardQuery.data?.openReports ?? 0} color={palette.text} />
          <Kpi
            label="Unlock credits"
            value={dashboardQuery.data?.credits.totalUnlockCredits ?? 0}
            color={palette.text}
          />
        </View>
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>Geo insights</Text>
        <GeoSection title="Countries" items={geoInsights?.countries || []} isDark={isDark} />
        <GeoSection title="States" items={geoInsights?.states || []} isDark={isDark} />
        <GeoSection title="Districts" items={geoInsights?.districts || []} isDark={isDark} />
        <GeoSection title="Cities" items={geoInsights?.cities || []} isDark={isDark} />
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Seed tools</Text>
        <View style={styles.actionsRow}>
          <ActionButton
            isDark={isDark}
            label={seedDemoMutation.isPending ? 'Refreshing...' : 'Seed demo'}
            onPress={() => seedDemoMutation.mutate()}
            compact
            disabled={seedDemoMutation.isPending}
          />
          <ActionButton
            isDark={isDark}
            variant="secondary"
            label={bulkSeedMutation.isPending ? 'Seeding...' : 'Seed 100'}
            onPress={() => bulkSeedMutation.mutate(100)}
            compact
            disabled={bulkSeedMutation.isPending}
          />
        </View>
        <View style={styles.actionsRow}>
          <ActionButton
            isDark={isDark}
            variant="ghost"
            label="Seed 500"
            onPress={() => bulkSeedMutation.mutate(500)}
            compact
            disabled={bulkSeedMutation.isPending}
          />
          <ActionButton
            isDark={isDark}
            variant="ghost"
            label="Seed 1000"
            onPress={() => bulkSeedMutation.mutate(1000)}
            compact
            disabled={bulkSeedMutation.isPending}
          />
        </View>
        {seedSummary ? (
          <View style={styles.seedWrap}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>{seedSummary.title}</Text>
            {seedSummary.lines.map((line) => (
              <Text key={line} style={[styles.meta, { color: palette.muted }]}>
                {line}
              </Text>
            ))}
          </View>
        ) : (
          <Text style={[styles.meta, { color: palette.muted }]}>
            Use Seed 100 to create a realistic balanced test pool with complete profiles.
          </Text>
        )}
      </Card>

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>User directory</Text>
        {(usersQuery.data || []).length === 0 ? (
          <Text style={[styles.meta, { color: palette.muted }]}>
            No members found for the selected filters.
          </Text>
        ) : (
          (usersQuery.data || []).map((user) => (
            <View key={user._id} style={[styles.userRow, { borderColor: palette.line }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.userName, { color: palette.text }]}>
                  {user.profile?.displayName || user.email || user._id}
                </Text>
                <Text style={[styles.meta, { color: palette.muted }]}>
                  {user.email || 'No email'} {user.phone ? `| ${user.phone}` : ''}
                </Text>
                <Text style={[styles.meta, { color: palette.muted }]}>
                  {[
                    user.profile?.city,
                    user.profile?.district,
                    user.profile?.state,
                    user.profile?.country,
                  ]
                    .filter(Boolean)
                    .join(', ') || 'Location missing'}
                </Text>
                <Text style={[styles.meta, { color: palette.muted }]}>
                  Trust {user.profile?.trustScore ?? 0} | Plan {user.subscription?.planId || 'none'}
                </Text>
              </View>
              <View style={styles.badgeColumn}>
                <Badge isDark={isDark} tone={user.verified ? 'good' : 'warn'}>
                  {user.verified ? 'Verified' : 'Review'}
                </Badge>
                <Badge isDark={isDark} tone={user.active ? 'good' : 'warn'}>
                  {user.active ? 'Active' : 'Paused'}
                </Badge>
              </View>
            </View>
          ))
        )}
      </Card>

      <Card isDark={isDark}>
        <Text style={[styles.title, { color: palette.text }]}>Moderation queue</Text>
        {(reportsQuery.data || []).length === 0 ? (
          <Text style={[styles.meta, { color: palette.muted }]}>No reports in queue.</Text>
        ) : (
          (reportsQuery.data || []).map((report) => (
            <View key={report._id} style={[styles.userRow, { borderColor: palette.line }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.userName, { color: palette.text }]}>
                  {report.reasonCategory.replace(/_/g, ' ')}
                </Text>
                <Text style={[styles.meta, { color: palette.muted }]}>
                  From {report.reporter?.email || 'unknown'} to {report.target?.email || 'unknown'}
                </Text>
                <Text style={[styles.meta, { color: palette.muted }]}>
                  Source {report.source} {report.detail ? `| ${report.detail}` : ''}
                </Text>
              </View>
              <View style={styles.badgeColumn}>
                <Badge
                  isDark={isDark}
                  tone={report.status === 'resolved' ? 'good' : 'warn'}
                >
                  {report.status}
                </Badge>
                <ActionButton
                  isDark={isDark}
                  variant="ghost"
                  label="Reviewing"
                  compact
                  onPress={() =>
                    reviewReportMutation.mutate({
                      reportId: report._id,
                      status: 'reviewing',
                    })
                  }
                />
                <ActionButton
                  isDark={isDark}
                  variant="secondary"
                  label="Resolve"
                  compact
                  onPress={() =>
                    reviewReportMutation.mutate({
                      reportId: report._id,
                      status: 'resolved',
                      resolutionAction: 'warn',
                    })
                  }
                />
                <ActionButton
                  isDark={isDark}
                  variant="danger"
                  label="Dismiss"
                  compact
                  onPress={() =>
                    reviewReportMutation.mutate({
                      reportId: report._id,
                      status: 'dismissed',
                    })
                  }
                />
              </View>
            </View>
          ))
        )}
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
    </AppShell>
  );
}

function Kpi({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <View style={styles.kpiCell}>
      <Text style={[styles.kpiValue, { color }]}>{value}</Text>
      <Text style={[styles.kpiLabel, { color }]}>{label}</Text>
    </View>
  );
}

function GeoSection({
  title,
  items,
  isDark,
}: {
  title: string;
  items: { label: string; count: number }[];
  isDark: boolean;
}) {
  const palette = getPalette(isDark);
  return (
    <View style={styles.geoSection}>
      <Text style={[styles.sectionTitle, { color: palette.text }]}>{title}</Text>
      {items.length === 0 ? (
        <Text style={[styles.meta, { color: palette.muted }]}>No data yet.</Text>
      ) : (
        <View style={styles.geoWrap}>
          {items.map((item) => (
            <Badge key={`${title}-${item.label}`} isDark={isDark}>
              {item.label} ({item.count})
            </Badge>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  sectionTitle: { fontSize: 14, fontWeight: '800' },
  meta: { fontSize: 13, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
  },
  row: { flexDirection: 'row', gap: 8 },
  actionsRow: { flexDirection: 'row', gap: 8 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCell: {
    minWidth: '30%',
    borderWidth: 1,
    borderColor: '#315244',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(16, 28, 20, 0.06)',
  },
  kpiValue: { fontSize: 22, fontWeight: '900' },
  kpiLabel: { fontSize: 12, fontWeight: '700' },
  geoSection: { gap: 8 },
  geoWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  seedWrap: { gap: 4 },
  userRow: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  userName: { fontSize: 15, fontWeight: '800' },
  badgeColumn: { gap: 6, alignItems: 'flex-end' },
});
