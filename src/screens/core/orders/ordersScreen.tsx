import React, { useCallback, useEffect, useState, useMemo } from "react";
import { OrdersScreenProps } from "../../../navigations/types";
import { ActivityIndicator, FlatList, Platform, RefreshControl, SafeAreaView, StatusBar, Text, TouchableOpacity, View } from "react-native";
import styles from "./style";
import { SvgXml } from "react-native-svg";
import { SVG_ICON } from "../../../assets/Svg/svgIcon";
import COLORS, { FONT_FAMILY_SEMIBOLD } from "../../../utils/constant";
import { orderService } from "../../../services/orderService";
import { useSelector } from "react-redux";
import { RootState } from "../../../redux/store";
import Header from "../../../components/Header";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused } from "@react-navigation/native";
import { Order } from "../../../types";
import moment from "moment";
import NoConnectionView from "../../../components/NoConnectionView";
import useNetworkStatus from "../../../hooks/useNetworkStatus";

type DateFilterType = 'all' | 'today' | 'week' | 'month' | 'last_month';
type StatusFilterType = 'all' | 'pending' | 'ready' | 'completed' | 'cancelled';

const OrdersScreen: React.FC<OrdersScreenProps> = ({ route, navigation }) => {
    const { type } = route.params;
    const isFocused = useIsFocused();
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);

    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Filter states
    const [dateFilter, setDateFilter] = useState<DateFilterType>('all');
    const [statusFilter, setStatusFilter] = useState<StatusFilterType>('all');
    const [showDateDropdown, setShowDateDropdown] = useState(false);
    const [showStatusDropdown, setShowStatusDropdown] = useState(false);

    const dateOptions: { id: DateFilterType; label: string }[] = [
        { id: 'all', label: 'All Time' },
        { id: 'today', label: 'Today' },
        { id: 'week', label: 'This Week' },
        { id: 'month', label: 'This Month' },
        { id: 'last_month', label: 'Last Month' },
    ];

    const statusOptions: { id: StatusFilterType; label: string }[] = [
        { id: 'all', label: 'All Status' },
        { id: 'pending', label: 'Pending' },
        { id: 'ready', label: 'Ready' },
        { id: 'completed', label: 'Completed' },
        { id: 'cancelled', label: 'Cancelled' },
    ];

    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasError, setHasError] = useState(false);

    const fetchOrders = useCallback(async (pageNum = 1, isRefresh = false) => {
        try {
            setHasError(false);
            if (pageNum === 1) {
                setLoading(true);
            } else {
                setLoadingMore(true);
            }

            let response;
            const currentRole = user?.role || type;
            const targetUserId = currentRole === 'dhobi'
                ? (user?.mainUserId || user?._id || '')
                : (user?._id || user?.mainUserId || '');

            console.log(`[ORDERS SCREEN] Fetching orders page ${pageNum} limit 10 | Role: ${currentRole} | User ID: ${targetUserId}`);

            const params = { page: pageNum, limit: 10 };

            if (currentRole === 'dhobi') {
                response = await orderService.getDhobiOrders(targetUserId, params);
            } else {
                response = await orderService.getUserOrders(targetUserId, params);
            }

            console.log(`[ORDERS SCREEN] Raw API Response page ${pageNum}:`, response);

            const resAny = response as any;
            const fetchedList = Array.isArray(resAny)
                ? resAny
                : Array.isArray(resAny?.data)
                    ? resAny.data
                    : Array.isArray(resAny?.orders)
                        ? resAny.orders
                        : Array.isArray(resAny?.data?.orders)
                            ? resAny.data.orders
                            : [];

            console.log(`[ORDERS SCREEN] Page ${pageNum} parsed items count: ${fetchedList.length}`);

            if (pageNum === 1 || isRefresh) {
                setOrders(fetchedList);
            } else {
                setOrders(prev => [...prev, ...fetchedList]);
            }

            const hasNext = resAny?.pagination?.hasNextPage ?? (fetchedList.length >= 10);
            setHasMore(hasNext);
            setPage(pageNum);
        } catch (error) {
            console.error("[ORDERS SCREEN] Fetch orders error:", error);
            setHasError(true);
        } finally {
            setLoading(false);
            setRefreshing(false);
            setLoadingMore(false);
        }
    }, [type, user?._id, user?.mainUserId, user?.role]);

    const handleRefreshOrders = useCallback(() => fetchOrders(1, true), [fetchOrders]);
    const { isOffline } = useNetworkStatus(handleRefreshOrders);

    useEffect(() => {
        if (isFocused) {
            StatusBar.setBarStyle('dark-content');
            StatusBar.setBackgroundColor('transparent');
            StatusBar.setTranslucent(true);
            fetchOrders(1, true);
        }
    }, [isFocused, fetchOrders]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchOrders(1, true);
    };

    const handleLoadMore = () => {
        if (!loading && !loadingMore && hasMore) {
            fetchOrders(page + 1);
        }
    };

    const filteredOrders = useMemo(() => {
        return orders.filter((item) => {
            // 1. Date Filter
            if (dateFilter !== 'all' && item.createdAt) {
                const orderMoment = moment(item.createdAt);
                if (dateFilter === 'today') {
                    if (!orderMoment.isSame(moment(), 'day')) return false;
                } else if (dateFilter === 'week') {
                    if (!orderMoment.isSame(moment(), 'isoWeek')) return false;
                } else if (dateFilter === 'month') {
                    if (!orderMoment.isSame(moment(), 'month')) return false;
                } else if (dateFilter === 'last_month') {
                    if (!orderMoment.isSame(moment().subtract(1, 'month'), 'month')) return false;
                }
            }

            // 2. Status Filter
            if (statusFilter !== 'all') {
                const s = item.status ? String(item.status).toLowerCase().trim() : '';
                if (statusFilter === 'pending') {
                    if (s !== 'pending') return false;
                } else if (statusFilter === 'ready') {
                    if (s !== 'ready') return false;
                } else if (statusFilter === 'completed') {
                    if (!['completed', 'delivered'].includes(s)) return false;
                } else if (statusFilter === 'cancelled') {
                    if (!['cancelled', 'rejected'].includes(s)) return false;
                }
            }

            return true;
        });
    }, [orders, dateFilter, statusFilter]);

    const isFiltered = dateFilter !== 'all' || statusFilter !== 'all';

    const renderOrderItem = ({ item }: { item: Order }) => {
        const statusColors: Record<string, string> = {
            'pending': COLORS.AMBER_500,
            'accepted': COLORS.BLUE_500,
            'in_progress': COLORS.BLUE_600,
            'ready': COLORS.PURPLE_500,
            'delivered': COLORS.GREEN_500,
            'completed': COLORS.GREEN_600,
            'cancelled': COLORS.RED,
        };

        const displayDate = item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }) : 'N/A';

        return (
            <TouchableOpacity
                style={styles.orderCard}
                activeOpacity={0.7}
                onPress={() => {
                    navigation.navigate('OrderDetails', { orderId: item._id, initialOrder: item });
                }}
            >
                <View style={styles.orderHeader}>
                    <View>
                        <Text style={styles.orderId}>{item.orderId || `#${item._id?.slice(-8).toUpperCase()}`}</Text>
                        <Text style={styles.orderDate}>{displayDate}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: statusColors[item.status] || COLORS.GRAY_400 }]}>
                        <Text style={styles.statusText}>{item.status?.toUpperCase()}</Text>
                    </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.orderDetailsRow}>
                    <Text style={styles.detailLabel}>{type === 'dhobi' ? 'Customer:' : 'Service Partner:'}</Text>
                    <Text style={styles.detailValue}>
                        {type === 'dhobi' ? (item.userId as any)?.name : (item.providerId as any)?.name || 'N/A'}
                    </Text>
                </View>

                <View style={styles.orderDetailsRow}>
                    <Text style={styles.detailLabel}>Services:</Text>
                    <Text style={styles.detailValue}>
                        {item.services?.map((s: any) => s.name).join(', ') || 'Laundry'} ({item.services?.length || 0})
                    </Text>
                </View>

                <View style={[styles.orderDetailsRow, { flexDirection: 'column', alignItems: 'flex-start' }]}>
                    <Text style={styles.detailLabel}>Pickup From:</Text>
                    <Text style={[styles.detailValue, { textAlign: 'left', marginTop: 2 }]}>{item.pickupAddress}</Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.orderFooter}>
                    <View>
                        <Text style={styles.detailLabel}>Amount Paid</Text>
                        <Text style={styles.detailValueAmount}>₹{item.amount}</Text>
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.detailLabel}>Payment Status</Text>
                        <Text style={[styles.paymentStatus, { color: item.paymentStatus === 'completed' ? COLORS.GREEN_600 : COLORS.PURPLE_600 }]}>
                            {item.paymentStatus?.toUpperCase()}
                        </Text>
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 50 : 20) }]}>
            <Header
                title={type === 'dhobi' ? 'Service Orders' : 'My Laundry Orders'}
                isRightIcon
                rightIconSource={SVG_ICON.Refresh_Icon(COLORS.BLACK)}
                onRightPress={onRefresh}
            />

            {/* Dropdown Filter Bar */}
            <View style={styles.filterRowContainer}>
                {/* Date Dropdown */}
                <View style={[styles.dropdownWrapper, { marginRight: 6 }]}>
                    <TouchableOpacity
                        style={styles.dropdownBtn}
                        activeOpacity={0.8}
                        onPress={() => {
                            setShowDateDropdown(!showDateDropdown);
                            setShowStatusDropdown(false);
                        }}
                    >
                        <SvgXml xml={SVG_ICON.clock_Icon(COLORS.PURPLE_600)} width={14} height={14} />
                        <Text style={styles.dropdownBtnText} numberOfLines={1}>
                            {dateOptions.find(o => o.id === dateFilter)?.label}
                        </Text>
                        <SvgXml
                            xml={SVG_ICON.arrow_Right(COLORS.GRAY_500)}
                            width={12}
                            height={12}
                            style={{ transform: [{ rotate: showDateDropdown ? '270deg' : '90deg' }] }}
                        />
                    </TouchableOpacity>

                    {showDateDropdown && (
                        <View style={styles.dropdownMenu}>
                            {dateOptions.map((opt) => (
                                <TouchableOpacity
                                    key={opt.id}
                                    style={styles.dropdownItem}
                                    onPress={() => {
                                        setDateFilter(opt.id);
                                        setShowDateDropdown(false);
                                    }}
                                >
                                    <Text style={[styles.dropdownItemText, dateFilter === opt.id && styles.activeDropdownItemText]}>
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}
                </View>

                {/* Status Dropdown */}
                <View style={[styles.dropdownWrapper, { marginLeft: 6 }]}>
                    <TouchableOpacity
                        style={styles.dropdownBtn}
                        activeOpacity={0.8}
                        onPress={() => {
                            setShowStatusDropdown(!showStatusDropdown);
                            setShowDateDropdown(false);
                        }}
                    >
                        <SvgXml xml={SVG_ICON.Check_Circle(COLORS.BLUE_600)} width={14} height={14} />
                        <Text style={styles.dropdownBtnText} numberOfLines={1}>
                            {statusOptions.find(o => o.id === statusFilter)?.label}
                        </Text>
                        <SvgXml
                            xml={SVG_ICON.arrow_Right(COLORS.GRAY_500)}
                            width={12}
                            height={12}
                            style={{ transform: [{ rotate: showStatusDropdown ? '270deg' : '90deg' }] }}
                        />
                    </TouchableOpacity>

                    {showStatusDropdown && (
                        <View style={styles.dropdownMenu}>
                            {statusOptions.map((opt) => (
                                <TouchableOpacity
                                    key={opt.id}
                                    style={styles.dropdownItem}
                                    onPress={() => {
                                        setStatusFilter(opt.id);
                                        setShowStatusDropdown(false);
                                    }}
                                >
                                    <Text style={[styles.dropdownItemText, statusFilter === opt.id && styles.activeDropdownItemText]}>
                                        {opt.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}
                </View>
            </View>

            <View style={styles.ordersSummary}>
                <Text style={styles.totalOrdersText}>
                    {type === 'dhobi' ? 'Active Jobs' : 'Your Orders'}: {loading ? '...' : filteredOrders.length}
                </Text>
                {isFiltered && (
                    <TouchableOpacity
                        onPress={() => {
                            setDateFilter('all');
                            setStatusFilter('all');
                        }}
                    >
                        <Text style={{ fontSize: 13, color: COLORS.PURPLE_600, fontFamily: FONT_FAMILY_SEMIBOLD }}>
                            Reset Filters
                        </Text>
                    </TouchableOpacity>
                )}
            </View>

            {isOffline ? (
                <NoConnectionView onRetry={handleRefreshOrders} style={{ flex: 1, paddingVertical: 40 }} />
            ) : hasError && !filteredOrders.length ? (
                <NoConnectionView
                    title="Failed to load orders"
                    subtitle="Something went wrong while fetching your orders. Please try again."
                    onRetry={handleRefreshOrders}
                    style={{ flex: 1, paddingVertical: 40 }}
                />
            ) : loading && !refreshing ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={COLORS.PRIMARY} />
                    <Text style={styles.loadingText}>Fetching orders...</Text>
                </View>
            ) : filteredOrders.length === 0 ? (
                <View style={styles.emptyListContainer}>
                    <SvgXml xml={SVG_ICON.Orders_Icon(COLORS.GRAY_300)} width={80} height={80} />
                    <Text style={styles.emptyListText}>
                        {orders.length === 0 ? "No orders found yet." : "No orders match selected filters."}
                    </Text>
                    {isFiltered && (
                        <TouchableOpacity
                            style={{ marginTop: 12, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: COLORS.PURPLE_50, borderRadius: 12 }}
                            onPress={() => {
                                setDateFilter('all');
                                setStatusFilter('all');
                            }}
                        >
                            <Text style={{ color: COLORS.PURPLE_600, fontFamily: FONT_FAMILY_SEMIBOLD }}>
                                Reset Filters
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
            ) : (
                <FlatList
                    data={filteredOrders}
                    keyExtractor={(item) => item._id}
                    renderItem={renderOrderItem}
                    contentContainerStyle={[styles.listContent, { paddingBottom: 100 }]}
                    showsVerticalScrollIndicator={false}
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={
                        loadingMore ? (
                            <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                                <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                                <Text style={{ fontSize: 12, color: COLORS.GRAY_500, marginTop: 6, fontFamily: FONT_FAMILY_SEMIBOLD }}>Loading more orders...</Text>
                            </View>
                        ) : null
                    }
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            colors={[COLORS.PRIMARY]}
                        />
                    }
                />
            )}
        </SafeAreaView>
    );
};

export default OrdersScreen;