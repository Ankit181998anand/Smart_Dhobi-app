import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import '../config/maps';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { SvgXml } from 'react-native-svg';
import COLORS, { FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../utils/constant';
import { SVG_ICON } from '../assets/Svg/svgIcon';
import { TrackingSnapshot } from '../types';

interface OrderLiveMapProps {
  customerCoord: { latitude: number; longitude: number; address?: string };
  dhobiCoord: { latitude: number; longitude: number; address?: string };
  trackingSnapshot?: TrackingSnapshot | null;
  activeLeg?: 'pickup' | 'delivery' | null;
  distanceLabel?: string;
  initialFocus?: 'route' | 'customer' | 'dhobi' | 'rider';
  focusTick?: number;
  onHideMap?: () => void;
  onOpenDirections?: (lat: number, lng: number, label: string) => void;
}

const formatStraightLineDistance = (meters?: number | null): string | null => {
  if (typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0) {
    return null;
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
};

const estimateInitialZoom = (latDelta: number, lngDelta: number): number => {
  const maxDelta = Math.max(latDelta, lngDelta);
  if (maxDelta <= 0.005) return 15;
  if (maxDelta <= 0.02) return 13.5;
  if (maxDelta <= 0.08) return 11.5;
  if (maxDelta <= 0.25) return 10;
  if (maxDelta <= 0.8) return 8.5;
  return 7.5;
};

const OrderLiveMap: React.FC<OrderLiveMapProps> = ({
  customerCoord,
  dhobiCoord,
  trackingSnapshot,
  activeLeg,
  distanceLabel,
  initialFocus = 'route',
  focusTick = 0,
  onHideMap,
  onOpenDirections,
}) => {
  const mapRef = useRef<MapView | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [trackMarkers, setTrackMarkers] = useState(true);
  const [focusedTarget, setFocusedTarget] = useState<'route' | 'customer' | 'dhobi' | 'rider'>(
    initialFocus
  );
  const currentRegionRef = useRef({
    latitude: (customerCoord.latitude + dhobiCoord.latitude) / 2,
    longitude: (customerCoord.longitude + dhobiCoord.longitude) / 2,
    latitudeDelta: Math.max(Math.abs(customerCoord.latitude - dhobiCoord.latitude) * 1.5, 0.02),
    longitudeDelta: Math.max(Math.abs(customerCoord.longitude - dhobiCoord.longitude) * 1.5, 0.02),
  });

  const hasLiveRiderLocation = Boolean(
    trackingSnapshot?.available &&
      trackingSnapshot?.location &&
      Number.isFinite(trackingSnapshot.location.latitude) &&
      Number.isFinite(trackingSnapshot.location.longitude)
  );
  const isStale = Boolean(trackingSnapshot?.stale);
  const showActiveRiderPin = hasLiveRiderLocation && !isStale;
  const riderLat = trackingSnapshot?.location?.latitude;
  const riderLng = trackingSnapshot?.location?.longitude;

  const liveDistanceText = formatStraightLineDistance(trackingSnapshot?.distanceMeters);

  const routeCoordinates = useMemo(() => {
    const coords = [
      { latitude: customerCoord.latitude, longitude: customerCoord.longitude },
      { latitude: dhobiCoord.latitude, longitude: dhobiCoord.longitude },
    ];
    if (showActiveRiderPin && typeof riderLat === 'number' && typeof riderLng === 'number') {
      coords.push({ latitude: riderLat, longitude: riderLng });
    }
    return coords;
  }, [
    customerCoord.latitude,
    customerCoord.longitude,
    dhobiCoord.latitude,
    dhobiCoord.longitude,
    showActiveRiderPin,
    riderLat,
    riderLng,
  ]);

  const initialCamera = useMemo(() => {
    const midLat = (customerCoord.latitude + dhobiCoord.latitude) / 2;
    const midLng = (customerCoord.longitude + dhobiCoord.longitude) / 2;
    const latDelta = Math.abs(customerCoord.latitude - dhobiCoord.latitude);
    const lngDelta = Math.abs(customerCoord.longitude - dhobiCoord.longitude);
    const estimatedZoom = estimateInitialZoom(latDelta, lngDelta);
    return {
      center: { latitude: midLat, longitude: midLng },
      zoom: estimatedZoom,
      heading: 0,
      pitch: 0,
    };
  }, [customerCoord.latitude, customerCoord.longitude, dhobiCoord.latitude, dhobiCoord.longitude]);

  const focusPointOnMap = useCallback(
    (target: 'customer' | 'dhobi' | 'rider', animated = true) => {
      if (!mapRef.current) return;
      let coord = { latitude: customerCoord.latitude, longitude: customerCoord.longitude };
      if (target === 'dhobi') {
        coord = { latitude: dhobiCoord.latitude, longitude: dhobiCoord.longitude };
      } else if (target === 'rider' && typeof riderLat === 'number' && typeof riderLng === 'number') {
        coord = { latitude: riderLat, longitude: riderLng };
      }

      const nextRegion = {
        latitude: coord.latitude,
        longitude: coord.longitude,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      };
      currentRegionRef.current = nextRegion;
      setFocusedTarget(target);
      mapRef.current.animateToRegion(nextRegion, animated ? 320 : 0);
    },
    [
      customerCoord.latitude,
      customerCoord.longitude,
      dhobiCoord.latitude,
      dhobiCoord.longitude,
      riderLat,
      riderLng,
    ]
  );

  const handleZoom = useCallback((factor: number) => {
    if (!mapRef.current) return;
    const prev = currentRegionRef.current;
    const nextLatDelta = Math.min(40, Math.max(0.0008, prev.latitudeDelta * factor));
    const nextLngDelta = Math.min(40, Math.max(0.0008, prev.longitudeDelta * factor));
    const nextRegion = {
      latitude: prev.latitude,
      longitude: prev.longitude,
      latitudeDelta: nextLatDelta,
      longitudeDelta: nextLngDelta,
    };
    currentRegionRef.current = nextRegion;
    mapRef.current.animateToRegion(nextRegion, 220);
  }, []);

  const fitRouteToMap = useCallback(
    (animated: boolean) => {
      if (!mapRef.current || routeCoordinates.length === 0) return;

      const uniquePoints = routeCoordinates.filter(
        (pt, idx, arr) =>
          arr.findIndex(
            (other) =>
              Math.abs(other.latitude - pt.latitude) < 0.0001 &&
              Math.abs(other.longitude - pt.longitude) < 0.0001
          ) === idx
      );

      if (uniquePoints.length <= 1) {
        const singleRegion = {
          latitude: uniquePoints[0].latitude,
          longitude: uniquePoints[0].longitude,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        };
        currentRegionRef.current = singleRegion;
        setFocusedTarget('route');
        mapRef.current.animateToRegion(singleRegion, animated ? 300 : 0);
        return;
      }

      const lats = uniquePoints.map((p) => p.latitude);
      const lngs = uniquePoints.map((p) => p.longitude);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      const minLng = Math.min(...lngs);
      const maxLng = Math.max(...lngs);
      currentRegionRef.current = {
        latitude: (minLat + maxLat) / 2,
        longitude: (minLng + maxLng) / 2,
        latitudeDelta: Math.max((maxLat - minLat) * 1.45, 0.015),
        longitudeDelta: Math.max((maxLng - minLng) * 1.45, 0.015),
      };
      setFocusedTarget('route');

      mapRef.current.fitToCoordinates(uniquePoints, {
        edgePadding: { top: 60, right: 60, bottom: 60, left: 60 },
        animated,
      });
    },
    [routeCoordinates]
  );

  useEffect(() => {
    setFocusedTarget(initialFocus);
  }, [initialFocus]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const mapInstance = mapRef.current as any;
      if (mapInstance && !mapInstance.state?.isReady && typeof mapInstance._onMapReady === 'function') {
        mapInstance._onMapReady();
      } else if (mapReady) {
        if (initialFocus === 'customer' || initialFocus === 'dhobi') {
          focusPointOnMap(initialFocus, true);
        } else {
          fitRouteToMap(true);
        }
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [mapReady, initialFocus, focusTick, fitRouteToMap, focusPointOnMap]);

  useEffect(() => {
    if (!mapReady) return;
    setTrackMarkers(true);
    const t = setTimeout(() => setTrackMarkers(false), 1200);
    return () => clearTimeout(t);
  }, [
    mapReady,
    customerCoord.latitude,
    customerCoord.longitude,
    dhobiCoord.latitude,
    dhobiCoord.longitude,
    showActiveRiderPin,
    riderLat,
    riderLng,
  ]);

  return (
    <View style={{ marginTop: 14 }}>
      {activeLeg && trackingSnapshot && !showActiveRiderPin && (
        <View style={styles.unavailableBanner}>
          <Text style={styles.unavailableBannerText}>
            {isStale
              ? 'Rider GPS location unavailable / outdated (waiting for fresh fix).'
              : 'Live rider tracking unavailable for this leg right now.'}
          </Text>
        </View>
      )}

      {activeLeg && showActiveRiderPin && (
        <View style={styles.liveBanner}>
          <View style={styles.liveDot} />
          <Text style={styles.liveBannerText}>
            {activeLeg === 'pickup' ? 'Pickup' : 'Delivery'} Rider Live
            {liveDistanceText ? ` · ${liveDistanceText} (straight-line)` : ''}
            {' · Road ETA unavailable'}
          </Text>
        </View>
      )}

      <View style={styles.focusRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => focusPointOnMap('customer', true)}
          style={[
            styles.focusPill,
            focusedTarget === 'customer' && styles.focusPillCustomerActive,
          ]}
        >
          <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
          <Text
            style={[
              styles.focusPillText,
              focusedTarget === 'customer' && { color: '#065F46' },
            ]}
          >
            View Customer Location
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => focusPointOnMap('dhobi', true)}
          style={[
            styles.focusPill,
            focusedTarget === 'dhobi' && styles.focusPillDhobiActive,
          ]}
        >
          <View style={[styles.dot, { backgroundColor: '#7C3AED' }]} />
          <Text
            style={[
              styles.focusPillText,
              focusedTarget === 'dhobi' && { color: '#5B21B6' },
            ]}
          >
            View Dhobi Location
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => fitRouteToMap(true)}
          style={[
            styles.focusPill,
            focusedTarget === 'route' && styles.focusPillRouteActive,
          ]}
        >
          <Text
            style={[
              styles.focusPillText,
              focusedTarget === 'route' && { color: COLORS.INDIGO_700 },
            ]}
          >
            Full Route
          </Text>
        </TouchableOpacity>

        {showActiveRiderPin && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => focusPointOnMap('rider', true)}
            style={[
              styles.focusPill,
              focusedTarget === 'rider' && styles.focusPillRiderActive,
            ]}
          >
            <View style={[styles.dot, { backgroundColor: '#2563EB' }]} />
            <Text
              style={[
                styles.focusPillText,
                focusedTarget === 'rider' && { color: '#1E40AF' },
              ]}
            >
              Rider
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.mapBox}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_GOOGLE}
          style={{ flex: 1 }}
          initialCamera={initialCamera}
          onMapReady={() => {
            setMapReady(true);
            setTimeout(() => {
              if (initialFocus === 'customer' || initialFocus === 'dhobi') {
                focusPointOnMap(initialFocus, false);
              } else {
                fitRouteToMap(false);
              }
            }, 120);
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
        >
          <Marker
            key="customer-marker"
            coordinate={{
              latitude: customerCoord.latitude,
              longitude: customerCoord.longitude,
            }}
            title="Customer Location"
            description={customerCoord.address || 'Customer pickup/delivery address'}
            anchor={{ x: 0.5, y: 0.78 }}
            tracksViewChanges={trackMarkers}
            zIndex={10}
          >
            <View collapsable={false} style={styles.markerWrapper}>
              <View style={[styles.markerBadge, { backgroundColor: '#10B981' }]}>
                <Text style={styles.markerBadgeText}>Customer</Text>
              </View>
              <View style={[styles.markerArrow, { borderTopColor: '#10B981' }]} />
              <View style={[styles.pinHalo, { backgroundColor: 'rgba(16, 185, 129, 0.25)' }]}>
                <View style={[styles.pinCore, { backgroundColor: '#10B981' }]} />
              </View>
            </View>
          </Marker>

          <Marker
            key="dhobi-marker"
            coordinate={{
              latitude: dhobiCoord.latitude,
              longitude: dhobiCoord.longitude,
            }}
            title="Dhobi Store"
            description={dhobiCoord.address || 'Laundry Partner'}
            anchor={{ x: 0.5, y: 0.78 }}
            tracksViewChanges={trackMarkers}
            zIndex={10}
          >
            <View collapsable={false} style={styles.markerWrapper}>
              <View style={[styles.markerBadge, { backgroundColor: '#7C3AED' }]}>
                <Text style={styles.markerBadgeText}>Dhobi</Text>
              </View>
              <View style={[styles.markerArrow, { borderTopColor: '#7C3AED' }]} />
              <View style={[styles.pinHalo, { backgroundColor: 'rgba(124, 58, 237, 0.25)' }]}>
                <View style={[styles.pinCore, { backgroundColor: '#7C3AED' }]} />
              </View>
            </View>
          </Marker>

          {showActiveRiderPin && trackingSnapshot?.location && (
            <Marker
              key="rider-marker"
              coordinate={{
                latitude: trackingSnapshot.location.latitude,
                longitude: trackingSnapshot.location.longitude,
              }}
              title="Rider"
              description={`Updated ${trackingSnapshot.recordedAt ? new Date(trackingSnapshot.recordedAt).toLocaleTimeString() : 'recently'}`}
              anchor={{ x: 0.5, y: 0.78 }}
              tracksViewChanges={trackMarkers}
              zIndex={20}
            >
              <View collapsable={false} style={styles.markerWrapper}>
                <View style={[styles.markerBadge, { backgroundColor: '#2563EB' }]}>
                  <Text style={styles.markerBadgeText}>Rider</Text>
                </View>
                <View style={[styles.markerArrow, { borderTopColor: '#2563EB' }]} />
                <View style={[styles.pinHalo, { backgroundColor: 'rgba(37, 99, 235, 0.25)' }]}>
                  <View style={[styles.pinCore, { backgroundColor: '#2563EB' }]} />
                </View>
              </View>
            </Marker>
          )}

          <Polyline
            key="route-polyline"
            coordinates={[
              { latitude: customerCoord.latitude, longitude: customerCoord.longitude },
              { latitude: dhobiCoord.latitude, longitude: dhobiCoord.longitude },
            ]}
            strokeColor="#7C3AED"
            strokeWidth={4}
            geodesic
            zIndex={5}
          />
        </MapView>

        <View style={styles.mapControlsContainer}>
          <TouchableOpacity
            style={styles.mapControlBtn}
            onPress={() => fitRouteToMap(true)}
            activeOpacity={0.8}
          >
            <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={15} height={15} />
          </TouchableOpacity>
          <View style={styles.controlDivider} />
          <TouchableOpacity
            style={styles.mapControlBtn}
            onPress={() => handleZoom(0.5)}
            activeOpacity={0.8}
          >
            <Text style={styles.zoomIconText}>+</Text>
          </TouchableOpacity>
          <View style={styles.controlDivider} />
          <TouchableOpacity
            style={styles.mapControlBtn}
            onPress={() => handleZoom(2)}
            activeOpacity={0.8}
          >
            <Text style={styles.zoomIconText}>−</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItems}>
          <View style={styles.legendChip}>
            <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
            <Text style={styles.legendText}>Customer</Text>
          </View>
          <View style={styles.legendChip}>
            <View style={[styles.dot, { backgroundColor: '#7C3AED' }]} />
            <Text style={styles.legendText}>Dhobi</Text>
          </View>
          {showActiveRiderPin && (
            <View style={styles.legendChip}>
              <View style={[styles.dot, { backgroundColor: '#2563EB' }]} />
              <Text style={styles.legendText}>Rider</Text>
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {onOpenDirections && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() =>
                onOpenDirections(
                  activeLeg === 'pickup' ? customerCoord.latitude : dhobiCoord.latitude,
                  activeLeg === 'pickup' ? customerCoord.longitude : dhobiCoord.longitude,
                  activeLeg === 'pickup' ? 'Customer' : 'Destination'
                )
              }
            >
              <Text style={styles.actionText}>
                Maps{distanceLabel ? ` (${distanceLabel})` : ''}
              </Text>
            </TouchableOpacity>
          )}
          {onHideMap && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={onHideMap}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text style={styles.actionText}>Hide Map</Text>
              <SvgXml xml={SVG_ICON.chevron_up(COLORS.PURPLE_600)} width={12} height={12} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  focusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  focusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: COLORS.GRAY_100,
    borderWidth: 1,
    borderColor: COLORS.GRAY_200,
  },
  focusPillCustomerActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  focusPillDhobiActive: {
    backgroundColor: '#F3E8FF',
    borderColor: '#7C3AED',
  },
  focusPillRouteActive: {
    backgroundColor: COLORS.INDIGO_50,
    borderColor: COLORS.INDIGO_200,
  },
  focusPillRiderActive: {
    backgroundColor: COLORS.BLUE_50,
    borderColor: COLORS.BLUE_500,
  },
  focusPillText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_700,
  },
  mapBox: {
    height: 270,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: COLORS.GRAY_100,
    borderWidth: 1,
    borderColor: COLORS.GRAY_200,
    position: 'relative',
  },
  markerWrapper: {
    alignItems: 'center',
  },
  markerBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.WHITE,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
  },
  markerBadgeText: {
    color: COLORS.WHITE,
    fontSize: 11,
    fontFamily: FONT_FAMILY_SEMIBOLD,
  },
  markerArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginTop: -1,
  },
  pinHalo: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  pinCore: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.WHITE,
  },
  mapControlsContainer: {
    position: 'absolute',
    right: 10,
    bottom: 12,
    backgroundColor: COLORS.WHITE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.GRAY_200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 5,
    overflow: 'hidden',
  },
  mapControlBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.WHITE,
  },
  controlDivider: {
    height: 1,
    backgroundColor: COLORS.GRAY_200,
  },
  zoomIconText: {
    fontSize: 18,
    lineHeight: 20,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_800,
  },
  unavailableBanner: {
    backgroundColor: COLORS.AMBER_50,
    borderColor: COLORS.AMBER_200,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
  },
  unavailableBannerText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.AMBER_800,
  },
  liveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.BLUE_50,
    borderColor: COLORS.BLUE_200,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
    gap: 7,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2563EB',
  },
  liveBannerText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.BLUE_800,
    flex: 1,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
    flexWrap: 'wrap',
    gap: 8,
  },
  legendItems: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  legendChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_600,
  },
  actionText: {
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.PURPLE_600,
  },
});

export default OrderLiveMap;
