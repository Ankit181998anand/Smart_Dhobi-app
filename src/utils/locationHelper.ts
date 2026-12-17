import { Platform, PermissionsAndroid } from 'react-native';
import { PERMISSIONS, request, RESULTS, check, openSettings } from 'react-native-permissions';
import Geolocation from 'react-native-geolocation-service';
import { GOOGLE_MAPS_API_KEY } from '../config/maps';

export const generateUuidV4 = (): string => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16);
        const v = c === 'x' ? r : ((r & 0x3) | 0x8);
        return v.toString(16);
    });
};

export const calculateStraightLineMeters = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number => {
    const R = 6371000;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
};

export const requestLocationPermission = async (): Promise<boolean | 'BLOCKED'> => {
    try {
        if (Platform.OS === 'android') {
            const status = await PermissionsAndroid.check(
                PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
            );
            if (status) return true;

            const granted = await PermissionsAndroid.request(
                PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                {
                    title: 'Location Permission',
                    message:
                        'SmartDhobi needs precise location access to detect your address, find nearby partners, and support trip tracking.',
                    buttonPositive: 'Allow',
                    buttonNegative: 'Deny',
                }
            );

            if (granted === PermissionsAndroid.RESULTS.GRANTED) return true;
            if (granted === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return 'BLOCKED';
            return false;
        } else {
            const status = await check(PERMISSIONS.IOS.LOCATION_WHEN_IN_USE);
            if (status === RESULTS.GRANTED || status === RESULTS.LIMITED) return true;
            if (status === RESULTS.DENIED) {
                const newStatus = await request(PERMISSIONS.IOS.LOCATION_WHEN_IN_USE);
                return newStatus === RESULTS.GRANTED || newStatus === RESULTS.LIMITED;
            }
            if (status === RESULTS.BLOCKED) return 'BLOCKED';
            return false;
        }
    } catch (err) {
        console.warn('Permission error:', err);
        return false;
    }
};

export const requestRiderTripPermissions = async (): Promise<boolean | 'BLOCKED'> => {
    const basePerm = await requestLocationPermission();
    if (basePerm !== true) return basePerm;

    try {
        if (Platform.OS === 'android') {
            if (Platform.Version >= 33) {
                await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
                ).catch(() => null);
            }
        } else {
            await Geolocation.requestAuthorization('always').catch(() => null);
        }
    } catch (e) {
        console.warn('Rider extra permission notice:', e);
    }
    return true;
};

export interface LocationResult {
    coords?: {
        latitude: number;
        longitude: number;
        altitude: number | null;
        accuracy: number;
        altitudeAccuracy?: number | null;
        heading?: number | null;
        speed?: number | null;
    };
    error?: 'PERMISSION_BLOCKED' | 'PERMISSION_DENIED' | 'LOCATION_ERROR' | 'UNEXPECTED_ERROR';
    details?: any;
}

export const requestAndFetchLocation = async (): Promise<LocationResult> => {
    try {
        if (Platform.OS === 'ios') {
            await Geolocation.requestAuthorization('whenInUse');
        }

        const permissionStatus = await requestLocationPermission();

        if (permissionStatus === 'BLOCKED') {
            return { error: 'PERMISSION_BLOCKED' };
        }

        if (permissionStatus !== true) {
            return { error: 'PERMISSION_DENIED' };
        }

        return new Promise((resolve) => {
            let settled = false;
            const safetyTimer = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    resolve({ error: 'LOCATION_ERROR', details: { message: 'Location request timed out' } });
                }
            }, 22000);

            try {
                Geolocation.getCurrentPosition(
                    (position) => {
                        if (settled) return;
                        settled = true;
                        clearTimeout(safetyTimer);
                        resolve({ coords: position.coords });
                    },
                    (error) => {
                        if (settled) return;
                        settled = true;
                        clearTimeout(safetyTimer);
                        resolve({ error: 'LOCATION_ERROR', details: error });
                    },
                    {
                        enableHighAccuracy: true,
                        timeout: 20000,
                        maximumAge: 0,
                        forceRequestLocation: true,
                        showLocationDialog: true,
                    }
                );
            } catch (nativeErr) {
                if (!settled) {
                    settled = true;
                    clearTimeout(safetyTimer);
                    resolve({ error: 'UNEXPECTED_ERROR', details: nativeErr });
                }
            }
        });
    } catch (error) {
        console.error('requestAndFetchLocation unexpected error:', error);
        return { error: 'UNEXPECTED_ERROR', details: error };
    }
};

export interface DetailedAddress {
    displayName: string;
    city: string;
    state: string;
    country: string;
    postcode: string;
    rawAddress: any;
}

export const extractCityFromAddress = (addressDetails: any, displayName: string = ''): string => {
    if (Array.isArray(addressDetails)) {
        const findComponent = (types: string[]) =>
            addressDetails.find((c: any) =>
                Array.isArray(c?.types) && types.some((t) => c.types.includes(t))
            );
        const locality = findComponent([
            'locality',
            'administrative_area_level_2',
            'sublocality_level_1',
            'sublocality',
        ]);
        const name = (locality?.long_name || locality?.longText || '').trim();
        if (name) return name;
    }

    if (addressDetails && !Array.isArray(addressDetails)) {
        const candidate = (
            addressDetails.city ||
            addressDetails.town ||
            addressDetails.village ||
            addressDetails.city_district ||
            addressDetails.municipality ||
            addressDetails.suburb ||
            addressDetails.county ||
            addressDetails.state_district ||
            ''
        ).trim();
        if (candidate) return candidate;
    }

    if (displayName) {
        const parts = displayName.split(',').map((p) => p.trim()).filter(Boolean);
        const filtered = parts.filter((p) => !/^\d{5,6}$/.test(p) && p.toLowerCase() !== 'india');
        if (filtered.length >= 2) {
            return filtered[filtered.length - 2];
        } else if (filtered.length === 1) {
            return filtered[0];
        }
    }
    return '';
};

const parseGoogleGeocodingResult = (result: any, latitude: number, longitude: number): DetailedAddress => {
    const components: any[] = Array.isArray(result?.address_components)
        ? result.address_components
        : [];

    const getComponent = (types: string[]) =>
        components.find((c) => Array.isArray(c.types) && types.some((t) => c.types.includes(t)))
            ?.long_name || '';

    const displayName =
        result?.formatted_address ||
        `Lat: ${latitude.toFixed(5)}, Lon: ${longitude.toFixed(5)}`;
    const city = extractCityFromAddress(components, displayName);
    const state = getComponent(['administrative_area_level_1']);
    const country = getComponent(['country']) || 'India';
    const postcode = getComponent(['postal_code']);

    return {
        displayName,
        city,
        state,
        country,
        postcode,
        rawAddress: result || null,
    };
};

export const getDetailedAddressFromCoordinates = async (
    latitude: number,
    longitude: number
): Promise<DetailedAddress> => {
    const fallbackResult: DetailedAddress = {
        displayName:
            Number.isFinite(latitude) && Number.isFinite(longitude)
                ? `Lat: ${latitude.toFixed(5)}, Lon: ${longitude.toFixed(5)}`
                : '',
        city: '',
        state: '',
        country: '',
        postcode: '',
        rawAddress: null,
    };

    try {
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            return fallbackResult;
        }

        // 1. Try Google Geocoding API using configured key
        if (GOOGLE_MAPS_API_KEY) {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 8000);
            try {
                const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
                    `${latitude},${longitude}`
                )}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;

                const response = await fetch(url, {
                    headers: { Accept: 'application/json' },
                    signal: controller.signal,
                });
                clearTimeout(timeoutId);

                if (response.ok) {
                    const data = await response.json();
                    if (data?.status === 'OK' && Array.isArray(data.results) && data.results.length > 0) {
                        return parseGoogleGeocodingResult(data.results[0], latitude, longitude);
                    }
                }
            } catch (googleErr) {
                clearTimeout(timeoutId);
                console.log('[GEOCODING] Google Geocoding fallback notice:', googleErr);
            }
        }

        return fallbackResult;
    } catch (error) {
        console.log('[GEOCODING API NOTICE]: Handled gracefully:', error);
        return fallbackResult;
    }
};

export const getAddressFromCoordinates = async (latitude: number, longitude: number): Promise<string> => {
    const detailed = await getDetailedAddressFromCoordinates(latitude, longitude);
    return detailed.displayName;
};

export const getShortAddress = (fullAddress: string) => {
    if (!fullAddress) return '';
    const parts = fullAddress.split(',').map((p) => p.trim()).filter(Boolean);
    const filtered = parts.filter((p) => !/^\d{5,6}$/.test(p) && p.toLowerCase() !== 'india');
    if (filtered.length === 0) return fullAddress;
    if (filtered.length <= 2) return filtered.join(', ');
    const first = filtered[0];
    const city = filtered[filtered.length - 2] || filtered[filtered.length - 1];
    if (first.toLowerCase() === city.toLowerCase()) return first;
    return `${first}, ${city}`;
};

export { openSettings };
