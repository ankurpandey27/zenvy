import { BadRequestException, Injectable } from '@nestjs/common';
import { City, Country, State } from 'country-state-city';
import { existsSync, readFileSync } from 'fs';
import { getAllStates, getDistricts } from 'india-state-district';
import { createRequire } from 'module';
import { dirname, join } from 'path';

import {
  locationSort,
  normalizeLocationToken,
  sameLocationValue,
} from './location.utils';

export interface CountryOption {
  code: string;
  name: string;
}

export interface StateOption {
  code: string;
  name: string;
  countryCode: string;
}

export interface DistrictOption {
  code: string;
  name: string;
  stateCode: string;
  countryCode: string;
}

export interface CityOption {
  code: string;
  name: string;
  stateCode: string;
  countryCode: string;
}

export interface PincodeLookupResult {
  isValid: boolean;
  pincode: string;
  country: string;
  countryCode: string;
  state: string;
  stateCode: string;
  district: string;
  city: string;
  locationLat?: number;
  locationLng?: number;
}

export interface ResolvedLocation {
  country: string;
  countryCode: string;
  state: string;
  stateCode: string;
  district: string;
  city: string;
  pincode: string;
  supportsDistricts: boolean;
  locationLat?: number;
  locationLng?: number;
}

interface PostalLookupShape {
  postalCode: string;
  state: string;
  district: string;
  place: string;
  latitude: number;
  longitude: number;
}

const localRequire = createRequire(__filename);
const POSTAL_DATA_PATH = join(
  dirname(localRequire.resolve('postalcodes-india')),
  '..',
  'data',
  'IN.txt',
);

const DEFAULT_COUNTRY_CODE = 'IN';
const DEFAULT_COUNTRY = 'India';
const DEFAULT_STATE_CODE = 'KA';
const DEFAULT_STATE = 'Karnataka';
const DEFAULT_CITY = 'Bengaluru';
const PRIORITY_COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'United Arab Emirates',
  'Singapore',
];

@Injectable()
export class LocationService {
  private postalIndex: Map<string, PostalLookupShape> | null = null;

  private readonly countries: CountryOption[] = locationSort(
    Country.getAllCountries().map((country) => ({
      code: country.isoCode,
      name: country.name,
    })),
    PRIORITY_COUNTRIES,
  );

  getCountries(): CountryOption[] {
    return this.countries;
  }

  getStates(countryCode?: string): StateOption[] {
    const normalizedCountryCode = (countryCode || DEFAULT_COUNTRY_CODE)
      .trim()
      .toUpperCase();

    if (normalizedCountryCode === 'IN') {
      return getAllStates().map((state) => ({
        code: state.code,
        name: state.name,
        countryCode: normalizedCountryCode,
      }));
    }

    return State.getStatesOfCountry(normalizedCountryCode)
      .map((state) => ({
        code: state.isoCode,
        name: state.name,
        countryCode: normalizedCountryCode,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  getDistricts(countryCode?: string, stateCode?: string): DistrictOption[] {
    const normalizedCountryCode = (countryCode || DEFAULT_COUNTRY_CODE)
      .trim()
      .toUpperCase();
    const normalizedStateCode = (stateCode || '').trim().toUpperCase();

    if (!normalizedStateCode) {
      throw new BadRequestException('stateCode is required');
    }

    if (normalizedCountryCode !== 'IN') {
      return [];
    }

    return getDistricts(normalizedStateCode).map((district) => ({
      code: this.slugify(district),
      name: district,
      stateCode: normalizedStateCode,
      countryCode: normalizedCountryCode,
    }));
  }

  getCities(input: {
    countryCode?: string;
    stateCode?: string;
    district?: string;
    query?: string;
    limit?: number;
  }): CityOption[] {
    const normalizedCountryCode = (input.countryCode || DEFAULT_COUNTRY_CODE)
      .trim()
      .toUpperCase();
    const normalizedStateCode = (input.stateCode || '').trim().toUpperCase();

    if (!normalizedStateCode) {
      throw new BadRequestException('stateCode is required');
    }

    const normalizedDistrict = normalizeLocationToken(input.district);
    const normalizedQuery = normalizeLocationToken(input.query);
    const limit = Math.min(Math.max(input.limit || 120, 1), 500);

    const deduped = new Map<string, CityOption>();
    City.getCitiesOfState(normalizedCountryCode, normalizedStateCode).forEach(
      (city) => {
        const normalizedCity = normalizeLocationToken(city.name);
        if (!normalizedCity || deduped.has(normalizedCity)) return;
        deduped.set(normalizedCity, {
          code: this.slugify(city.name),
          name: city.name,
          stateCode: normalizedStateCode,
          countryCode: normalizedCountryCode,
        });
      },
    );

    return Array.from(deduped.values())
      .map((city) => {
        const normalizedCity = normalizeLocationToken(city.name);
        let score = 0;

        if (normalizedQuery) {
          if (normalizedCity.startsWith(normalizedQuery)) score += 30;
          else if (normalizedCity.includes(normalizedQuery)) score += 16;
          else return null;
        }

        if (normalizedDistrict) {
          if (sameLocationValue(city.name, input.district)) score += 18;
          else if (
            normalizedDistrict.includes(normalizedCity) ||
            normalizedCity.includes(normalizedDistrict)
          ) {
            score += 11;
          }
        }

        return { city, score };
      })
      .filter(Boolean)
      .sort((a, b) => {
        if ((b as { score: number }).score !== (a as { score: number }).score) {
          return (
            (b as { score: number }).score - (a as { score: number }).score
          );
        }
        return (a as { city: CityOption }).city.name.localeCompare(
          (b as { city: CityOption }).city.name,
        );
      })
      .slice(0, limit)
      .map((entry) => (entry as { city: CityOption }).city);
  }

  lookupPincode(pincode?: string): PincodeLookupResult {
    const normalizedPincode = this.normalizePincode(pincode);
    if (!normalizedPincode) {
      return this.invalidPincodeResult('');
    }

    const result = this.findPincodeRecord(normalizedPincode);
    if (!result) {
      return this.invalidPincodeResult(normalizedPincode);
    }

    const country = this.resolveCountry(DEFAULT_COUNTRY_CODE, DEFAULT_COUNTRY);
    const states = this.getStates(country.code);
    const state = this.resolveState(states, undefined, result.state);
    const districts = this.getDistricts(country.code, state.code);
    const district = this.resolveDistrict(districts, result.district);

    return {
      isValid: true,
      pincode: normalizedPincode,
      country: country.name,
      countryCode: country.code,
      state: state.name,
      stateCode: state.code,
      district: district?.name || result.district || '',
      city: result.place || DEFAULT_CITY,
      locationLat:
        typeof result.latitude === 'number' && result.latitude !== 0
          ? result.latitude
          : undefined,
      locationLng:
        typeof result.longitude === 'number' && result.longitude !== 0
          ? result.longitude
          : undefined,
    };
  }

  resolveLocation(input: {
    countryCode?: string;
    country?: string;
    stateCode?: string;
    state?: string;
    district?: string;
    city?: string;
    pincode?: string;
  }): ResolvedLocation {
    const postal = this.lookupPincode(input.pincode);
    const country = this.resolveCountry(
      input.countryCode || postal.countryCode,
      input.country || postal.country,
    );
    const states = this.getStates(country.code);
    const state = this.resolveState(
      states,
      input.stateCode || postal.stateCode,
      input.state || postal.state,
    );
    const districts =
      country.code === 'IN' ? this.getDistricts(country.code, state.code) : [];
    const district = this.resolveDistrict(
      districts,
      input.district || postal.district,
    );

    return {
      country: country.name,
      countryCode: country.code,
      state: state.name,
      stateCode: state.code,
      district:
        district?.name || input.district?.trim() || postal.district || '',
      city: input.city?.trim() || postal.city || DEFAULT_CITY,
      pincode: postal.pincode || this.normalizePincode(input.pincode),
      supportsDistricts: country.code === 'IN',
      locationLat: postal.locationLat,
      locationLng: postal.locationLng,
    };
  }

  private resolveCountry(
    countryCode?: string,
    countryName?: string,
  ): CountryOption {
    const normalizedCode = countryCode?.trim().toUpperCase();
    if (normalizedCode) {
      const match = this.countries.find((item) => item.code === normalizedCode);
      if (match) return match;
    }

    const normalizedName = normalizeLocationToken(countryName);
    if (normalizedName) {
      const exact = this.countries.find((item) =>
        sameLocationValue(item.name, normalizedName),
      );
      if (exact) return exact;

      const partial = this.countries.find(
        (item) =>
          normalizeLocationToken(item.name).includes(normalizedName) ||
          normalizedName.includes(normalizeLocationToken(item.name)),
      );
      if (partial) return partial;
    }

    return { code: DEFAULT_COUNTRY_CODE, name: DEFAULT_COUNTRY };
  }

  private resolveState(
    states: StateOption[],
    stateCode?: string,
    stateName?: string,
  ): StateOption {
    const normalizedCode = stateCode?.trim().toUpperCase();
    if (normalizedCode) {
      const match = states.find((item) => item.code === normalizedCode);
      if (match) return match;
    }

    const normalizedName = normalizeLocationToken(stateName);
    if (normalizedName) {
      const exact = states.find((item) =>
        sameLocationValue(item.name, normalizedName),
      );
      if (exact) return exact;

      const partial = states.find(
        (item) =>
          normalizeLocationToken(item.name).includes(normalizedName) ||
          normalizedName.includes(normalizeLocationToken(item.name)),
      );
      if (partial) return partial;
    }

    const defaultState = states.find(
      (item) => item.code === DEFAULT_STATE_CODE,
    );
    if (defaultState) return defaultState;
    return (
      states[0] || {
        code: DEFAULT_STATE_CODE,
        name: DEFAULT_STATE,
        countryCode: DEFAULT_COUNTRY_CODE,
      }
    );
  }

  private resolveDistrict(
    districts: DistrictOption[],
    districtName?: string,
  ): DistrictOption | null {
    const normalizedName = normalizeLocationToken(districtName);
    if (!normalizedName) return null;

    const exact = districts.find((item) =>
      sameLocationValue(item.name, normalizedName),
    );
    if (exact) return exact;

    const partial = districts.find(
      (item) =>
        normalizeLocationToken(item.name).includes(normalizedName) ||
        normalizedName.includes(normalizeLocationToken(item.name)),
    );
    return partial || null;
  }

  private normalizePincode(pincode?: string): string {
    return (pincode || '').replace(/\D/g, '').slice(0, 6);
  }

  private findPincodeRecord(pincode?: string): PostalLookupShape | null {
    const normalizedPincode = this.normalizePincode(pincode);
    if (!normalizedPincode) return null;

    if (!this.postalIndex) {
      this.postalIndex = new Map<string, PostalLookupShape>();

      if (existsSync(POSTAL_DATA_PATH)) {
        const lines = readFileSync(POSTAL_DATA_PATH, 'utf8').split(/\r?\n/);
        for (const line of lines) {
          if (!line.trim()) continue;
          const parts = line.split('\t');
          if (parts.length < 11) continue;

          const postalCode = (parts[1] || '').trim();
          if (!postalCode || this.postalIndex.has(postalCode)) continue;

          this.postalIndex.set(postalCode, {
            postalCode,
            place: (parts[2] || '').trim(),
            state: (parts[3] || '').trim(),
            district: (parts[5] || '').trim(),
            latitude: Number(parts[9]) || 0,
            longitude: Number(parts[10]) || 0,
          });
        }
      }
    }

    return this.postalIndex.get(normalizedPincode) || null;
  }

  private invalidPincodeResult(pincode: string): PincodeLookupResult {
    return {
      isValid: false,
      pincode,
      country: DEFAULT_COUNTRY,
      countryCode: DEFAULT_COUNTRY_CODE,
      state: '',
      stateCode: '',
      district: '',
      city: '',
    };
  }

  private slugify(value: string): string {
    return normalizeLocationToken(value).replace(/\s+/g, '-');
  }
}
