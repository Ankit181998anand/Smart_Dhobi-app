import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
    SafeAreaView,
    ScrollView,
    StatusBar,
    Text,
    TouchableOpacity,
    View,
    RefreshControl,
    ActivityIndicator,
} from "react-native";
import styles from "./style";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import COLORS, { FONT_FAMILY_SEMIBOLD, FONT_FAMILY_MEDIUM } from "../../../utils/constant";
import { useIsFocused } from "@react-navigation/native";
import { DashBoardScreenProps } from "../../../navigations/types";
import { SvgXml } from "react-native-svg";
import { SVG_ICON } from "../../../assets/Svg/svgIcon";
import { useSelector } from "react-redux";
import type { RootState } from "../../../redux/store";
import { providerService } from "../../../services/providerService";
import { userService } from "../../../services/userService";
import { settlementService, SettlementData } from "../../../services/settlementService";
import { notificationService } from "../../../services/notificationService";
import LinearGradient from "react-native-linear-gradient";
import GradientButton from "../../../components/GradientButton";
import { Provider, Analytics, Service } from "../../../types";

import { requestAndFetchLocation, getAddressFromCoordinates, LocationResult } from "../../../utils/locationHelper";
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

    const [providers, setProviders] = useState<Provider[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [analytics, setAnalytics] = useState<Analytics | null>(null);
    const [settlement, setSettlement] = useState<SettlementData | null>(null);
    const [services, setServices] = useState<Service[]>([]);
    const [providerProfile, setProviderProfile] = useState<Provider | null>(null);
    const [unreadCount, setUnreadCount] = useState<number>(0);

    // Location & Filter States
    const [maxDistance, setMaxDistance] = useState<number | 'All'>('All');
    const [showDistanceDropdown, setShowDistanceDropdown] = useState(false);
    const [userCoords, setUserCoords] = useState<{ lat: number, lon: number } | null>(null);
    const [detectedAddress, setDetectedAddress] = useState<string>('');
    const [locLoading, setLocLoading] = useState(false);

    const distanceOptions: (number | 'All')[] = ['All', 1, 2, 5, 10, 25];

    const fetchData = useCallback(async () => {
        try {
            setIsLoading(true);
            notificationService.getUnreadCount().then(res => {
                setUnreadCount(res.count || 0);
            }).catch(err => console.log("[NOTIFICATION UNREAD COUNT ERROR]", err));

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
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    }, [type, user?._id, user?.mainUserId]);

    const handleUseCurrentLocation = async () => {
        try {
            setLocLoading(true);
            const result: LocationResult = await requestAndFetchLocation();
            if (result.coords) {
                const { latitude, longitude } = result.coords;
                setUserCoords({ lat: latitude, lon: longitude });
                const address = await getAddressFromCoordinates(latitude, longitude);
                setDetectedAddress(address);
                if (maxDistance === 'All') {
                    setMaxDistance(10);
                }
            } else if (result.error) {
                console.log("[DASHBOARD] Location permission error or denied.");
            }
        } catch (error) {
            console.error("Location error:", error);
        } finally {
            setLocLoading(false);
        }
    };

    const handleClearLocation = () => {
        setUserCoords(null);
        setDetectedAddress('');
        setMaxDistance('All');
    };

    const handleSelectDistance = (opt: number | 'All') => {
        setMaxDistance(opt);
        setShowDistanceDropdown(false);
        if (opt !== 'All' && !userCoords) {
            handleUseCurrentLocation();
        }
    };

    useEffect(() => {
        if (isFocused) {
            StatusBar.setBarStyle('dark-content');
            StatusBar.setBackgroundColor('transparent');
            StatusBar.setTranslucent(true);

            fetchData();
        }
    }, [isFocused, fetchData]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const sortedProviders = useMemo(() => {
        let result = [...providers];
        if (userCoords && typeof maxDistance === 'number') {
            // Strictly filter by maxDistance radius
            result = result.filter(p => {
                const coords = p.location?.coordinates;
                if (!Array.isArray(coords) || coords.length !== 2) return false;
                const distance = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coords[1], coords[0]));
                return distance <= maxDistance;
            });

            // Sort closest first
            result.sort((a, b) => {
                const coordsA = a.location?.coordinates;
                const coordsB = b.location?.coordinates;
                const distA = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coordsA![1], coordsA![0]));
                const distB = parseFloat(calculateDistance(userCoords.lat, userCoords.lon, coordsB![1], coordsB![0]));
                return distA - distB;
            });
        } else if (userCoords) {
            // Sort by proximity without filtering out vendors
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
        return result;
    }, [providers, userCoords, maxDistance]);

    const renderDhobiDashboard = () => (
        <ScrollView
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
            <View style={[styles.headerSection, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Vendor Dashboard</Text>
                    <Text style={styles.subtitle}>Track your performance and manage services</Text>
                </View>
                <TouchableOpacity
                    style={{ position: 'relative', padding: 8, backgroundColor: COLORS.WHITE, borderRadius: 12, borderWidth: 1, borderColor: COLORS.GRAY_200 }}
                    onPress={() => navigation.navigate('Notification')}
                >
                    <SvgXml xml={SVG_ICON.Notification_Icon(COLORS.BLACK)} width={22} height={22} />
                    {unreadCount > 0 && (
                        <View style={{
                            position: 'absolute',
                            top: -4,
                            right: -4,
                            backgroundColor: COLORS.RED,
                            borderRadius: 10,
                            minWidth: 18,
                            height: 18,
                            alignItems: 'center',
                            justifyContent: 'center',
                            paddingHorizontal: 4,
                            borderWidth: 1.5,
                            borderColor: COLORS.WHITE,
                        }}>
                            <Text style={{ color: COLORS.WHITE, fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD }}>
                                {unreadCount > 99 ? '99+' : unreadCount}
                            </Text>
                        </View>
                    )}
                </TouchableOpacity>
            </View>

            <View style={styles.rowCardContainer}>
                <LinearGradient
                    colors={['#E0F2FE', '#DBEAFE']}
                    style={[styles.card, { borderLeftColor: '#3B82F6' }]}
                >
                    <View style={styles.cardContent}>
                        <View>
                            <Text style={styles.cardTitle}>TOTAL ORDERS</Text>
                            <Text style={styles.cardValue}>{analytics?.totalOrders || 0}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Orders_Icon(COLORS.BLUE_600)} width={24} height={24} />
                    </View>
                </LinearGradient>

                <LinearGradient
                    colors={['#FEF3C7', '#FEF9C3']}
                    style={[styles.card, { borderLeftColor: '#F59E0B' }]}
                >
                    <View style={styles.cardContent}>
                        <View>
                            <Text style={styles.cardTitle}>RATING</Text>
                            <Text style={styles.cardValue}>{analytics?.rating || '0.0'}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Star_Icon(COLORS.AMBER_600)} width={24} height={24} />
                    </View>
                </LinearGradient>
            </View>

            <View style={styles.rowCardContainer}>
                <LinearGradient
                    colors={['#DCFCE7', '#F0FDF4']}
                    style={[styles.card, { borderLeftColor: '#10B981' }]}
                >
                    <View style={styles.cardContent}>
                        <View>
                            <Text style={styles.cardTitle}>EARNINGS</Text>
                            <Text style={styles.cardValue}>₹{analytics?.totalEarnings || 0}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Doller_Icon(COLORS.GREEN_600)} width={24} height={24} />
                    </View>
                </LinearGradient>

                <LinearGradient
                    colors={['#F3E8FF', '#FAE8FF']}
                    style={[styles.card, { borderLeftColor: '#9333EA' }]}
                >
                    <View style={styles.cardContent}>
                        <View>
                            <Text style={styles.cardTitle}>SERVICES</Text>
                            <Text style={styles.cardValue}>{services.length}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Setting_Icon(COLORS.PURPLE_600)} width={24} height={24} />
                    </View>
                </LinearGradient>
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
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 100 }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
            <View style={[styles.headerSection, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Hello, {user?.name?.split(' ')[0]}!</Text>
                    <Text style={styles.subtitle}>Get your clothes cleaned professionally</Text>
                </View>
                <TouchableOpacity
                    style={{ position: 'relative', padding: 8, backgroundColor: COLORS.WHITE, borderRadius: 12, borderWidth: 1, borderColor: COLORS.GRAY_200 }}
                    onPress={() => navigation.navigate('Notification')}
                >
                    <SvgXml xml={SVG_ICON.Notification_Icon(COLORS.BLACK)} width={22} height={22} />
                    {unreadCount > 0 && (
                        <View style={{
                            position: 'absolute',
                            top: -4,
                            right: -4,
                            backgroundColor: COLORS.RED,
                            borderRadius: 10,
                            minWidth: 18,
                            height: 18,
                            alignItems: 'center',
                            justifyContent: 'center',
                            paddingHorizontal: 4,
                            borderWidth: 1.5,
                            borderColor: COLORS.WHITE,
                        }}>
                            <Text style={{ color: COLORS.WHITE, fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD }}>
                                {unreadCount > 99 ? '99+' : unreadCount}
                            </Text>
                        </View>
                    )}
                </TouchableOpacity>
            </View>

            <View style={styles.filterContainer}>
                <View style={[styles.filterRow, { marginBottom: 12 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={18} height={18} />
                        <Text style={[styles.sectionTitle, { fontSize: 16, marginLeft: 6 }]}>Find Nearby Dhobis</Text>
                    </View>

                    <View style={styles.dropdownWrapper}>
                        <Text style={styles.label}>Radius:</Text>
                        <TouchableOpacity
                            style={styles.picker}
                            onPress={() => setShowDistanceDropdown(!showDistanceDropdown)}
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
                                            {opt === 'All' ? 'All Distance' : `${opt} km radius`}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </View>
                </View>

                <View style={styles.actionRow}>
                    <TouchableOpacity style={[styles.locationBtn, { backgroundColor: '#F3E8FF', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 }]} onPress={handleUseCurrentLocation} disabled={locLoading}>
                        {locLoading ? (
                            <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                        ) : (
                            <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={14} height={14} />
                        )}
                        <Text style={[styles.locationBtnText, { color: COLORS.PURPLE_600, fontSize: 12, marginLeft: 5 }]}>
                            {userCoords ? "Update Location" : "Detect Location"}
                        </Text>
                    </TouchableOpacity>

                    {userCoords ? (
                        <TouchableOpacity onPress={handleClearLocation} style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 }}>
                            <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: '#DC2626' }}>✕ Remove Filter</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>

                {detectedAddress ? (
                    <View style={{ marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F3F4F6' }}>
                        <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_700, lineHeight: 16 }}>
                            📍 {detectedAddress}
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
                    {sortedProviders.length > 0 ? (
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
                        <View style={{ padding: 40, alignItems: 'center', backgroundColor: COLORS.WHITE, borderRadius: 15 }}>
                            <Text style={[styles.emptyText, { textAlign: 'center' }]}>No laundry partners found.</Text>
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
        <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
            <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
            {type === 'dhobi' ? renderDhobiDashboard() : renderCustomerDashboard()}
        </SafeAreaView>
    );
};

export default DashBoardScreen;