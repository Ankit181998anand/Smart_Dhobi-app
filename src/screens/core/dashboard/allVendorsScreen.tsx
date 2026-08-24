import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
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
import { RootStackParamList } from '../../../navigations/types';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { providerService } from '../../../services/providerService';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import Header from '../../../components/Header';
import GradientButton from '../../../components/GradientButton';
import { Provider } from '../../../types';
import { requestAndFetchLocation, getDetailedAddressFromCoordinates, LocationResult } from '../../../utils/locationHelper';
import { calculatePriceWithCommission } from '../../../utils/priceHelper';

import NoConnectionView from '../../../components/NoConnectionView';
import useNetworkStatus from '../../../hooks/useNetworkStatus';

const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // km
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
    const [refreshing, setRefreshing] = useState(false);
    const [hasError, setHasError] = useState(false);
    const [providers, setProviders] = useState<Provider[]>([]);
    const [searchQuery, setSearchQuery] = useState('');

    // Location & Radius Filter States
    const [searchType, setSearchType] = useState<'nearby' | 'city' | 'all'>('nearby');
    const [maxDistance, setMaxDistance] = useState<number | 'All'>(5);
    const [showDistanceDropdown, setShowDistanceDropdown] = useState(false);
    const [userCoords, setUserCoords] = useState<{ lat: number, lon: number } | null>(null);
    const [userCity, setUserCity] = useState<string>('');
    const [detectedAddress, setDetectedAddress] = useState<string>('');
    const [locLoading, setLocLoading] = useState(false);

    const distanceOptions: (number | 'All')[] = ['All', 1, 2, 5, 10, 25];

    const fetchAllProviders = useCallback(async () => {
        try {
            setIsLoading(true);
            setHasError(false);
            const response = await providerService.getAll({ limit: 100 });
            const list = response.data || response.providers || [];
            setProviders(list);
        } catch (error) {
            console.error("Fetch all vendors error:", error);
            setHasError(true);
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    }, []);

    const { isOffline } = useNetworkStatus(fetchAllProviders);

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
                if (maxDistance === 'All') {
                    setMaxDistance(5);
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

    const initialLocFetchedRef = useRef(false);

    useEffect(() => {
        fetchAllProviders();
        if (!initialLocFetchedRef.current) {
            initialLocFetchedRef.current = true;
            handleDetectLocation();
        }
    }, [fetchAllProviders, handleDetectLocation]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchAllProviders();
    };

    const { filteredProviders } = useMemo(() => {
        let result = [...providers];

        // 1. Filter by search query if typed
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

        // 2. Search Type = 'all' or maxDistance = 'All'
        if (searchType === 'all' || maxDistance === 'All') {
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

        // 3. Search Type = 'city' (Whole City search)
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

        // 4. Search Type = 'nearby' (Nearby radius distance search)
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

            // City Fallback if no dhobis found nearby within selected radius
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

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 50 : 20) }]}>
            <StatusBar barStyle="dark-content" backgroundColor={COLORS.WHITE} />
            <Header
                title="All Laundry Partners"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            {/* Search & Location Controls */}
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

                {/* Filter Controls Row */}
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

                    {/* Radius Distance Dropdown */}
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
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                >
                    <View style={styles.resultsHeader}>
                        <Text style={styles.resultsCountText}>
                            Showing {filteredAndSortedProviders.length} Partners {userCoords && typeof maxDistance === 'number' ? `(Within ${maxDistance}km)` : ''}
                        </Text>
                        {userCoords ? (
                            <TouchableOpacity onPress={handleClearLocation}>
                                <Text style={styles.showAllBadge}>Show All ({providers.length})</Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    {isOffline ? (
                        <NoConnectionView onRetry={fetchAllProviders} style={{ paddingVertical: 40 }} />
                    ) : hasError && !filteredAndSortedProviders.length ? (
                        <NoConnectionView
                            title="Failed to load partners"
                            subtitle="Something went wrong while fetching partners. Please try again."
                            onRetry={fetchAllProviders}
                            style={{ paddingVertical: 40 }}
                        />
                    ) : filteredAndSortedProviders.length > 0 ? (
                        filteredAndSortedProviders.map((p) => {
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
                                                <SvgXml xml={SVG_ICON.Check_Circle('#166534')} width={12} height={12} />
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
                                            <SvgXml xml={SVG_ICON.Star_Icon('#F59E0B')} width={14} height={14} />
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
                                        gradientColors={['#8B5CF6', '#EC4899']}
                                    />
                                </TouchableOpacity>
                            );
                        })
                    ) : (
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
                    )}
                </ScrollView>
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.GRAY_50,
    },
    topSection: {
        backgroundColor: COLORS.WHITE,
        paddingHorizontal: 15,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.GRAY_100,
        zIndex: 2000,
        elevation: 15,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.GRAY_50,
        borderRadius: 12,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: COLORS.GRAY_200,
        height: 44,
    },
    searchIcon: {
        marginRight: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.BLACK,
        paddingVertical: 0,
    },
    filterControlsRow: {
        marginTop: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
        zIndex: 2500,
    },
    locationBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FAF5FF',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#E9D5FF',
    },
    locationBtnText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_700,
        marginLeft: 4,
    },
    dropdownWrapper: {
        position: 'relative',
        zIndex: 3000,
    },
    picker: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    pickerText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#334155',
    },
    dropdownMenu: {
        position: 'absolute',
        top: 38,
        right: 0,
        backgroundColor: COLORS.WHITE,
        borderRadius: 14,
        paddingVertical: 4,
        width: 110,
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
        elevation: 25,
        zIndex: 9999,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    dropdownItem: {
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    dropdownItemText: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_700,
    },
    removeFilterBtn: {
        backgroundColor: '#FEF2F2',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#FCA5A5',
    },
    removeFilterText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#DC2626',
    },
    locationAddressText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        marginTop: 6,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
    },
    scrollContent: {
        padding: 15,
        paddingBottom: 40,
    },
    resultsHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    resultsCountText: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    showAllBadge: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
        backgroundColor: COLORS.PURPLE_50,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    card: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 18,
        padding: 16,
        marginBottom: 15,
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 3,
        borderWidth: 1,
        borderColor: COLORS.GRAY_100,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 6,
    },
    providerName: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    ownerName: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        marginTop: 1,
    },
    activeBadge: {
        backgroundColor: '#F0FDF4',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#BBF7D0',
    },
    activeText: {
        fontSize: 11,
        color: '#166534',
        fontFamily: FONT_FAMILY_SEMIBOLD,
        marginLeft: 4,
    },
    distanceBadgePill: {
        backgroundColor: '#F3E8FF',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 6,
    },
    distanceBadgePillText: {
        fontSize: 11,
        color: COLORS.PURPLE_700,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        marginLeft: 3,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 6,
    },
    infoText: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_600,
        marginLeft: 6,
        flex: 1,
    },
    statsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
    },
    ratingBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FEF3C7',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        marginRight: 8,
    },
    ratingText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#B45309',
        marginLeft: 4,
    },
    ordersText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
    },
    servicesContainer: {
        marginTop: 12,
        borderTopWidth: 1,
        borderTopColor: COLORS.GRAY_100,
        paddingTop: 10,
    },
    servicesTitle: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_700,
        marginBottom: 6,
    },
    serviceTags: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
    },
    serviceTag: {
        backgroundColor: COLORS.GRAY_50,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        marginRight: 6,
        marginBottom: 6,
        borderWidth: 1,
        borderColor: COLORS.GRAY_200,
    },
    serviceTagText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_700,
    },
    moreServicesText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
        marginLeft: 4,
        marginBottom: 6,
    },
    emptyContainer: {
        padding: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyTitle: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        marginTop: 15,
    },
    emptySubtitle: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        textAlign: 'center',
        marginTop: 6,
    },
});

export default AllVendorsScreen;
