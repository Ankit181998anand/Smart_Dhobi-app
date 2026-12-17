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
    BackHandler,
    Platform
} from "react-native";
import styles from "./styles";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import COLORS, { FONT_FAMILY_SEMIBOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_EXTRABOLD } from "../../../../utils/constant";
import { useIsFocused, useFocusEffect } from "@react-navigation/native";
import { DashBoardScreenProps } from "../../../../navigations/types";
import { SvgXml } from "react-native-svg";
import { SVG_ICON } from "../../../../assets/Svg/svgIcon";
import { useSelector } from "react-redux";
import type { RootState } from "../../../../redux/store";
import { providerService } from "../../../../services/providerService";
import { userService } from "../../../../services/userService";
import { settlementService, SettlementData } from "../../../../services/settlementService";
import { notificationService } from "../../../../services/notificationService";
import GradientButton from "../../../../components/GradientButton";
import { riderService } from "../../../../services/riderService";
import { Provider, Analytics, Service, RiderAnalytics, RiderProfile, RiderTask } from "../../../../types";
import { showToastError, showToastSuccess, showToastWarning } from "../../../../utils/toast";
import RiderTaskCard, { getNextRiderStatus, classifyRiderTask, sortRiderTasks } from "../../../../components/RiderTaskCard";
import { socketService } from "../../../../services/socketService";
import { getActiveDutyColor, getSettlementStatusColor } from "../../../../utils/statusColors";

import NoConnectionView from "../../../../components/NoConnectionView";
import useNetworkStatus from "../../../../hooks/useNetworkStatus";

import { requestAndFetchLocation, getDetailedAddressFromCoordinates, LocationResult } from "../../../../utils/locationHelper";
import { calculatePriceWithCommission } from "../../../../utils/priceHelper";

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

const DashBoardScreen: React.FC<DashBoardScreenProps> = ({ route, navigation }) => {
    const { type } = route.params;
    const isFocused = useIsFocused();
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);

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

    const [riderAnalytics, setRiderAnalytics] = useState<RiderAnalytics | null>(null);
    const [riderProfile, setRiderProfile] = useState<RiderProfile | null>(null);
    const [riderPendingTasks, setRiderPendingTasks] = useState<RiderTask[]>([]);
    const [togglingActive, setTogglingActive] = useState(false);

    const [searchType, setSearchType] = useState<'nearby' | 'city' | 'all'>('all');
    const [maxDistance, setMaxDistance] = useState<number | 'All'>('All');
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
            if (type === 'rider') {
                const riderId = user?.mainUserId || user?._id || '';
                const [analyticsRes, profileRes, tasksRes] = await Promise.all([
                    riderService.getAnalytics().catch(err => { console.log("[RIDER ANALYTICS ERROR]", err); return null; }),
                    riderService.getProfile(riderId).catch(err => { console.log("[RIDER PROFILE ERROR]", err); return null; }),
                    riderService.getTasks(undefined, { page: 1, limit: 20 }).catch(err => { console.log("[RIDER TASKS ERROR]", err); return null; })
                ]);
                if (analyticsRes?.data) setRiderAnalytics(analyticsRes.data);
                if (profileRes?.data) setRiderProfile(profileRes.data);
                if (tasksRes?.data) {
                    const taskList = Array.isArray(tasksRes.data)
                        ? tasksRes.data
                        : Array.isArray((tasksRes as any)?.tasks)
                            ? (tasksRes as any).tasks
                            : [];
                    setRiderPendingTasks(taskList);
                }
            } else if (type === 'dhobi') {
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
                setSearchType((prev) => (prev === 'city' ? 'city' : 'nearby'));
                setMaxDistance((prev) => (typeof prev === 'number' ? prev : 5));

                try {
                    const rangeKm = 5;
                    console.log("[DASHBOARD] Fetching nearby dhobis from API: lat=", latitude, "long=", longitude, "city=", detailed.city, "range=", rangeKm);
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
                    console.log("[DASHBOARD] getNearby API error:", nearbyErr);
                }
            } else if (result.error) {
                console.log("[DASHBOARD] Location permission error or denied.");
            }
        } catch (error) {
            console.error("Location error:", error);
        } finally {
            setLocLoading(false);
        }
    }, []);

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

    useEffect(() => {
        if (isFocused) {
            StatusBar.setBarStyle('dark-content');
            StatusBar.setBackgroundColor('transparent');
            StatusBar.setTranslucent(true);

            fetchData();
        }
    }, [isFocused, fetchData]);

    useEffect(() => {
        if (!isFocused || type !== 'rider') return;
        const unsubscribe = socketService.onNotification(() => {
            fetchData();
        });
        return unsubscribe;
    }, [isFocused, type, fetchData]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const { filteredProviders, activeSearchMetaMode } = useMemo(() => {
        let result = [...providers];
        let mode: 'nearby' | 'city' | 'city-fallback' | 'none' = 'none';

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
    }, [providers, userCoords, userCity, searchType, maxDistance]);

    const sortedProviders = filteredProviders;

    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

    const handleRespondRiderTask = useCallback(async (task: RiderTask, resp: 'accepted' | 'declined') => {
        try {
            setActionLoadingId(task.orderId + task.taskType);
            const res = await riderService.respondTask(task.orderId, task.taskType, resp);
            showToastSuccess(`Task ${resp}`, res.message || `Task ${resp} successfully`);
            fetchData();
        } catch (err: any) {
            console.error('[RespondTask] error:', err);
            const msg = err?.response?.data?.message || 'Failed to respond to task';
            showToastError('Task Error', msg);
        } finally {
            setActionLoadingId(null);
        }
    }, [fetchData]);

    const handleAdvanceRiderStatus = useCallback(async (task: RiderTask) => {
        if (actionLoadingId) return;

        if (task.taskType === 'delivery' && task.status === 'assigned' && task.orderStatus !== 'ready') {
            showToastWarning(
                'Cannot Pick Up',
                'Order is not ready yet. Waiting for Dhobi to mark it ready.'
            );
            return;
        }

        const nextObj = getNextRiderStatus(task);
        if (!nextObj) {
            showToastSuccess(
                'Leg Completed',
                'This task leg is already complete.'
            );
            fetchData();
            return;
        }

        if (task.taskType === 'pickup' && (nextObj.nextStatus === 'picked_up' || nextObj.nextStatus === 'picked_up_from_customer')) {
            const method = ((task as any).paymentMethod || '').toLowerCase();
            const isCod = method === 'cod' || method === 'cash' || Boolean((task as any).cashCollection) || Boolean((task as any).cashCollectedAt);
            const isCashDone =
                ((task as any).paymentStatus || '').toLowerCase() === 'cash_collected' ||
                ['completed', 'paid'].includes(((task as any).paymentStatus || '').toLowerCase()) ||
                ((task as any).cashCollection?.status || '').toLowerCase() === 'cash_collected' ||
                ['completed', 'paid'].includes(((task as any).cashCollection?.status || '').toLowerCase()) ||
                Boolean((task as any).cashCollectedAt);

            if (isCod && !isCashDone) {
                const codAmt = (task as any).cashCollection?.amount;
                showToastWarning(
                    'Cash Collection Required',
                    codAmt ? `Please collect ₹${codAmt} cash before marking clothes as picked up.` : 'Please collect cash before marking clothes as picked up.'
                );
                return;
            }
        }

        try {
            setActionLoadingId(task.orderId + task.taskType);
            const res = await riderService.updateTripStatus(task.orderId, task.taskType, nextObj.nextStatus);
            showToastSuccess(
                'Status Updated',
                res.message || `Status updated to ${nextObj.nextStatus.replace(/_/g, ' ')}`
            );
            fetchData();
        } catch (err: any) {
            console.error('[UpdateTripStatus] error:', err);
            const msg = err?.response?.data?.message || 'Failed to update trip status';
            const isAlreadyDone = msg.toLowerCase().includes('already complete');
            showToastError(
                isAlreadyDone ? 'Task Leg Completed' : 'Update Failed',
                isAlreadyDone ? 'This task leg is already marked complete.' : msg
            );
            fetchData();
        } finally {
            setActionLoadingId(null);
        }
    }, [actionLoadingId, fetchData]);

    const handleToggleRiderActive = async () => {
        try {
            setTogglingActive(true);
            const riderId = user?.mainUserId || user?._id || '';
            const res = await riderService.toggleActive(riderId);
            if (res.data) {
                setRiderProfile(prev => prev ? { ...prev, isActive: res.data.isActive } : null);
                showToastSuccess(
                    'Status Updated',
                    res.message || `Status updated to ${res.data.isActive ? 'Active' : 'Inactive'}`
                );
            }
        } catch (err: any) {
            console.error('[RiderActiveToggle] error:', err);
            const msg = err?.response?.data?.message || 'Failed to update active status';
            showToastError('Toggle Failed', msg);
        } finally {
            setTogglingActive(false);
        }
    };

    const renderRiderDashboard = () => (
        <ScrollView
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 80, paddingHorizontal: 16 }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
            <View style={[styles.headerSection, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Rider Dashboard</Text>
                    <Text style={styles.subtitle}>Track your pickup and delivery tasks</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {(() => {
                        const dutyColor = getActiveDutyColor(riderProfile?.isActive);
                        return (
                            <TouchableOpacity
                                style={{
                                    paddingHorizontal: 12,
                                    paddingVertical: 7,
                                    borderRadius: 20,
                                    backgroundColor: dutyColor.background,
                                    borderWidth: 1.5,
                                    borderColor: dutyColor.border || dutyColor.background,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                }}
                                onPress={handleToggleRiderActive}
                                disabled={togglingActive}
                                activeOpacity={0.8}
                            >
                                {togglingActive ? (
                                    <ActivityIndicator size="small" color={dutyColor.text} />
                                ) : (
                                    <>
                                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dutyColor.text, marginRight: 6 }} />
                                        <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: dutyColor.text }}>
                                            {riderProfile?.isActive ? 'Online' : 'Offline'}
                                        </Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        );
                    })()}

                    <TouchableOpacity
                        style={{
                            position: 'relative',
                            width: 42,
                            height: 42,
                            backgroundColor: COLORS.WHITE,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: COLORS.BORDER_LIGHT,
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
                                backgroundColor: COLORS.ERROR,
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
                <View style={[styles.card, { borderLeftColor: COLORS.INFO, backgroundColor: COLORS.SKY_100 }]}>
                    <View style={styles.cardContent}>
                        <View style={styles.cardTextContainer}>
                            <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>ASSIGNED TASKS</Text>
                            <Text style={styles.cardValue} numberOfLines={1}>{riderAnalytics?.totalTasksAssigned ?? 0}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Orders_Icon(COLORS.BLUE_600)} width={22} height={22} />
                    </View>
                </View>

                <View style={[styles.card, { borderLeftColor: COLORS.SUCCESS, backgroundColor: COLORS.GREEN_100 }]}>
                    <View style={styles.cardContent}>
                        <View style={styles.cardTextContainer}>
                            <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>COMPLETED TASKS</Text>
                            <Text style={styles.cardValue} numberOfLines={1}>{riderAnalytics?.totalTasksCompleted ?? 0}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)} width={22} height={22} />
                    </View>
                </View>
            </View>

            <View style={styles.rowCardContainer}>
                <View style={[styles.card, { borderLeftColor: COLORS.PURPLE_600, backgroundColor: COLORS.PURPLE_100 }]}>
                    <View style={styles.cardContent}>
                        <View style={styles.cardTextContainer}>
                            <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>DELIVERIES COMPLETED</Text>
                            <Text style={styles.cardValue} numberOfLines={1}>{(riderAnalytics?.deliveriesDone || riderAnalytics?.deliveriesCompleted || 0)}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Bike_Icon(COLORS.PURPLE_600)} width={22} height={22} />
                    </View>
                </View>

                <View style={[styles.card, { borderLeftColor: COLORS.AMBER_600, backgroundColor: COLORS.AMBER_100 }]}>
                    <View style={styles.cardContent}>
                        <View style={styles.cardTextContainer}>
                            <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>PICKUPS COMPLETED</Text>
                            <Text style={styles.cardValue} numberOfLines={1}>{riderAnalytics?.pickupsDone ?? 0}</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.Bag_Timer(COLORS.AMBER_600)} width={22} height={22} />
                    </View>
                </View>
            </View>

            <View style={[styles.servicesContainer, { paddingTop: 4 }]}>
                <View style={styles.servicesHeader}>
                    <Text style={styles.sectionTitle}>My Tasks</Text>
                    <TouchableOpacity onPress={() => navigation.navigate('Orders', { type: 'rider' })}>
                        <Text style={styles.editProfile}>View all</Text>
                    </TouchableOpacity>
                </View>

                <View style={{ marginTop: 6 }}>
                    {(() => {
                        const sortedTasks = sortRiderTasks(riderPendingTasks);
                        const openTasks = sortedTasks.filter((t) => {
                            const b = classifyRiderTask(t);
                            return b === 'pending' || b === 'active';
                        });
                        const displayedTasks = (openTasks.length > 0 ? openTasks : sortedTasks).slice(0, 10);

                        if (displayedTasks.length === 0) {
                            return (
                                <View style={{ padding: 16, alignItems: 'center', backgroundColor: COLORS.WHITE, borderRadius: 12, borderWidth: 1, borderColor: COLORS.BORDER_LIGHT }}>
                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>No tasks assigned right now.</Text>
                                </View>
                            );
                        }

                        return displayedTasks.map((item, idx) => (
                            <RiderTaskCard
                                key={`${item.orderId}_${item.taskType}_${idx}`}
                                task={item}
                                onRespond={handleRespondRiderTask}
                                onAdvanceStatus={handleAdvanceRiderStatus}
                                actionLoadingId={actionLoadingId}
                                onPressCard={() =>
                                    navigation.navigate('OrderDetails', {
                                        orderId: item.orderId,
                                        initialOrder: item as any,
                                        initialTaskType: item.taskType,
                                    })
                                }
                            />
                        ));
                    })()}
                </View>
            </View>
        </ScrollView>
    );

    const renderDhobiDashboard = () => {
        const dhobiMonthlyRevenue = typeof analytics?.monthlyRevenue === 'number'
            ? analytics.monthlyRevenue
            : (analytics?.totalRevenue ?? analytics?.totalEarnings ?? settlement?.totalEarnings ?? 0);

        return (
            <ScrollView
                contentContainerStyle={{ flexGrow: 1, paddingBottom: 80, paddingHorizontal: 16 }}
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
                                borderColor: COLORS.BORDER_LIGHT,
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
                                    backgroundColor: COLORS.ERROR,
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
                    <TouchableOpacity
                        style={[styles.card, { borderLeftColor: COLORS.INFO, backgroundColor: COLORS.SKY_100 }]}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Orders', { type: 'dhobi' })}
                    >
                        <View style={styles.cardContent}>
                            <View style={styles.cardTextContainer}>
                                <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>TOTAL ORDERS</Text>
                                <Text style={styles.cardValue} numberOfLines={1}>{analytics?.totalOrders || 0}</Text>
                            </View>
                            <SvgXml xml={SVG_ICON.Orders_Icon(COLORS.BLUE_600)} width={22} height={22} />
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.card, { borderLeftColor: COLORS.AMBER_600, backgroundColor: COLORS.AMBER_100 }]}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Orders', { type: 'dhobi' })}
                    >
                        <View style={styles.cardContent}>
                            <View style={styles.cardTextContainer}>
                                <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>PENDING ORDERS</Text>
                                <Text style={styles.cardValue} numberOfLines={1}>{analytics?.pendingOrders ?? 0}</Text>
                            </View>
                            <SvgXml xml={SVG_ICON.clock_Icon(COLORS.AMBER_600)} width={22} height={22} />
                        </View>
                    </TouchableOpacity>
                </View>

                <View style={styles.rowCardContainer}>
                    <TouchableOpacity
                        style={[styles.card, { borderLeftColor: COLORS.SUCCESS, backgroundColor: COLORS.GREEN_100 }]}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Orders', { type: 'dhobi' })}
                    >
                        <View style={styles.cardContent}>
                            <View style={styles.cardTextContainer}>
                                <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>COMPLETED ORDERS</Text>
                                <Text style={styles.cardValue} numberOfLines={1}>{(analytics?.completedOrders ?? (analytics as any)?.ordersCompleted) ?? 0}</Text>
                            </View>
                            <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)} width={22} height={22} />
                        </View>
                    </TouchableOpacity>

                    <View style={[styles.card, { borderLeftColor: COLORS.PURPLE_600, backgroundColor: COLORS.PURPLE_100 }]}>
                        <View style={styles.cardContent}>
                            <View style={styles.cardTextContainer}>
                                <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>MONTHLY REVENUE</Text>
                                <Text style={styles.cardValue} numberOfLines={1}>₹{dhobiMonthlyRevenue}</Text>
                            </View>
                            <SvgXml xml={SVG_ICON.Doller_Icon(COLORS.PURPLE_600)} width={22} height={22} />
                        </View>
                    </View>
                </View>

                {settlement ? (
                    <View style={[styles.profileContainer]}>
                        <View style={[styles.profileCard, { backgroundColor: COLORS.SLATE_50, borderWidth: 1, borderColor: COLORS.BORDER_LIGHT, padding: 10 }]}>
                            <View style={styles.profileHeader}>
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <SvgXml xml={SVG_ICON.Doller_Icon(COLORS.GREEN_600)} width={16} height={16} />
                                    <Text style={[styles.sectionTitle, { marginLeft: 6, fontSize: 14 }]}>Settlement Summary</Text>
                                </View>
                                {(() => {
                                    const sColor = getSettlementStatusColor(settlement.settlementStatus);
                                    return (
                                        <View style={{
                                            backgroundColor: sColor.background,
                                            borderColor: sColor.border || sColor.background,
                                            borderWidth: 1,
                                            paddingHorizontal: 8,
                                            paddingVertical: 3,
                                            borderRadius: 10
                                        }}>
                                            <Text style={{
                                                fontSize: 10,
                                                fontFamily: FONT_FAMILY_SEMIBOLD,
                                                color: sColor.text
                                            }}>
                                                {(settlement.settlementStatus || 'PENDING').toUpperCase()}
                                            </Text>
                                        </View>
                                    );
                                })()}
                            </View>

                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: 2, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: COLORS.BORDER_LIGHT, gap: 6 }}>
                                <View style={{ width: '47%' }}>
                                    <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>TOTAL EARNINGS</Text>
                                    <Text style={{ fontSize: 14, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_700, marginTop: 2 }}>₹{settlement.totalEarnings || 0}</Text>
                                </View>
                                <View style={{ width: '47%' }}>
                                    <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>PAID AMOUNT</Text>
                                    <Text style={{ fontSize: 14, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GREEN_700, marginTop: 2 }}>₹{settlement.paidAmount || 0}</Text>
                                </View>
                                <View style={{ width: '47%', marginTop: 2 }}>
                                    <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>REMAINING DUE</Text>
                                    <Text style={{ fontSize: 14, fontFamily: FONT_FAMILY_SEMIBOLD, color: (settlement.remainingAmount || 0) > 0 ? COLORS.RED_600 : COLORS.GRAY_800, marginTop: 2 }}>₹{settlement.remainingAmount || 0}</Text>
                                </View>
                                <View style={{ width: '47%', marginTop: 2 }}>
                                    <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>LAST SETTLED</Text>
                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_800, marginTop: 2 }}>{settlement.lastSettlementDate || 'N/A'}</Text>
                                </View>
                            </View>

                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                                <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600 }}>
                                    Pending Orders: <Text style={{ fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600 }}>{settlement.pendingOrders || 0}</Text>
                                </Text>
                                <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600 }}>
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

                <View style={[styles.servicesContainer, { paddingTop: 4 }]}>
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
    };

    const renderCustomerDashboard = () => (
        <ScrollView
            contentContainerStyle={{ flexGrow: 1, paddingBottom: 80, paddingHorizontal: 16 }}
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
                            borderColor: COLORS.BORDER_LIGHT,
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
                                backgroundColor: COLORS.ERROR,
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
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <View style={styles.toggleGroup}>
                        <TouchableOpacity
                            style={[styles.toggleBtn, searchType === 'nearby' && styles.toggleBtnActive]}
                            onPress={() => {
                                setSearchType('nearby');
                                if (!userCoords) {
                                    handleUseCurrentLocation();
                                }
                            }}
                            activeOpacity={0.8}
                        >
                            <Text style={[styles.toggleText, searchType === 'nearby' && styles.toggleTextActive]}>
                                Nearby
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.toggleBtn, searchType === 'city' && styles.toggleBtnActive]}
                            onPress={() => {
                                setSearchType('city');
                                if (!userCoords) {
                                    handleUseCurrentLocation();
                                }
                            }}
                            activeOpacity={0.8}
                        >
                            <Text style={[styles.toggleText, searchType === 'city' && styles.toggleTextActive]}>
                                Whole City
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[styles.toggleBtn, searchType === 'all' && styles.toggleBtnActive]}
                            onPress={() => {
                                handleClearLocation();
                            }}
                            activeOpacity={0.8}
                        >
                            <Text style={[styles.toggleText, searchType === 'all' && styles.toggleTextActive]}>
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
                                    xml={SVG_ICON.arrow_Right(COLORS.INDIGO_700)}
                                    width={12}
                                    height={12}
                                    style={{ transform: [{ rotate: showDistanceDropdown ? '270deg' : '90deg' }] }}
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

                {userCoords || detectedAddress ? (
                    <View style={{ backgroundColor: COLORS.SLATE_50, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: COLORS.BORDER_LIGHT, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                            <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: COLORS.INDIGO_50, justifyContent: 'center', alignItems: 'center', marginRight: 8 }}>
                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PRIMARY)} width={16} height={16} />
                            </View>
                            <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.SLATE_800, flex: 1, lineHeight: 15 }} numberOfLines={2}>
                                {detectedAddress || "Location detected"}
                            </Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                            <TouchableOpacity
                                style={[styles.locationBtn, { backgroundColor: COLORS.INDIGO_50, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: COLORS.INDIGO_200, marginRight: 0 }]}
                                onPress={handleUseCurrentLocation}
                                disabled={locLoading}
                                activeOpacity={0.7}
                            >
                                {locLoading ? (
                                    <ActivityIndicator size="small" color={COLORS.PRIMARY} />
                                ) : (
                                    <Text style={{ color: COLORS.INDIGO_700, fontSize: 10, fontFamily: FONT_FAMILY_EXTRABOLD }}>
                                        {userCoords ? "Update" : "Locate"}
                                    </Text>
                                )}
                            </TouchableOpacity>

                            {userCoords ? (
                                <TouchableOpacity
                                    onPress={handleClearLocation}
                                    style={{ backgroundColor: COLORS.RED_50, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: COLORS.RED_300 }}
                                    activeOpacity={0.7}
                                >
                                    <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.RED_600 }}>Clear</Text>
                                </TouchableOpacity>
                            ) : null}
                        </View>
                    </View>
                ) : (
                    <TouchableOpacity
                        style={{ backgroundColor: COLORS.PURPLE_50, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: COLORS.PURPLE_200, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}
                        onPress={handleUseCurrentLocation}
                        disabled={locLoading}
                        activeOpacity={0.7}
                    >
                        {locLoading ? (
                            <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                        ) : (
                            <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={14} height={14} />
                        )}
                        <Text style={{ color: COLORS.PURPLE_700, fontSize: 11, fontFamily: FONT_FAMILY_EXTRABOLD, marginLeft: 6 }}>
                            Use Current Location
                        </Text>
                    </TouchableOpacity>
                )}

                {activeSearchMetaMode === 'city-fallback' && sortedProviders.length > 0 ? (
                    <View style={{ marginTop: 8, backgroundColor: COLORS.AMBER_100, borderWidth: 1, borderColor: COLORS.AMBER_200, borderRadius: 10, padding: 8 }}>
                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.AMBER_800 }}>
                            No dhobis found nearby within {maxDistance}km, so showing all available dhobis in {userCity || "your city"}.
                        </Text>
                    </View>
                ) : null}

                {activeSearchMetaMode === 'city' && userCity ? (
                    <View style={{ marginTop: 8, backgroundColor: COLORS.GREEN_100, borderWidth: 1, borderColor: COLORS.GREEN_200, borderRadius: 10, padding: 8 }}>
                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GREEN_800 }}>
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

                <View style={{ marginTop: 6 }}>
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
                                    activeOpacity={0.9}
                                >
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                                            <View style={{
                                                width: 46,
                                                height: 46,
                                                borderRadius: 16,
                                                backgroundColor: COLORS.INDIGO_50,
                                                justifyContent: 'center',
                                                alignItems: 'center',
                                                marginRight: 10,
                                                borderWidth: 1,
                                                borderColor: COLORS.INDIGO_200
                                            }}>
                                                <Text style={{ fontSize: 18, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.PRIMARY }}>
                                                    {(p.name || 'D').charAt(0).toUpperCase()}
                                                </Text>
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={{ fontSize: 16, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.SLATE_900 }} numberOfLines={1}>
                                                    {p.name}
                                                </Text>
                                                <Text style={styles.ownerName}>Owner: {p.owner || p.name}</Text>
                                            </View>
                                        </View>

                                        <View style={{ alignItems: 'flex-end', gap: 4 }}>
                                            <View style={{ backgroundColor: COLORS.GREEN_50, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.GREEN_200 }}>
                                                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.GREEN_500, marginRight: 4 }} />
                                                <Text style={{ fontSize: 10, color: COLORS.GREEN_600, fontFamily: FONT_FAMILY_SEMIBOLD }}>Active</Text>
                                            </View>
                                            {distance && (
                                                <View style={{ backgroundColor: COLORS.PURPLE_100, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: COLORS.VIOLET_200 }}>
                                                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={10} height={10} />
                                                    <Text style={{ fontSize: 10, color: COLORS.PURPLE_700, fontFamily: FONT_FAMILY_SEMIBOLD, marginLeft: 3 }}>{distance} km away</Text>
                                                </View>
                                            )}
                                        </View>
                                    </View>

                                    <View style={{ backgroundColor: COLORS.SLATE_50, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: COLORS.BORDER_LIGHT, marginBottom: 12, gap: 8 }}>
                                        <View style={styles.infoRow}>
                                            <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: COLORS.INDIGO_50, justifyContent: 'center', alignItems: 'center', marginRight: 8 }}>
                                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PRIMARY)} width={13} height={13} />
                                            </View>
                                            <Text style={styles.infoText} numberOfLines={2}>{p.serviceAreas || p.address}</Text>
                                        </View>

                                        <View style={styles.infoRow}>
                                            <View style={{ width: 26, height: 26, borderRadius: 8, backgroundColor: COLORS.GREEN_50, justifyContent: 'center', alignItems: 'center', marginRight: 8 }}>
                                                <SvgXml xml={SVG_ICON.Call_Icon(COLORS.GREEN_600)} width={13} height={13} />
                                            </View>
                                            <Text style={styles.infoText}>{p.mobile}</Text>
                                        </View>

                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2, paddingTop: 6, borderTopWidth: 1, borderTopColor: COLORS.BORDER_LIGHT }}>
                                            <Text style={styles.statText}>{p.ordersCompleted || '0'} orders completed</Text>
                                        </View>
                                    </View>

                                    {p.services && p.services.length > 0 && (
                                        <View style={{ marginBottom: 12 }}>
                                            <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.SLATE_600, marginBottom: 4 }}>Services Offered:</Text>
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
                                                    <Text style={[styles.serviceTagText, { alignSelf: 'center', color: COLORS.SLATE_500 }]}>+{p.services.length - 3} more</Text>
                                                )}
                                            </View>
                                        </View>
                                    )}

                                    <GradientButton
                                        title="Book Service"
                                        onPress={() => navigation.navigate('ProviderDetail', { providerId: p._id })}
                                        gradientColors={[COLORS.PRIMARY, COLORS.VIOLET_600]}
                                        rightIcon={SVG_ICON.arrow_Right(COLORS.WHITE)}
                                    />
                                </TouchableOpacity>
                            );
                        })
                    ) : (
                        <View style={{ padding: 20, alignItems: 'center', backgroundColor: COLORS.WHITE, borderRadius: 12 }}>
                            <Text style={[styles.emptyText, { textAlign: 'center', fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_700 }]}>
                                {userCoords && typeof maxDistance === 'number'
                                    ? `No dhobis found within ${maxDistance}km radius in ${userCity || 'your area'}.`
                                    : 'No laundry partners found.'
                                }
                            </Text>
                            {userCoords && typeof maxDistance === 'number' ? (
                                <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, textAlign: 'center', marginTop: 4 }}>
                                    Select 'All' in radius dropdown to view all dhobis across all cities.
                                </Text>
                            ) : null}
                            {userCoords ? (
                                <TouchableOpacity style={{ marginTop: 10, backgroundColor: COLORS.PURPLE_100, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18 }} onPress={handleClearLocation}>
                                    <Text style={{ color: COLORS.PURPLE_600, fontFamily: FONT_FAMILY_SEMIBOLD, fontSize: 11 }}>View All Dhobis</Text>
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
            {type === 'rider' ? renderRiderDashboard() : type === 'dhobi' ? renderDhobiDashboard() : renderCustomerDashboard()}
        </SafeAreaView>
    );
};

export default DashBoardScreen;