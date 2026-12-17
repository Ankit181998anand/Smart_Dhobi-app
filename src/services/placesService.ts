import { GOOGLE_MAPS_API_KEY } from '../config/maps';
import { extractCityFromAddress, generateUuidV4 } from '../utils/locationHelper';

export interface PlaceSuggestion {
  placeId: string;
  primaryText: string;
  secondaryText: string;
  fullText: string;
}

export interface PlaceDetailsResult {
  placeId: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  city: string;
}

export const createPlacesSessionToken = (): string => generateUuidV4();

/**
 * Google Places API (New) Autocomplete with session token and minimal field mask.
 * Falls back to Google Geocoding forward search if Places (New) is not enabled on the key.
 */
export const searchPlacesAutocomplete = async (
  input: string,
  sessionToken: string,
  biasCoords?: { latitude: number; longitude: number } | null
): Promise<{ suggestions: PlaceSuggestion[]; error?: string }> => {
  const query = input.trim();
  if (query.length < 2) {
    return { suggestions: [] };
  }

  if (!GOOGLE_MAPS_API_KEY) {
    return { suggestions: [], error: 'Google Maps API key is not configured.' };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const body: Record<string, any> = {
      input: query,
      sessionToken,
      includedRegionCodes: ['in'],
    };

    if (
      biasCoords &&
      Number.isFinite(biasCoords.latitude) &&
      Number.isFinite(biasCoords.longitude)
    ) {
      body.locationBias = {
        circle: {
          center: {
            latitude: biasCoords.latitude,
            longitude: biasCoords.longitude,
          },
          radius: 50000.0,
        },
      };
    }

    const response = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask':
          'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      const rawSuggestions: any[] = Array.isArray(data?.suggestions) ? data.suggestions : [];
      const suggestions: PlaceSuggestion[] = rawSuggestions
        .map((item) => item?.placePrediction)
        .filter((p) => p && p.placeId)
        .map((p) => {
          const fullText = p.text?.text || '';
          const primaryText = p.structuredFormat?.mainText?.text || fullText;
          const secondaryText = p.structuredFormat?.secondaryText?.text || '';
          return {
            placeId: String(p.placeId),
            primaryText,
            secondaryText,
            fullText: fullText || [primaryText, secondaryText].filter(Boolean).join(', '),
          };
        });
      return { suggestions };
    }

    // Fallback to Google Geocoding API text search if Places (New) is disabled/blocked
    const geoRes = await fetch(
      `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        query
      )}&region=in&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`
    );
    if (geoRes.ok) {
      const geoData = await geoRes.json();
      if (geoData?.status === 'OK' && Array.isArray(geoData.results)) {
        const suggestions: PlaceSuggestion[] = geoData.results.slice(0, 6).map((r: any) => {
          const formatted = String(r.formatted_address || '');
          const parts = formatted.split(',');
          return {
            placeId: `geo:${r.place_id || formatted}:${r.geometry?.location?.lat}:${r.geometry?.location?.lng}`,
            primaryText: parts[0]?.trim() || formatted,
            secondaryText: parts.slice(1).join(',').trim(),
            fullText: formatted,
          };
        });
        return { suggestions };
      }
      if (geoData?.status === 'OVER_QUERY_LIMIT') {
        return { suggestions: [], error: 'Location search quota exceeded. Enter address manually.' };
      }
    }

    return { suggestions: [], error: 'Address search unavailable. You can still move the pin or enter manually.' };
  } catch (err: any) {
    return {
      suggestions: [],
      error:
        err?.name === 'AbortError'
          ? 'Search timed out. Try again or enter address manually.'
          : 'Unable to search places right now. You can enter the address manually.',
    };
  }
};

export const getPlaceDetails = async (
  placeId: string,
  sessionToken: string
): Promise<PlaceDetailsResult | null> => {
  if (!placeId) return null;

  // Handle geocoding fallback token format `geo:<id>:<lat>:<lng>`
  if (placeId.startsWith('geo:')) {
    const parts = placeId.split(':');
    const lng = Number(parts[parts.length - 1]);
    const lat = Number(parts[parts.length - 2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${encodeURIComponent(
        GOOGLE_MAPS_API_KEY
      )}`;
      try {
        const res = await fetch(url);
        const data = await res.json();
        const first = data?.results?.[0];
        if (first) {
          return {
            placeId,
            formattedAddress: first.formatted_address || '',
            latitude: lat,
            longitude: lng,
            city: extractCityFromAddress(first.address_components, first.formatted_address),
          };
        }
      } catch {}
      return {
        placeId,
        formattedAddress: '',
        latitude: lat,
        longitude: lng,
        city: '',
      };
    }
    return null;
  }

  if (!GOOGLE_MAPS_API_KEY) return null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(
      placeId
    )}?sessionToken=${encodeURIComponent(sessionToken)}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': 'id,formattedAddress,location,addressComponents',
      },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) return null;
    const data = await response.json();
    const latitude = Number(data?.location?.latitude);
    const longitude = Number(data?.location?.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

    const formattedAddress = String(data?.formattedAddress || '');
    const city = extractCityFromAddress(data?.addressComponents, formattedAddress);

    return {
      placeId: data?.id || placeId,
      formattedAddress,
      latitude,
      longitude,
      city,
    };
  } catch {
    return null;
  }
};
