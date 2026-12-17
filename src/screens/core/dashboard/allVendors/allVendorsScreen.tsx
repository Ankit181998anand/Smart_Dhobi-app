import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    StatusBar,
    RefreshControl,
    TextInput,
    Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../../navigations/types';
import COLORS, { FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { providerService } from '../../../../services/providerService';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import Header from '../../../../components/Header';
import GradientButton from '../../../../components/GradientButton';
import { Provider } from '../../../../types';
import { requestAndFetchLocation, getDetailedAddressFromCoordinates, LocationResult } from '../../../../utils/locationHelper';
import { calculatePriceWithCommission } from '../../../../utils/priceHelper';

import NoConnectionView from '../../../../components/NoConnectionView';
import useNetworkStatus from '../../../../hooks/useNetworkStatus';
import styles from './styles';

const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return (R * c).toFixed(1);
};

const AllVendorsScreen = () => {
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const insets = useSafeAreaInsets();

    const [isLoading, setIsLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [hasError, setHasError] = useState(false);
    const [providers, setProviders] = useState<Provider[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');

    const [searchType, setSearchType] = useState<'nearby' | 'city' | 'all'>('all');
    const [maxDistance, setMaxDistance] = useState<number | 'All'>('All');
    const [showDistanceDropdown, setShowDistanceDropdown] = useState(false);
    const [userCoords, setUserCoords] = useState<{ lat: number, lon: number } | null>(null);
    const [userCity, setUserCity] = useState<string>('');
    const [detectedAddress, setDetectedAddress] = useState<string>('');
    const [locLoading, setLocLoading] = useState(false);

    const distanceOptions: (number | 'All')[] = ['All', 1, 2, 5, 10, 25];

    const fetchProviders = useCallback(async (pageToFetch: number = 1, isRefresh: boolean = false) => {
        try {
            if (isRefresh || pageToFetch === 1) {
                setIsLoading(true);
            } else {
                setLoadingMore(true);
            }
            setHasError(false);
            const response = await providerService.getAll({ page: pageToFetch, limit: 10 });
            const list = response.data || response.providers || [];
            const fetchedPage = response.page || pageToFetch;
            const fetchedPages = response.pages || 1;
            const fetchedTotal = response.total || list.length;

            setPage(fetchedPage);
            setTotalPages(fetchedPages);
            setTotalItems(fetchedTotal);

            if (isRefresh || pageToFetch === 1) {
                setProviders(list);
            } else {
                setProviders((prev) => {
                    const existingIds = new Set(prev.map((p) => p._id));
                    const newItems = list.filter((p) => !existingIds.has(p._id));
                    return [...prev, ...newItems];
                });
            }
        } catch (error) {
            console.error("Fetch vendors error:", error);
            setHasError(true);
        } finally {
            setIsLoading(false);
            setLoadingMore(false);
            setRefreshing(false);
        }
    }, []);

    const handleLoadMore = () => {
        if (!isLoading && !loadingMore && page < totalPages) {
            fetchProviders(page + 1);
        }
    };

    const { isOffline } = useNetworkStatus(() => fetchProviders(1, true));

    const handleDetectLocation = useCallback(async () => {
        try {
            setLocLoading(true);
            const result: LocationResult = await requestAndFetchLocation();
            if (result.coords) {
                const { latitude, longitude } = result.coords;
                setUserCoords({ lat: latitude, lon: longitude });
                const detailed = await getDetailedAddressFromCoordinates(latitude, longitude);
                setDetectedAddress(detailed.displayName);
                setUserCity(detailed.city);
                setSearchType('nearby');
                setMaxDistance((prev) => (typeof prev === 'number' ? prev : 5));

                try {
                    const rangeKm = typeof maxDistance === 'number' ? maxDistance : 5;
                    console.log("[ALL VENDORS] Calling getNearby API: lat=", latitude, "long=", longitude, "city=", detailed.city, "range=", rangeKm);
                    const nearbyRes = await providerService.getNearby({
                        lat: latitude,
                        long: longitude,
                        city: detailed.city,
                        range: rangeKm,
                    });
                    const nearbyLocations = nearbyRes?.data?.locations;
                    if (Array.isArray(nearbyLocations) && nearbyLocations.length > 0) {
                        setProviders((prev) => {
                            if (prev.length > 0) return prev;
                            return nearbyLocations.map((loc: any) => ({
                                _id: loc.id || loc._id,
                                name: loc.name,
                                email: '',
                                mobile: '',
                                address: loc.address,
                                location: {
                                    type: 'Point',
                                    coordinates: [loc.longitude, loc.latitude],
                                },
                                rating: loc.rating ?? 0,
                                services: loc.services || [],
                            }));
                        });
                    }
                } catch (nearbyErr) {
                    console.log("[ALL VENDORS] getNearby API error:", nearbyErr);
                }
            }
        } catch (error) {
            console.error("Location error:", error);
        } finally {
            setLocLoading(false);
        }
    }, [maxDistance]);

    const handleClearLocation = () => {
        setUserCoords(null);
        setUserCity('');
        setDetectedAddress('');
        setMaxDistance('All');
        setSearchType('all');
    };

    const handleSelectDistance = (opt: number | 'All') => {
        setMaxDistance(opt);
        setShowDistanceDropdown(false);
        if (opt !== 'All' && !userCoords) {
            handleDetectLocation();
        }
    };

    useEffect(() => {
        fetchProviders(1);
    }, [fetchProviders]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchProviders(1, true);
    };

    const { filteredProviders } = useMemo(() => {
        let result = [...providers];

        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase().trim();
            result = result.filter(p => {
                const nameMatch = p.name?.toLowerCase().includes(query);
                const ownerMatch = p.owner?.toLowerCase().includes(query);
                const addressMatch = (p.serviceAreas || p.address || '').toLowerCase().includes(query);
                const serviceMatch = p.services?.some(s => s.name?.toLowerCase().includes(query));
                return nameMatch || ownerMatch || addressMatch || serviceMatch;
            });
        }

        if (searchType === 'all' || maxDistance === 'All' || !userCoords) {
            if (userCoords) {
                result.sort((a, b) => {
                    const coordsA = a.location?.coordinates;
                    const coordsB = b.location?.coordinates;
                    const hasA = Array.isArray(coordsA) && coordsA.length === 2;
                    const hasB = Array.isArray(coordsB) && coordsB.length === 2;
                    if (!hasA && !hasB) return 0;
                    if (!hasA) return 1;
                    if (!hasB) return -1;
                    const distA = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coordsA![1], coordsA![0]));
                    const distB = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coordsB![1], coordsB![0]));
                    return distA - distB;
                });
            }
            return { filteredProviders: result, activeSearchMetaMode: 'none' as const };
        }

        const cityLower = userCity ? userCity.toLowerCase().trim() : '';

        if (searchType === 'city') {
            if (cityLower) {
                result = result.filter(p => {
                    const dhobiAddress = (p.address || '').toLowerCase();
                    const dhobiServiceArea = (p.serviceAreas || '').toLowerCase();
                    return dhobiAddress.includes(cityLower) || dhobiServiceArea.includes(cityLower);
                });
            }
            if (userCoords) {
                result.sort((a, b) => {
                    const coordsA = a.location?.coordinates;
                    const coordsB = b.location?.coordinates;
                    const hasA = Array.isArray(coordsA) && coordsA.length === 2;
                    const hasB = Array.isArray(coordsB) && coordsB.length === 2;
                    if (!hasA && !hasB) return 0;
                    if (!hasA) return 1;
                    if (!hasB) return -1;
                    const distA = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coordsA![1], coordsA![0]));
                    const distB = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coordsB![1], coordsB![0]));
                    return distA - distB;
                });
            }
            return { filteredProviders: result, activeSearchMetaMode: 'city' as const };
        }

        if (userCoords && typeof maxDistance === 'number') {
            const nearbyList = result.filter(p => {
                const coords = p.location?.coordinates;
                const hasCoords = Array.isArray(coords) && coords.length === 2;
                if (!hasCoords) return false;
                const distance = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coords[1], coords[0]));
                return distance <= maxDistance;
            });

            if (nearbyList.length > 0) {
                nearbyList.sort((a, b) => {
                    const distA = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, a.location!.coordinates[1], a.location!.coordinates[0]));
                    const distB = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, b.location!.coordinates[1], b.location!.coordinates[0]));
                    return distA - distB;
                });
                return { filteredProviders: nearbyList, activeSearchMetaMode: 'nearby' as const };
            }

            if (cityLower) {
                const cityList = result.filter(p => {
                    const dhobiAddress = (p.address || '').toLowerCase();
                    const dhobiServiceArea = (p.serviceAreas || '').toLowerCase();
                    return dhobiAddress.includes(cityLower) || dhobiServiceArea.includes(cityLower);
                });

                if (cityList.length > 0) {
                    cityList.sort((a, b) => {
                        const coordsA = a.location?.coordinates;
                        const coordsB = b.location?.coordinates;
                        const hasA = Array.isArray(coordsA) && coordsA.length === 2;
                        const hasB = Array.isArray(coordsB) && coordsB.length === 2;
                        if (!hasA && !hasB) return 0;
                        if (!hasA) return 1;
                        if (!hasB) return -1;
                        const distA = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coordsA![1], coordsA![0]));
                        const distB = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coordsB![1], coordsB![0]));
                        return distA - distB;
                    });
                    return { filteredProviders: cityList, activeSearchMetaMode: 'city-fallback' as const };
                }
            }

            return { filteredProviders: [], activeSearchMetaMode: 'nearby' as const };
        }

        return { filteredProviders: result, activeSearchMetaMode: 'none' as const };
    }, [providers, searchQuery, userCoords, userCity, searchType, maxDistance]);

    const filteredAndSortedProviders = filteredProviders;

    const renderProviderCard = ({ item: p }: { item: Provider }) => {
        const hasCoords = p.location?.coordinates && Array.isArray(p.location.coordinates) && p.location.coordinates.length === 2;
        const distance = (userCoords && hasCoords)
            ? calculateDistance(userCoords.lat, userCoords.lon, p.location!.coordinates[1], p.location!.coordinates[0])
            : null;

        return (
            <TouchableOpacity
                key={p._id}
                style={styles.card}
                activeOpacity={0.9}
                onPress={() => navigation.navigate('ProviderDetail', { providerId: p._id })}
            >
                <View style={styles.cardHeader}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.providerName}>{p.name}</Text>
                        <Text style={styles.ownerName}>Owner: {p.owner || p.name}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                        <View style={styles.activeBadge}>
                            <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_800)} width={12} height={12} />
                            <Text style={styles.activeText}>Active</Text>
                        </View>
                        {distance !== null && (
                            <View style={styles.distanceBadgePill}>
                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                                <Text style={styles.distanceBadgePillText}>{distance} km away</Text>
                            </View>
                        )}
                    </View>
                </View>

                <View style={styles.infoRow}>
                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.GRAY_500)} width={14} height={14} />
                    <Text style={styles.infoText} numberOfLines={2}>{p.serviceAreas || p.address}</Text>
                </View>

                <View style={styles.infoRow}>
                    <SvgXml xml={SVG_ICON.Call_Icon(COLORS.GRAY_500)} width={14} height={14} />
                    <Text style={styles.infoText}>{p.mobile}</Text>
                </View>

                <View style={styles.statsRow}>
                    <View style={styles.ratingBadge}>
                        <SvgXml xml={SVG_ICON.Star_Icon(COLORS.AMBER_500)} width={14} height={14} />
                        <Text style={styles.ratingText}>{p.rating || '4.5'}</Text>
                    </View>
                    <Text style={styles.ordersText}>{p.ordersCompleted || '0'} orders completed</Text>
                </View>

                {p.services && p.services.length > 0 && (
                    <View style={styles.servicesContainer}>
                        <Text style={styles.servicesTitle}>Services & Rates:</Text>
                        <View style={styles.serviceTags}>
                            {p.services.slice(0, 4).map((s, idx) => {
                                const finalPrice = calculatePriceWithCommission(s.price, p.commissionRate);
                                return (
                                    <View key={idx} style={styles.serviceTag}>
                                        <Text style={styles.serviceTagText}>{s.name} - ₹{finalPrice}</Text>
                                    </View>
                                );
                            })}
                            {p.services.length > 4 && (
                                <Text style={styles.moreServicesText}>+{p.services.length - 4} more</Text>
                            )}
                        </View>
                    </View>
                )}

                <GradientButton
                    title="Book Service"
                    onPress={() => navigation.navigate('ProviderDetail', { providerId: p._id })}
                    containerStyle={{ marginTop: 15 }}
                    gradientColors={[COLORS.PRIMARY, COLORS.VIOLET_600]}
                />
            </TouchableOpacity>
        );
    };

    const renderListHeader = () => (
        <View style={styles.resultsHeader}>
            <Text style={styles.resultsCountText}>
                Showing {filteredAndSortedProviders.length} {totalItems ? `of ${totalItems} ` : ''}Partners {userCoords && typeof maxDistance === 'number' ? `(Within ${maxDistance}km)` : ''}
            </Text>
            {userCoords ? (
                <TouchableOpacity onPress={handleClearLocation}>
                    <Text style={styles.showAllBadge}>Show All ({totalItems || providers.length})</Text>
                </TouchableOpacity>
            ) : null}
        </View>
    );

    const renderListFooter = () => {
        if (loadingMore) {
            return (
                <View style={{ paddingVertical: 20, alignItems: 'center', justifyContent: 'center' }}>
                    <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                    <Text style={{ marginTop: 8, fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500 }}>
                        Loading more partners...
                    </Text>
                </View>
            );
        }
        return null;
    };

    const renderListEmpty = () => {
        if (isLoading) return null;

        if (isOffline) {
            return <NoConnectionView onRetry={() => fetchProviders(1, true)} style={{ paddingVertical: 40 }} />;
        }

        if (hasError) {
            return (
                <NoConnectionView
                    title="Failed to load partners"
                    subtitle="Something went wrong while fetching partners. Please try again."
                    onRetry={() => fetchProviders(1, true)}
                    style={{ paddingVertical: 40 }}
                />
            );
        }

        return (
            <View style={styles.emptyContainer}>
                <SvgXml xml={SVG_ICON.Search_Icon(COLORS.GRAY_400)} width={48} height={48} />
                <Text style={styles.emptyTitle}>No Vendors Found</Text>
                <Text style={styles.emptySubtitle}>
                    {userCoords && typeof maxDistance === 'number'
                        ? `No laundry partners found within ${maxDistance}km radius. Try increasing search radius or selecting 'All' in radius dropdown.`
                        : 'Try searching with a different name or keyword.'
                    }
                </Text>
                {userCoords ? (
                    <TouchableOpacity style={{ marginTop: 15 }} onPress={handleClearLocation}>
                        <Text style={{ color: COLORS.PURPLE_600, fontFamily: FONT_FAMILY_SEMIBOLD }}>Show All Vendors</Text>
                    </TouchableOpacity>
                ) : null}
            </View>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 50 : 20) }]}>
            <StatusBar barStyle="dark-content" backgroundColor={COLORS.WHITE} />
            <Header
                title="All Laundry Partners"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            <View style={styles.topSection}>
                <View style={styles.searchContainer}>
                    <SvgXml xml={SVG_ICON.Search_Icon(COLORS.GRAY_500)} width={18} height={18} style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search by dhobi name, area or service..."
                        placeholderTextColor={COLORS.GRAY_400}
                        value={searchQuery}
                        onChangeText={(text) => setSearchQuery(text.replace(/^\s+/, ''))}
                        maxLength={60}
                        clearButtonMode="while-editing"
                    />
                </View>

                <View style={styles.filterControlsRow}>
                    <TouchableOpacity style={styles.locationBtn} onPress={handleDetectLocation} disabled={locLoading}>
                        {locLoading ? (
                            <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                        ) : (
                            <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                        )}
                        <Text style={styles.locationBtnText}>
                            {userCoords ? "Update Location" : "Detect Location"}
                        </Text>
                    </TouchableOpacity>

                    <View style={styles.dropdownWrapper}>
                        <TouchableOpacity
                            style={styles.picker}
                            onPress={() => setShowDistanceDropdown(!showDistanceDropdown)}
                        >
                            <Text style={styles.pickerText}>
                                {maxDistance === 'All' ? 'All Radius' : `${maxDistance} km radius`}
                            </Text>
                            <SvgXml
                                xml={SVG_ICON.arrow_Right(COLORS.GRAY_500)}
                                width={12}
                                height={12}
                                style={{ transform: [{ rotate: showDistanceDropdown ? '270deg' : '90deg' }], marginLeft: 4 }}
                            />
                        </TouchableOpacity>

                        {showDistanceDropdown && (
                            <View style={styles.dropdownMenu}>
                                {distanceOptions.map((opt) => (
                                    <TouchableOpacity
                                        key={opt}
                                        style={styles.dropdownItem}
                                        onPress={() => handleSelectDistance(opt)}
                                    >
                                        <Text style={[styles.dropdownItemText, maxDistance === opt && { color: COLORS.PURPLE_600, fontFamily: FONT_FAMILY_SEMIBOLD }]}>
                                            {opt === 'All' ? 'All' : `${opt} km`}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </View>

                    {userCoords && (
                        <TouchableOpacity onPress={handleClearLocation} style={styles.removeFilterBtn}>
                            <Text style={styles.removeFilterText}>Remove Filter</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {detectedAddress ? (
                    <Text style={styles.locationAddressText}>
                        {detectedAddress}
                    </Text>
                ) : null}
            </View>

            {isLoading && !refreshing ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
                    <Text style={styles.loadingText}>Loading Laundry Partners...</Text>
                </View>
            ) : (
                <FlatList
                    data={filteredAndSortedProviders}
                    keyExtractor={(item) => item._id}
                    renderItem={renderProviderCard}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.5}
                    ListHeaderComponent={renderListHeader}
                    ListFooterComponent={renderListFooter}
                    ListEmptyComponent={renderListEmpty}
                />
            )}
        </SafeAreaView>
    );
};

export default AllVendorsScreen;
