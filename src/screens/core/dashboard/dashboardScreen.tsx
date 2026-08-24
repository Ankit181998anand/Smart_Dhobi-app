import React, { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
    SafeAreaView,
    ScrollView,
    StatusBar,
    Text,
    TouchableOpacity,
    View,
    RefreshControl,
    ActivityIndicator,
    BackHandler,
    Platform,
} from "react-native";
import styles from "./style";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import COLORS, { FONT_FAMILY_SEMIBOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_EXTRABOLD } from "../../../utils/constant";
import { useIsFocused, useFocusEffect } from "@react-navigation/native";
import { DashBoardScreenProps } from "../../../navigations/types";
import { SvgXml } from "react-native-svg";
import { SVG_ICON } from "../../../assets/Svg/svgIcon";
import { useSelector } from "react-redux";
import type { RootState } from "../../../redux/store";

import { providerService } from "../../../services/providerService";
import { userService } from "../../../services/userService";
import { settlementService, SettlementData } from "../../../services/settlementService";
import { notificationService } from "../../../services/notificationService";
import GradientButton from "../../../components/GradientButton";
import { Provider, Analytics, Service } from "../../../types";

import NoConnectionView from "../../../components/NoConnectionView";
import useNetworkStatus from "../../../hooks/useNetworkStatus";

import { requestAndFetchLocation, getDetailedAddressFromCoordinates, LocationResult } from "../../../utils/locationHelper";
import { calculatePriceWithCommission } from "../../../utils/priceHelper";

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

const DashBoardScreen: React.FC<DashBoardScreenProps> = ({ route, navigation }) => {
    const { type } = route.params;
    const isFocused = useIsFocused();
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);

    // Hardware back button exits app on Home screen
    useFocusEffect(
        useCallback(() => {
            const onBackPress = () => {
                BackHandler.exitApp();
                return true;
            };

            const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
            return () => subscription.remove();
        }, [])
    );

    const [providers, setProviders] = useState<Provider[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [hasError, setHasError] = useState(false);
    const [analytics, setAnalytics] = useState<Analytics | null>(null);
    const [settlement, setSettlement] = useState<SettlementData | null>(null);
    const [services, setServices] = useState<Service[]>([]);
    const [providerProfile, setProviderProfile] = useState<Provider | null>(null);
    const [unreadCount, setUnreadCount] = useState<number>(0);

    // Location & Filter States
    const [searchType, setSearchType] = useState<'nearby' | 'city' | 'all'>('nearby');
    const [maxDistance, setMaxDistance] = useState<number | 'All'>(5);
    const [showDistanceDropdown, setShowDistanceDropdown] = useState(false);
    const [userCoords, setUserCoords] = useState<{ lat: number, lon: number } | null>(null);
    const [userCity, setUserCity] = useState<string>('');
    const [detectedAddress, setDetectedAddress] = useState<string>('');
    const [locLoading, setLocLoading] = useState(false);

    const distanceOptions: (number | 'All')[] = ['All', 1, 2, 5, 10, 25];

    const fetchData = useCallback(async () => {
        try {
            setIsLoading(true);
            notificationService.getUnreadCount().then(res => {
                setUnreadCount(typeof res.count === 'number' ? res.count : 0);
            }).catch(err => console.log("[NOTIFICATION UNREAD COUNT ERROR]", err));

            setHasError(false);
            if (type === 'dhobi') {
                const providerId = user?.mainUserId || user?._id || '';
                const [analyticsData, profileData, settlementRes] = await Promise.all([
                    providerService.getAnalytics(),
                    providerService.getProfile(providerId),
                    settlementService.getMySettlement().catch(err => {
                        console.log("[SETTLEMENT API ERROR]", err);
                        return null;
                    })
                ]);
                console.log("[DHOBI DASHBOARD] Analytics:", analyticsData);
                console.log("[DHOBI DASHBOARD] Profile:", profileData);
                console.log("[DHOBI DASHBOARD] Settlement:", settlementRes);
                setAnalytics(analyticsData.data);
                if (settlementRes?.data) {
                    setSettlement(settlementRes.data);
                }
                const providerData = (profileData.data || profileData.provider || profileData) as any;
                setProviderProfile(providerData);
                setServices(providerData.services || []);
            } else {
                const [profile, allProviders] = await Promise.all([
                    userService.getProfile(),
                    providerService.getAll({ limit: 100 })
                ]);
                console.log("[CUSTOMER DASHBOARD] Profile:", profile);
                console.log("[CUSTOMER DASHBOARD] All Providers:", allProviders);
                setProviders(allProviders.data || allProviders.providers || []);
            }
        } catch (error) {
            console.error("Dashboard fetch error:", error);
            setHasError(true);
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    }, [type, user?._id, user?.mainUserId]);

    const { isOffline } = useNetworkStatus(fetchData);

    const handleUseCurrentLocation = useCallback(async () => {
        try {
            setLocLoading(true);
            const result: LocationResult = await requestAndFetchLocation();
            if (result.coords) {
                const { latitude, longitude } = result.coords;
                setUserCoords({ lat: latitude, lon: longitude });
                const detailed = await getDetailedAddressFromCoordinates(latitude, longitude);
                setDetectedAddress(detailed.displayName);
                setUserCity(detailed.city);
                if (searchType === 'all') {
                    setSearchType('nearby');
                }
                if (maxDistance === 'All') {
                    setMaxDistance(5);
                }
            } else if (result.error) {
                console.log("[DASHBOARD] Location permission error or denied.");
            }
        } catch (error) {
            console.error("Location error:", error);
        } finally {
            setLocLoading(false);
        }
    }, [maxDistance, searchType]);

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
            handleUseCurrentLocation();
        }
    };



    const initialLocFetchedRef = useRef(false);

    useEffect(() => {
        if (isFocused) {
            StatusBar.setBarStyle('dark-content');
            StatusBar.setBackgroundColor('transparent');
            StatusBar.setTranslucent(true);

            fetchData();

            if (type !== 'dhobi' && !initialLocFetchedRef.current) {
                initialLocFetchedRef.current = true;
                handleUseCurrentLocation();
            }
        }
    }, [isFocused, fetchData, type, handleUseCurrentLocation]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const { filteredProviders, activeSearchMetaMode } = useMemo(() => {
        let result = [...providers];
        let mode: 'nearby' | 'city' | 'city-fallback' | 'none' = 'none';

        // 1. Search Type = 'all' or maxDistance = 'All'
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

        // 2. Search Type = 'city' (Whole City search)
        if (searchType === 'city') {
            mode = 'city';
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
            return { filteredProviders: result, activeSearchMetaMode: mode as ('nearby' | 'city' | 'city-fallback' | 'none') };
        }

        // 3. Search Type = 'nearby' (Nearby distance radius search)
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
    }, [providers, userCoords, userCity, searchType, maxDistance]);

    const sortedProviders = filteredProviders;

    const renderDhobiDashboard = () => (
        <ScrollView
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 100, paddingHorizontal: 20 }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
            <View style={[styles.headerSection, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Vendor Dashboard</Text>
                    <Text style={styles.subtitle}>Track your performance and manage services</Text>
                </View>
                <View style={{ paddingTop: 4, paddingRight: 4 }}>
                    <TouchableOpacity
                        style={{
                            position: 'relative',
                            width: 42,
                            height: 42,
                            backgroundColor: COLORS.WHITE,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: '#E2E8F0',
                            justifyContent: 'center',
                            alignItems: 'center',
                        }}
                        onPress={() => navigation.navigate('Notification')}
                        activeOpacity={0.7}
                    >
                        <SvgXml xml={SVG_ICON.Notification_Icon(COLORS.BLACK)} width={20} height={20} />
                        {unreadCount > 0 && (
                            <View style={{
                                position: 'absolute',
                                top: -5,
                                right: -5,
                                backgroundColor: '#EF4444',
                                borderRadius: 9,
                                minWidth: 18,
                                height: 18,
                                alignItems: 'center',
                                justifyContent: 'center',
                                paddingHorizontal: 3,
                                borderWidth: 1.5,
                                borderColor: COLORS.WHITE,
                            }}>
                                <Text style={{ color: COLORS.WHITE, fontSize: 9, fontFamily: FONT_FAMILY_EXTRABOLD, lineHeight: 11, textAlign: 'center' }}>
                                    {unreadCount > 9 ? '9+' : unreadCount}
                                </Text>
                            </View>
                        )}
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.rowCardContainer}>
                <View style={[styles.card, { borderLeftColor: '#3B82F6', backgroundColor: '#E0F2FE' }]}>
                    <View style={styles.cardContent}>
                        <View>
                            <Text style={styles.cardTitle}>TOTAL ORDERS</Text>
                            <Text style={styles.cardValue}>{analytics?.totalOrders || 0}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Orders_Icon(COLORS.BLUE_600)} width={24} height={24} />
                    </View>
                </View>

                <View style={[styles.card, { borderLeftColor: '#F59E0B', backgroundColor: '#FEF3C7' }]}>
                    <View style={styles.cardContent}>
                        <View>
                            <Text style={styles.cardTitle}>RATING</Text>
                            <Text style={styles.cardValue}>{analytics?.rating || '0.0'}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Star_Icon(COLORS.AMBER_600)} width={24} height={24} />
                    </View>
                </View>
            </View>

            <View style={styles.rowCardContainer}>
                <View style={[styles.card, { borderLeftColor: '#10B981', backgroundColor: '#DCFCE7' }]}>
                    <View style={styles.cardContent}>
                        <View>
                            <Text style={styles.cardTitle}>EARNINGS</Text>
                            <Text style={styles.cardValue}>₹{analytics?.totalEarnings || 0}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Doller_Icon(COLORS.GREEN_600)} width={24} height={24} />
                    </View>
                </View>

                <View style={[styles.card, { borderLeftColor: '#9333EA', backgroundColor: '#F3E8FF' }]}>
                    <View style={styles.cardContent}>
                        <View>
                            <Text style={styles.cardTitle}>SERVICES</Text>
                            <Text style={styles.cardValue}>{services.length}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Setting_Icon(COLORS.PURPLE_600)} width={24} height={24} />
                    </View>
                </View>
            </View>

            {/* Settlement Summary Card */}
            {settlement ? (
                <View style={[styles.profileContainer]}>
                    <View style={[styles.profileCard, { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', padding: 15 }]}>
                        <View style={styles.profileHeader}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <SvgXml xml={SVG_ICON.Doller_Icon(COLORS.GREEN_600)} width={18} height={18} />
                                <Text style={[styles.sectionTitle, { marginLeft: 6, fontSize: 15 }]}>Settlement Summary</Text>
                            </View>
                            <View style={{
                                backgroundColor: (settlement.settlementStatus === 'paid' || settlement.settlementStatus === 'completed') ? '#DCFCE7' : '#FEF3C7',
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: 12
                            }}>
                                <Text style={{
                                    fontSize: 11,
                                    fontFamily: FONT_FAMILY_SEMIBOLD,
                                    color: (settlement.settlementStatus === 'paid' || settlement.settlementStatus === 'completed') ? '#16A34A' : '#D97706'
                                }}>
                                    {(settlement.settlementStatus || 'PENDING').toUpperCase()}
                                </Text>
                            </View>
                        </View>

                        {/* Financial Amounts Grid */}
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 4, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', gap: 10 }}>
                            <View style={{ width: '47%' }}>
                                <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>TOTAL EARNINGS</Text>
                                <Text style={{ fontSize: 15, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_700, marginTop: 2 }}>₹{settlement.totalEarnings || 0}</Text>
                            </View>
                            <View style={{ width: '47%' }}>
                                <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>PAID AMOUNT</Text>
                                <Text style={{ fontSize: 15, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GREEN_700, marginTop: 2 }}>₹{settlement.paidAmount || 0}</Text>
                            </View>
                            <View style={{ width: '47%', marginTop: 4 }}>
                                <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>REMAINING DUE</Text>
                                <Text style={{ fontSize: 15, fontFamily: FONT_FAMILY_SEMIBOLD, color: (settlement.remainingAmount || 0) > 0 ? COLORS.RED_600 : COLORS.GRAY_800, marginTop: 2 }}>₹{settlement.remainingAmount || 0}</Text>
                            </View>
                            <View style={{ width: '47%', marginTop: 4 }}>
                                <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>LAST SETTLED</Text>
                                <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_800, marginTop: 4 }}>{settlement.lastSettlementDate || 'N/A'}</Text>
                            </View>
                        </View>

                        {/* Order Stats */}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600 }}>
                                Pending Orders: <Text style={{ fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600 }}>{settlement.pendingOrders || 0}</Text>
                            </Text>
                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600 }}>
                                Completed Orders: <Text style={{ fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GREEN_600 }}>{settlement.completedOrders || 0}</Text>
                            </Text>
                        </View>
                    </View>
                </View>
            ) : null}

            <View style={styles.profileContainer}>
                <View style={styles.profileCard}>
                    <View style={styles.profileHeader}>
                        <Text style={styles.sectionTitle}>Business Profile</Text>
                        <TouchableOpacity onPress={() => navigation.navigate('Profile', { type: 'dhobi' })}>
                            <Text style={styles.editProfile}>View More</Text>
                        </TouchableOpacity>
                    </View>
                    <View style={styles.profileRow}>
                        <View style={[styles.avatar, { backgroundColor: COLORS.PURPLE_100 }]}>
                            <Text style={[styles.avatarText, { color: COLORS.PURPLE_700 }]}>
                                {(user?.name || providerProfile?.name)?.charAt(0).toUpperCase()}
                            </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.profileName}>{user?.name || providerProfile?.name}</Text>
                            <Text style={styles.owner}>{user?.serviceAreas || providerProfile?.serviceAreas || 'Business Owner'}</Text>
                        </View>
                    </View>
                    <View style={styles.iconRow}>
                        <SvgXml xml={SVG_ICON.Call_Icon(COLORS.GRAY_500)} width={16} height={16} style={styles.icon} />
                        <Text style={styles.contact}>{user?.mobile || providerProfile?.mobile}</Text>
                    </View>
                    <View style={styles.iconRow}>
                        <SvgXml xml={SVG_ICON.mail_Icon(COLORS.GRAY_500)} width={16} height={16} style={styles.icon} />
                        <Text style={styles.contact}>{user?.email || providerProfile?.email}</Text>
                    </View>
                </View>
            </View>

            <View style={[styles.servicesContainer, { paddingTop: 10 }]}>
                <View style={styles.servicesHeader}>
                    <Text style={styles.sectionTitle}>My Services</Text>
                    <TouchableOpacity style={styles.addButton} onPress={() => navigation.navigate('Profile', { type: 'dhobi' })}>
                        <Text style={styles.addButtonText}>Manage</Text>
                    </TouchableOpacity>
                </View>
                <View style={styles.servicesGrid}>
                    {services.length > 0 ? services.map((service, index) => (
                        <View key={index} style={styles.serviceCard}>
                            <View style={styles.serviceHeader}>
                                <Text style={styles.serviceName}>{service.name}</Text>
                            </View>
                            <Text style={styles.servicePrice}>₹{service.price}</Text>
                        </View>
                    )) : (
                        <Text style={styles.emptyText}>No services added yet.</Text>
                    )}
                </View>
            </View>
        </ScrollView>
    );

    const renderCustomerDashboard = () => (
        <ScrollView
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 100, paddingHorizontal: 20 }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
            <View style={[styles.headerSection, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Hello, {user?.name?.split(' ')[0]}!</Text>
                    <Text style={styles.subtitle}>Get your clothes cleaned professionally</Text>
                </View>
                <View style={{ paddingTop: 4, paddingRight: 4 }}>
                    <TouchableOpacity
                        style={{
                            position: 'relative',
                            width: 42,
                            height: 42,
                            backgroundColor: COLORS.WHITE,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: '#E2E8F0',
                            justifyContent: 'center',
                            alignItems: 'center',
                        }}
                        onPress={() => navigation.navigate('Notification')}
                        activeOpacity={0.7}
                    >
                        <SvgXml xml={SVG_ICON.Notification_Icon(COLORS.BLACK)} width={20} height={20} />
                        {unreadCount > 0 && (
                            <View style={{
                                position: 'absolute',
                                top: -5,
                                right: -5,
                                backgroundColor: '#EF4444',
                                borderRadius: 9,
                                minWidth: 20,
                                height: 20,
                                alignItems: 'center',
                                justifyContent: 'center',
                                paddingHorizontal: 3,
                                borderWidth: 1.5,
                                borderColor: COLORS.WHITE,
                            }}>
                                <Text style={{ color: COLORS.WHITE, fontSize: 9, fontFamily: FONT_FAMILY_EXTRABOLD, lineHeight: 11, textAlign: 'center' }}>
                                    {unreadCount > 9 ? '9+' : unreadCount}
                                </Text>
                            </View>
                        )}
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.filterContainer}>
                {/* Search Type Mode Pills */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', flex: 1 }}>
                        <TouchableOpacity
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 8,
                                borderRadius: 22,
                                backgroundColor: searchType === 'nearby' ? '#FAF5FF' : '#F8FAFC',
                                borderWidth: 1.5,
                                borderColor: searchType === 'nearby' ? COLORS.PURPLE_600 : '#E2E8F0',
                            }}
                            onPress={() => {
                                setSearchType('nearby');
                                if (!userCoords) {
                                    handleUseCurrentLocation();
                                }
                            }}
                            activeOpacity={0.7}
                        >
                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_EXTRABOLD, color: searchType === 'nearby' ? COLORS.PURPLE_700 : '#475569' }}>
                                Nearby Search
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 8,
                                borderRadius: 22,
                                backgroundColor: searchType === 'city' ? '#FAF5FF' : '#F8FAFC',
                                borderWidth: 1.5,
                                borderColor: searchType === 'city' ? COLORS.PURPLE_600 : '#E2E8F0',
                            }}
                            onPress={() => {
                                setSearchType('city');
                                if (!userCoords) {
                                    handleUseCurrentLocation();
                                }
                            }}
                            activeOpacity={0.7}
                        >
                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_EXTRABOLD, color: searchType === 'city' ? COLORS.PURPLE_700 : '#475569' }}>
                                Whole City
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 8,
                                borderRadius: 22,
                                backgroundColor: searchType === 'all' ? '#FAF5FF' : '#F8FAFC',
                                borderWidth: 1.5,
                                borderColor: searchType === 'all' ? COLORS.PURPLE_600 : '#E2E8F0',
                            }}
                            onPress={() => {
                                handleClearLocation();
                            }}
                            activeOpacity={0.7}
                        >
                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_EXTRABOLD, color: searchType === 'all' ? COLORS.PURPLE_700 : '#475569' }}>
                                All Dhobis
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {searchType === 'nearby' && (
                        <View style={styles.dropdownWrapper}>
                            <TouchableOpacity
                                style={styles.picker}
                                onPress={() => setShowDistanceDropdown(!showDistanceDropdown)}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.pickerText}>{maxDistance === 'All' ? 'All' : `${maxDistance} km`}</Text>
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
                                                {opt === 'All' ? 'All Distance' : `${opt} km`}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            )}
                        </View>
                    )}
                </View>

                {/* Location Action Buttons */}
                <View style={styles.actionRow}>
                    <TouchableOpacity
                        style={[styles.locationBtn, { backgroundColor: '#FAF5FF', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#E9D5FF' }]}
                        onPress={handleUseCurrentLocation}
                        disabled={locLoading}
                        activeOpacity={0.7}
                    >
                        {locLoading ? (
                            <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                        ) : (
                            <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={14} height={14} />
                        )}
                        <Text style={[styles.locationBtnText, { color: COLORS.PURPLE_700, fontSize: 12, fontFamily: FONT_FAMILY_EXTRABOLD, marginLeft: 5 }]}>
                            {userCoords ? "Update Location" : "Use Current Location"}
                        </Text>
                    </TouchableOpacity>

                    {userCoords ? (
                        <TouchableOpacity
                            onPress={handleClearLocation}
                            style={{ backgroundColor: '#FEF2F2', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#FCA5A5' }}
                            activeOpacity={0.7}
                        >
                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_EXTRABOLD, color: '#DC2626' }}>Remove Filter</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>

                {/* Location Status Banners */}
                {detectedAddress ? (
                    <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F3F4F6' }}>
                        <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_700, lineHeight: 16 }}>
                            {detectedAddress}
                        </Text>
                    </View>
                ) : null}

                {activeSearchMetaMode === 'city-fallback' && sortedProviders.length > 0 ? (
                    <View style={{ marginTop: 8, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FDE68A', borderRadius: 10, padding: 10 }}>
                        <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: '#92400E' }}>
                            No dhobis found nearby within {maxDistance}km, so showing all available dhobis in {userCity || "your city"}.
                        </Text>
                    </View>
                ) : null}

                {activeSearchMetaMode === 'city' && userCity ? (
                    <View style={{ marginTop: 8, backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#BBF7D0', borderRadius: 10, padding: 10 }}>
                        <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: '#166534' }}>
                            Showing available dhobis across {userCity}.
                        </Text>
                    </View>
                ) : null}
            </View>

            <View style={styles.servicesContainer}>
                <View style={styles.servicesHeader}>
                    <View>
                        <Text style={styles.sectionTitle}>
                            {userCoords ? `Top Nearby Dhobis` : `Featured Dhobis`}
                        </Text>
                        <Text style={styles.scrollMessage}>
                            {userCoords ? "Sorted by proximity to your detected location" : "Detect location to sort by nearest distance"}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={() => navigation.navigate('AllVendors')}>
                        <Text style={styles.editProfile}>See All</Text>
                    </TouchableOpacity>
                </View>

                <View style={{ marginTop: 10 }}>
                    {isOffline ? (
                        <NoConnectionView onRetry={fetchData} style={{ paddingVertical: 40 }} />
                    ) : hasError && !sortedProviders.length ? (
                        <NoConnectionView
                            title="Failed to load data"
                            subtitle="Something went wrong while fetching data. Please try again."
                            onRetry={fetchData}
                            style={{ paddingVertical: 40 }}
                        />
                    ) : sortedProviders.length > 0 ? (
                        sortedProviders.slice(0, 3).map((p) => {
                            const hasCoords = p.location?.coordinates && Array.isArray(p.location.coordinates) && p.location.coordinates.length === 2;
                            const distance = (userCoords && hasCoords)
                                ? calculateDistance(userCoords.lat, userCoords.lon, p.location!.coordinates[1], p.location!.coordinates[0])
                                : null;

                            return (
                                <TouchableOpacity
                                    key={p._id}
                                    style={styles.nearCard}
                                    onPress={() => navigation.navigate('ProviderDetail', { providerId: p._id })}
                                >
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                        <View style={{ flex: 1, paddingRight: 8 }}>
                                            <Text style={[styles.profileName, { fontSize: 17 }]}>{p.name}</Text>
                                            <Text style={styles.ownerName}>Owner: {p.owner || p.name}</Text>
                                        </View>
                                        <View style={{ alignItems: 'flex-end' }}>
                                            <View style={{ backgroundColor: '#F0FDF4', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#BBF7D0' }}>
                                                <SvgXml xml={SVG_ICON.Check_Circle('#166534')} width={12} height={12} />
                                                <Text style={{ fontSize: 11, color: '#166534', fontFamily: FONT_FAMILY_SEMIBOLD, marginLeft: 4 }}>Active</Text>
                                            </View>
                                            {distance && (
                                                <View style={{ backgroundColor: '#F3E8FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                                                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                                                    <Text style={{ fontSize: 11, color: COLORS.PURPLE_700, fontFamily: FONT_FAMILY_SEMIBOLD, marginLeft: 3 }}>{distance} km away</Text>
                                                </View>
                                            )}
                                        </View>
                                    </View>

                                    <View style={styles.infoRow}>
                                        <SvgXml xml={SVG_ICON.Location_Icon('#6B7280')} width={14} height={14} />
                                        <Text style={styles.infoText} numberOfLines={2}>{p.serviceAreas || p.address}</Text>
                                    </View>

                                    <View style={styles.infoRow}>
                                        <SvgXml xml={SVG_ICON.Call_Icon('#6B7280')} width={14} height={14} />
                                        <Text style={styles.infoText}>{p.mobile}</Text>
                                    </View>

                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
                                        <SvgXml xml={SVG_ICON.Star_Icon('#F59E0B')} width={16} height={16} />
                                        <Text style={[styles.statText, { color: COLORS.BLACK, fontFamily: FONT_FAMILY_SEMIBOLD, marginLeft: 4 }]}>{p.rating || '0'}</Text>
                                        <Text style={styles.statText}>{p.ordersCompleted || '0'} orders completed</Text>
                                    </View>

                                    {p.services && p.services.length > 0 && (
                                        <View style={{ marginTop: 12 }}>
                                            <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.BLACK, marginBottom: 6 }}>Services:</Text>
                                            <View style={styles.serviceTagContainer}>
                                                {p.services.slice(0, 3).map((s, idx) => {
                                                    const finalPrice = calculatePriceWithCommission(s.price, p.commissionRate);
                                                    return (
                                                        <View key={idx} style={styles.serviceTag}>
                                                            <Text style={styles.serviceTagText}>{s.name} - ₹{finalPrice}</Text>
                                                        </View>
                                                    );
                                                })}
                                                {p.services.length > 3 && (
                                                    <Text style={[styles.serviceTagText, { alignSelf: 'center', marginBottom: 6 }]}>+{p.services.length - 3} more</Text>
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
                        <View style={{ padding: 30, alignItems: 'center', backgroundColor: COLORS.WHITE, borderRadius: 15 }}>
                            <Text style={[styles.emptyText, { textAlign: 'center', fontSize: 14, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_700 }]}>
                                {userCoords && typeof maxDistance === 'number'
                                    ? `No dhobis found within ${maxDistance}km radius in ${userCity || 'your area'}.`
                                    : 'No laundry partners found.'
                                }
                            </Text>
                            {userCoords && typeof maxDistance === 'number' ? (
                                <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, textAlign: 'center', marginTop: 4 }}>
                                    Select 'All' in radius dropdown to view all dhobis across all cities.
                                </Text>
                            ) : null}
                            {userCoords ? (
                                <TouchableOpacity style={{ marginTop: 12, backgroundColor: '#F3E8FF', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 }} onPress={() => setMaxDistance('All')}>
                                    <Text style={{ color: COLORS.PURPLE_600, fontFamily: FONT_FAMILY_SEMIBOLD, fontSize: 12 }}>View All Dhobis</Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    )}
                </View>
            </View>
        </ScrollView>
    );

    if (isLoading && !refreshing) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
            </View>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Platform.OS === 'android' ? insets.top : 0 }]}>
            <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
            {type === 'dhobi' ? renderDhobiDashboard() : renderCustomerDashboard()}
        </SafeAreaView>
    );
};

export default DashBoardScreen;