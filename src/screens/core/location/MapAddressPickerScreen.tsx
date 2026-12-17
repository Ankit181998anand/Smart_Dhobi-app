import React, { useEffect, useRef, useState, useCallback } from 'react';
import '../../../config/maps';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  Keyboard,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SvgXml } from 'react-native-svg';
import COLORS, {
  FONT_FAMILY_EXTRABOLD,
  FONT_FAMILY_MEDIUM,
  FONT_FAMILY_SEMIBOLD,
} from '../../../utils/constant';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import {
  getDetailedAddressFromCoordinates,
  requestAndFetchLocation,
  openSettings,
} from '../../../utils/locationHelper';
import {
  createPlacesSessionToken,
  searchPlacesAutocomplete,
  getPlaceDetails,
  PlaceSuggestion,
} from '../../../services/placesService';
import { RootStackParamList } from '../../../navigations/types';
import { useUIStore } from '../../../store/useUIStore';

type MapAddressPickerRouteProp = RouteProp<RootStackParamList, 'MapAddressPicker'>;

const DEFAULT_COORDS = {
  latitude: 22.7196,
  longitude: 75.8577,
};

const isValidCoordinate = (
  coord?: { latitude: number; longitude: number } | null
): coord is { latitude: number; longitude: number } =>
  !!coord &&
  Number.isFinite(coord.latitude) &&
  Number.isFinite(coord.longitude) &&
  (Math.abs(coord.latitude) > 0.0001 || Math.abs(coord.longitude) > 0.0001);

const MapAddressPickerScreen: React.FC = () => {
  const route = useRoute<MapAddressPickerRouteProp>();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const setMapPickerResult = useUIStore((state) => state.setMapPickerResult);

  const {
    targetKey,
    title = 'Select Location on Map',
    initialCoordinate,
    initialAddress = '',
  } = route.params;

  const hasInitialCoord = isValidCoordinate(initialCoordinate);
  const initialMapCenter = hasInitialCoord ? initialCoordinate : DEFAULT_COORDS;

  const mapRef = useRef<MapView | null>(null);
  const [pinCoord, setPinCoord] = useState<{ latitude: number; longitude: number }>(
    initialMapCenter
  );
  const [addressText, setAddressText] = useState(initialAddress || '');
  const [resolvedCity, setResolvedCity] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const sessionTokenRef = useRef<string>(createPlacesSessionToken());
  const pinCoordRef = useRef(pinCoord);
  const suppressSearchRef = useRef(false);
  const searchReqIdRef = useRef(0);
  const interactionTokenRef = useRef(0);
  const currentRegionRef = useRef({
    latitude: initialMapCenter.latitude,
    longitude: initialMapCenter.longitude,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });

  useEffect(() => {
    pinCoordRef.current = pinCoord;
  }, [pinCoord]);

  const animateMapTo = useCallback((latitude: number, longitude: number, duration = 350) => {
    const nextRegion = {
      latitude,
      longitude,
      latitudeDelta: Math.min(currentRegionRef.current.latitudeDelta || 0.01, 0.015),
      longitudeDelta: Math.min(currentRegionRef.current.longitudeDelta || 0.01, 0.015),
    };
    currentRegionRef.current = nextRegion;
    mapRef.current?.animateToRegion(nextRegion, duration);
  }, []);

  const handleZoom = useCallback((factor: number) => {
    if (!mapRef.current) return;
    const prev = currentRegionRef.current;
    const nextRegion = {
      latitude: prev.latitude,
      longitude: prev.longitude,
      latitudeDelta: Math.min(40, Math.max(0.0008, prev.latitudeDelta * factor)),
      longitudeDelta: Math.min(40, Math.max(0.0008, prev.longitudeDelta * factor)),
    };
    currentRegionRef.current = nextRegion;
    mapRef.current.animateToRegion(nextRegion, 220);
  }, []);

  const resolveCoordinates = useCallback(
    async (latitude: number, longitude: number, expectedToken?: number) => {
      setResolvingAddress(true);
      try {
        const detailed = await getDetailedAddressFromCoordinates(latitude, longitude);
        if (expectedToken !== undefined && expectedToken !== interactionTokenRef.current) {
          return;
        }
        if (detailed.displayName && !detailed.displayName.startsWith('Lat:')) {
          setAddressText(detailed.displayName);
        } else {
          setAddressText((prev) => (prev.trim() ? prev : detailed.displayName));
        }
        if (detailed.city) {
          setResolvedCity(detailed.city);
        }
      } finally {
        setResolvingAddress(false);
      }
    },
    []
  );

  const fetchAndCenterCurrentGps = useCallback(
    async (expectedToken: number) => {
      setLocatingGps(true);
      setGpsNotice(null);
      try {
        const result = await requestAndFetchLocation();
        if (expectedToken !== interactionTokenRef.current) return;

        if (result.coords) {
          const { latitude, longitude } = result.coords;
          setPinCoord({ latitude, longitude });
          pinCoordRef.current = { latitude, longitude };
          animateMapTo(latitude, longitude, 350);
          await resolveCoordinates(latitude, longitude, expectedToken);
        } else if (result.error === 'PERMISSION_BLOCKED') {
          setGpsNotice(
            'Location permission is blocked. Search or move the pin manually, or open Settings.'
          );
        } else if (result.error === 'PERMISSION_DENIED') {
          setGpsNotice('Location permission denied. You can search or drag the map pin manually.');
        } else {
          setGpsNotice('Unable to detect GPS right now. You can search or drag the map pin.');
        }
      } finally {
        setLocatingGps(false);
      }
    },
    [animateMapTo, resolveCoordinates]
  );

  useEffect(() => {
    const currentToken = ++interactionTokenRef.current;
    if (hasInitialCoord) {
      if (!initialAddress?.trim()) {
        resolveCoordinates(initialMapCenter.latitude, initialMapCenter.longitude, currentToken);
      }
    } else {
      fetchAndCenterCurrentGps(currentToken);
    }
    const readyTimer = setTimeout(() => {
      const mapInstance = mapRef.current as any;
      if (mapInstance && !mapInstance.state?.isReady && typeof mapInstance._onMapReady === 'function') {
        mapInstance._onMapReady();
      }
    }, 350);
    return () => clearTimeout(readyTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (suppressSearchRef.current) {
      suppressSearchRef.current = false;
      return;
    }

    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      searchReqIdRef.current += 1;
      setSearching(false);
      setSuggestions([]);
      setSearchError(null);
      return;
    }

    const reqId = ++searchReqIdRef.current;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchPlacesAutocomplete(
          trimmed,
          sessionTokenRef.current,
          pinCoordRef.current
        );
        if (reqId !== searchReqIdRef.current) return;
        setSuggestions(res.suggestions);
        setSearchError(res.error || null);
      } finally {
        if (reqId === searchReqIdRef.current) {
          setSearching(false);
        }
      }
    }, 380);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectSuggestion = async (item: PlaceSuggestion) => {
    const currentToken = ++interactionTokenRef.current;
    searchReqIdRef.current += 1;
    suppressSearchRef.current = true;
    setSearching(false);
    setSuggestions([]);
    setSearchError(null);
    setSearchQuery(item.primaryText);
    Keyboard.dismiss();
    setResolvingAddress(true);
    try {
      const details = await getPlaceDetails(item.placeId, sessionTokenRef.current);
      sessionTokenRef.current = createPlacesSessionToken();
      if (currentToken !== interactionTokenRef.current) return;

      if (details) {
        setPinCoord({ latitude: details.latitude, longitude: details.longitude });
        pinCoordRef.current = { latitude: details.latitude, longitude: details.longitude };
        setAddressText(details.formattedAddress || item.fullText);
        setResolvedCity(details.city || '');
        animateMapTo(details.latitude, details.longitude, 350);
      } else {
        setAddressText(item.fullText);
        setSearchError('Could not fetch coordinates for that place. Please adjust the pin.');
      }
    } finally {
      setResolvingAddress(false);
    }
  };

  const handleUseCurrentGps = async () => {
    const currentToken = ++interactionTokenRef.current;
    searchReqIdRef.current += 1;
    setSuggestions([]);
    Keyboard.dismiss();
    await fetchAndCenterCurrentGps(currentToken);
  };

  const handlePinMoved = async (latitude: number, longitude: number) => {
    const currentToken = ++interactionTokenRef.current;
    searchReqIdRef.current += 1;
    setSuggestions([]);
    Keyboard.dismiss();
    setPinCoord({ latitude, longitude });
    pinCoordRef.current = { latitude, longitude };
    animateMapTo(latitude, longitude, 250);
    await resolveCoordinates(latitude, longitude, currentToken);
  };

  const handleConfirm = () => {
    const trimmed = addressText.trim();
    if (trimmed.length < 5) {
      setSearchError('Please provide at least 5 characters for the address.');
      return;
    }
    Keyboard.dismiss();
    setMapPickerResult({
      targetKey,
      address: trimmed,
      latitude: pinCoord.latitude,
      longitude: pinCoord.longitude,
      city: resolvedCity || undefined,
      timestamp: Date.now(),
    });
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <KeyboardAvoidingView
        style={[
          styles.container,
          { paddingTop: Platform.OS === 'android' ? insets.top : 0 },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={Platform.OS === 'ios'}
      >
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => {
              Keyboard.dismiss();
              navigation.goBack();
            }}
            style={styles.closeBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <SvgXml xml={SVG_ICON.arrow_back(COLORS.BLACK)} width={20} height={20} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          <View style={{ width: 32 }} />
        </View>

        <View style={styles.searchSection}>
          <View style={styles.searchBar}>
            <SvgXml xml={SVG_ICON.Search_Icon(COLORS.GRAY_400)} width={18} height={18} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search area, street, or landmark..."
              placeholderTextColor={COLORS.GRAY_400}
              value={searchQuery}
              onChangeText={(text) => {
                suppressSearchRef.current = false;
                setSearchQuery(text);
              }}
              returnKeyType="search"
            />
            {searching ? (
              <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
            ) : searchQuery.length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  searchReqIdRef.current += 1;
                  suppressSearchRef.current = false;
                  setSearching(false);
                  setSearchQuery('');
                  setSuggestions([]);
                  setSearchError(null);
                }}
              >
                <SvgXml xml={SVG_ICON.Cancel_Icon(COLORS.GRAY_500)} width={16} height={16} />
              </TouchableOpacity>
            ) : null}
          </View>

          {searchError ? (
            <Text style={styles.errorBannerText}>{searchError}</Text>
          ) : null}

          {suggestions.length > 0 && (
            <View style={styles.suggestionsBox}>
              <FlatList
                data={suggestions}
                keyExtractor={(item) => item.placeId}
                keyboardShouldPersistTaps="handled"
                style={{ maxHeight: 210 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.suggestionRow}
                    onPress={() => handleSelectSuggestion(item)}
                    activeOpacity={0.7}
                  >
                    <SvgXml
                      xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)}
                      width={16}
                      height={16}
                      style={{ marginRight: 10, marginTop: 2 }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.suggestionPrimary} numberOfLines={1}>
                        {item.primaryText}
                      </Text>
                      {item.secondaryText ? (
                        <Text style={styles.suggestionSecondary} numberOfLines={1}>
                          {item.secondaryText}
                        </Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                )}
              />
            </View>
          )}
        </View>

        <View style={styles.mapWrapper}>
          <MapView
            ref={mapRef}
            provider={PROVIDER_GOOGLE}
            style={StyleSheet.absoluteFillObject}
            initialCamera={{
              center: initialMapCenter,
              zoom: 16,
              heading: 0,
              pitch: 0,
            }}
            onMapReady={() => {
              animateMapTo(pinCoordRef.current.latitude, pinCoordRef.current.longitude, 0);
            }}
            onMapLoaded={() => {
              const mapInstance = mapRef.current as any;
              if (mapInstance && !mapInstance.state?.isReady && typeof mapInstance._onMapReady === 'function') {
                mapInstance._onMapReady();
              }
            }}
            onRegionChangeComplete={(region) => {
              if (region && Number.isFinite(region.latitude) && Number.isFinite(region.latitudeDelta)) {
                currentRegionRef.current = region;
              }
            }}
            onPress={(e) => {
              const { latitude, longitude } = e.nativeEvent.coordinate;
              handlePinMoved(latitude, longitude);
            }}
          >
            <Marker
              key="selected-location-marker"
              coordinate={pinCoord}
              draggable
              pinColor="#7C3AED"
              title="Selected Location"
              description="Drag to fine-tune pickup location"
              onDragEnd={(e) => {
                const { latitude, longitude } = e.nativeEvent.coordinate;
                handlePinMoved(latitude, longitude);
              }}
            />
          </MapView>

          <View style={styles.zoomControlsBox}>
            <TouchableOpacity
              style={styles.zoomBtn}
              onPress={() => handleZoom(0.5)}
              activeOpacity={0.8}
            >
              <Text style={styles.zoomBtnText}>+</Text>
            </TouchableOpacity>
            <View style={styles.zoomDivider} />
            <TouchableOpacity
              style={styles.zoomBtn}
              onPress={() => handleZoom(2)}
              activeOpacity={0.8}
            >
              <Text style={styles.zoomBtnText}>−</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.gpsFab}
            onPress={handleUseCurrentGps}
            disabled={locatingGps}
            activeOpacity={0.85}
          >
            {locatingGps ? (
              <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
            ) : (
              <>
                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                <Text style={styles.gpsFabText}>Current GPS</Text>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.pinHintPill}>
            <Text style={styles.pinHintText}>Tap map or drag pin to adjust</Text>
          </View>
        </View>

        <View
          style={[
            styles.bottomSheet,
            { paddingBottom: Math.max(insets.bottom, 16) },
          ]}
        >
          {gpsNotice ? (
            <View style={styles.noticeRow}>
              <Text style={styles.noticeText}>{gpsNotice}</Text>
              {gpsNotice.includes('blocked') && (
                <TouchableOpacity onPress={() => openSettings()}>
                  <Text style={styles.settingsLink}>Open Settings</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null}

          <View style={styles.addressHeaderRow}>
            <Text style={styles.addressLabel}>Selected Address (editable)</Text>
            {resolvingAddress && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                <Text style={styles.resolvingText}>Resolving...</Text>
              </View>
            )}
          </View>

          <TextInput
            style={styles.addressInput}
            placeholder="Enter or refine full street address, house/flat no., landmark..."
            placeholderTextColor={COLORS.GRAY_400}
            value={addressText}
            onChangeText={setAddressText}
            multiline
            maxLength={300}
          />

          <Text style={styles.coordsSubtext}>
            Coordinates: {pinCoord.latitude.toFixed(5)}, {pinCoord.longitude.toFixed(5)}
          </Text>

          <TouchableOpacity
            style={[
              styles.confirmBtn,
              addressText.trim().length < 5 && styles.confirmBtnDisabled,
            ]}
            onPress={handleConfirm}
            disabled={addressText.trim().length < 5}
            activeOpacity={0.85}
          >
            <Text style={styles.confirmBtnText}>Confirm Location</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.WHITE,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.GRAY_200,
    backgroundColor: COLORS.WHITE,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.GRAY_100,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.GRAY_900,
    flex: 1,
    textAlign: 'center',
  },
  searchSection: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.WHITE,
    zIndex: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.GRAY_50,
    borderWidth: 1,
    borderColor: COLORS.GRAY_300,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_900,
    paddingVertical: 0,
  },
  errorBannerText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.AMBER_700,
    marginTop: 6,
  },
  suggestionsBox: {
    marginTop: 6,
    backgroundColor: COLORS.WHITE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.GRAY_200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.GRAY_100,
  },
  suggestionPrimary: {
    fontSize: 13,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_900,
  },
  suggestionSecondary: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_500,
    marginTop: 2,
  },
  mapWrapper: {
    flex: 1,
    minHeight: 220,
    backgroundColor: COLORS.GRAY_100,
    position: 'relative',
  },
  gpsFab: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.WHITE,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 24,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  zoomControlsBox: {
    position: 'absolute',
    right: 14,
    bottom: 66,
    backgroundColor: COLORS.WHITE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.GRAY_200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 5,
    overflow: 'hidden',
  },
  zoomBtn: {
    width: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.WHITE,
  },
  zoomDivider: {
    height: 1,
    backgroundColor: COLORS.GRAY_200,
  },
  zoomBtnText: {
    fontSize: 20,
    lineHeight: 22,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_800,
  },
  gpsFabText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.PURPLE_700,
  },
  pinHintPill: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  pinHintText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.WHITE,
  },
  bottomSheet: {
    paddingHorizontal: 16,
    paddingTop: 14,
    backgroundColor: COLORS.WHITE,
    borderTopWidth: 1,
    borderTopColor: COLORS.GRAY_200,
  },
  noticeRow: {
    backgroundColor: COLORS.AMBER_50,
    borderWidth: 1,
    borderColor: COLORS.AMBER_200,
    borderRadius: 10,
    padding: 8,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  noticeText: {
    flex: 1,
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.AMBER_800,
  },
  settingsLink: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.PURPLE_700,
  },
  addressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  addressLabel: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_700,
  },
  resolvingText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.PURPLE_600,
  },
  addressInput: {
    backgroundColor: COLORS.GRAY_50,
    borderWidth: 1,
    borderColor: COLORS.GRAY_300,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 62,
    maxHeight: 92,
    fontSize: 13.5,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_900,
    textAlignVertical: 'top',
  },
  coordsSubtext: {
    fontSize: 11,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_500,
    marginTop: 6,
    marginBottom: 12,
  },
  confirmBtn: {
    backgroundColor: COLORS.PURPLE_600,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  confirmBtnDisabled: {
    backgroundColor: COLORS.GRAY_300,
  },
  confirmBtnText: {
    fontSize: 15,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.WHITE,
  },
});

export default MapAddressPickerScreen;
