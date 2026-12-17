import React, { useCallback, useEffect, useState, useMemo } from "react";
import { OrdersScreenProps } from "../../../../navigations/types";
import { ActivityIndicator, FlatList, Platform, RefreshControl, SafeAreaView, ScrollView, StatusBar, Text, TextInput, TouchableOpacity, View } from "react-native";
import styles from "./styles";
import { SvgXml } from "react-native-svg";
import { SVG_ICON } from "../../../../assets/Svg/svgIcon";
import COLORS, { FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from "../../../../utils/constant";
import { orderService } from "../../../../services/orderService";
import { useSelector } from "react-redux";
import { RootState } from "../../../../redux/store";
import Header from "../../../../components/Header";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused } from "@react-navigation/native";
import { riderService } from "../../../../services/riderService";
import { Order, RiderTask } from "../../../../types";
import moment from "moment";
import NoConnectionView from "../../../../components/NoConnectionView";
import useNetworkStatus from "../../../../hooks/useNetworkStatus";
import { showToastError, showToastSuccess, showToastWarning } from "../../../../utils/toast";
import RiderTaskCard, { getNextRiderStatus, classifyRiderTask, sortRiderTasks } from "../../../../components/RiderTaskCard";
import { socketService } from "../../../../services/socketService";
import { getOrderTotalAmount, enrichOrdersListWithPrices } from "../../../../utils/priceHelper";
import { getOrderStatusColor, getPaymentStatusColor } from "../../../../utils/statusColors";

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
    const [searchQuery, setSearchQuery] = useState('');

    const [riderTasks, setRiderTasks] = useState<RiderTask[]>([]);
    const [riderTabFilter, setRiderTabFilter] = useState<'all' | 'pending' | 'active' | 'completed' | 'declined'>('all');
    const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

    const [dateFilter, setDateFilter] = useState<DateFilterType>('all');
    const [statusFilter, setStatusFilter] = useState<StatusFilterType>('all');
    const [showDateDropdown, setShowDateDropdown] = useState(false);
    const [showStatusDropdown, setShowStatusDropdown] = useState(false);

    const dateOptions: { id: DateFilterType; label: string }[] = useMemo(() => [
        { id: 'all', label: 'All Time' },
        { id: 'today', label: 'Today' },
        { id: 'week', label: 'This Week' },
        { id: 'month', label: 'This Month' },
        { id: 'last_month', label: 'Last Month' },
    ], []);

    const statusOptions: { id: StatusFilterType; label: string }[] = useMemo(() => [
        { id: 'all', label: 'All Status' },
        { id: 'pending', label: 'Pending' },
        { id: 'ready', label: 'Ready' },
        { id: 'completed', label: 'Completed' },
        { id: 'cancelled', label: 'Cancelled' },
    ], []);

    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasError, setHasError] = useState(false);
    const [totalCount, setTotalCount] = useState<number | null>(null);

    const [riderPage, setRiderPage] = useState(1);
    const [hasMoreRider, setHasMoreRider] = useState(true);
    const [loadingMoreRider, setLoadingMoreRider] = useState(false);
    const [riderTotalCount, setRiderTotalCount] = useState<number | null>(null);

    const fetchRiderTasks = useCallback(async (pageNum = 1, isRefresh = false) => {
        try {
            if (pageNum === 1) {
                setLoading(true);
            } else {
                setLoadingMoreRider(true);
            }
            setHasError(false);
            // Guide Sections 5.1 & 22.1: Fetch unfiltered tasks so `arrived` is never omitted by backend filter,
            // then derive tab groups locally.
            const res = await riderService.getTasks(undefined, { page: pageNum, limit: 20, pageSize: 20 });
            const resAny = res as any;
            const taskList = Array.isArray(resAny?.data)
                ? resAny.data
                : Array.isArray(resAny?.tasks)
                    ? resAny.tasks
                    : Array.isArray(resAny?.data?.tasks)
                        ? resAny.data.tasks
                        : [];
            console.log("[RIDER TASKS FETCH] Received tasks count:", taskList.length);

            if (pageNum === 1 || isRefresh) {
                setRiderTasks(taskList);
            } else {
                setRiderTasks(prev => {
                    const existingKeys = new Set(prev.map(t => `${t.orderId}_${t.taskType}`));
                    const newItems = taskList.filter((t: any) => !existingKeys.has(`${t.orderId}_${t.taskType}`));
                    return [...prev, ...newItems];
                });
            }

            const pagination = resAny?.pagination || resAny?.data?.pagination;
            if (pagination?.totalItems !== undefined) {
                setRiderTotalCount(pagination.totalItems);
            } else if (pageNum === 1) {
                setRiderTotalCount(taskList.length);
            }

            const hasNext = pagination?.hasNextPage !== undefined
                ? Boolean(pagination.hasNextPage)
                : pagination?.totalPages !== undefined
                    ? (pageNum < pagination.totalPages)
                    : (taskList.length >= 20);

            setHasMoreRider(hasNext);
            setRiderPage(pageNum);
        } catch (err) {
            console.error("[RIDER TASKS FETCH ERROR]", err);
            setHasError(true);
        } finally {
            setLoading(false);
            setRefreshing(false);
            setLoadingMoreRider(false);
        }
    }, []);

    const fetchOrders = useCallback(async (pageNum = 1, isRefresh = false) => {
        try {
            setHasError(false);
            const currentRole = user?.role || type;
            if (currentRole === 'rider') {
                return fetchRiderTasks(1, isRefresh);
            }

            if (pageNum === 1) {
                setLoading(true);
            } else {
                setLoadingMore(true);
            }

            let response;
            const targetUserId = currentRole === 'dhobi'
                ? (user?.mainUserId || user?._id || '')
                : (user?._id || user?.mainUserId || '');

            const params: any = { page: pageNum, limit: 10 };

            if (searchQuery.trim()) {
                params.search = searchQuery.trim();
            }
            if (statusFilter !== 'all') {
                params.status = statusFilter;
            }
            if (dateFilter !== 'all') {
                if (dateFilter === 'today') {
                    params.startDate = moment().startOf('day').toISOString();
                    params.endDate = moment().endOf('day').toISOString();
                } else if (dateFilter === 'week') {
                    params.startDate = moment().startOf('isoWeek').toISOString();
                    params.endDate = moment().endOf('isoWeek').toISOString();
                } else if (dateFilter === 'month') {
                    params.startDate = moment().startOf('month').toISOString();
                    params.endDate = moment().endOf('month').toISOString();
                } else if (dateFilter === 'last_month') {
                    params.startDate = moment().subtract(1, 'month').startOf('month').toISOString();
                    params.endDate = moment().subtract(1, 'month').endOf('month').toISOString();
                }
            }

            console.log("[ORDERS SCREEN] Calling searchOrders with params:", JSON.stringify(params, null, 2));

            try {
                response = await orderService.searchOrders(params);
                console.log("[ORDERS SCREEN] searchOrders response received, items count:", Array.isArray(response?.data) ? response.data.length : Array.isArray((response as any)?.data?.orders) ? (response as any).data.orders.length : 0);
            } catch (searchErr) {
                console.log("[ORDERS SCREEN] searchOrders API fallback to legacy endpoints", searchErr);
                if (currentRole === 'dhobi') {
                    response = await orderService.getDhobiOrders(targetUserId, params);
                } else {
                    response = await orderService.getUserOrders(targetUserId, params);
                }
            }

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

            const enrichedList = await enrichOrdersListWithPrices(fetchedList, currentRole);

            if (pageNum === 1 || isRefresh) {
                setOrders(enrichedList);
            } else {
                setOrders(prev => [...prev, ...enrichedList]);
            }

            const pagination = resAny?.data?.pagination || resAny?.pagination;
            if (pagination?.totalItems !== undefined) {
                setTotalCount(pagination.totalItems);
            } else if (pageNum === 1) {
                setTotalCount(fetchedList.length);
            }

            const hasNext = pagination
                ? (pagination.page < pagination.totalPages)
                : (fetchedList.length >= 10);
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
    }, [type, user?._id, user?.mainUserId, user?.role, fetchRiderTasks, searchQuery, statusFilter, dateFilter]);

    const handleRefreshOrders = useCallback(() => fetchOrders(1, true), [fetchOrders]);
    const { isOffline } = useNetworkStatus(handleRefreshOrders);

    useEffect(() => {
        if (isFocused) {
            StatusBar.setBarStyle('dark-content');
            StatusBar.setBackgroundColor('transparent');
            StatusBar.setTranslucent(true);
        }
    }, [isFocused]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (isFocused && (user?.role || type) !== 'rider') {
                console.log("[ORDERS SCREEN] Search/Filter trigger running. searchQuery:", searchQuery, "| statusFilter:", statusFilter, "| dateFilter:", dateFilter);
                fetchOrders(1, true);
            }
        }, 350);
        return () => clearTimeout(timer);
    }, [searchQuery, statusFilter, dateFilter, isFocused, type, user?.role, fetchOrders]);

    useEffect(() => {
        if (isFocused && (user?.role || type) === 'rider') {
            console.log("[ORDERS SCREEN] Rider focus changed. Fetching unfiltered rider tasks...");
            fetchRiderTasks(1, true);
        }
    }, [isFocused, user?.role, type, fetchRiderTasks]);

    useEffect(() => {
        if (!isFocused || (user?.role || type) !== 'rider') return;
        const unsubscribe = socketService.onNotification(() => {
            fetchRiderTasks(1, true);
        });
        return unsubscribe;
    }, [isFocused, user?.role, type, fetchRiderTasks]);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        const currentRole = user?.role || type;
        if (currentRole === 'rider') {
            fetchRiderTasks(1, true);
        } else {
            fetchOrders(1, true);
        }
    }, [fetchOrders, fetchRiderTasks, type, user?.role]);

    const handleLoadMore = useCallback(() => {
        if (!loading && !loadingMore && hasMore) {
            fetchOrders(page + 1);
        }
    }, [loading, loadingMore, hasMore, page, fetchOrders]);

    const handleLoadMoreRider = useCallback(() => {
        if (!loading && !loadingMoreRider && hasMoreRider) {
            fetchRiderTasks(riderPage + 1);
        }
    }, [loading, loadingMoreRider, hasMoreRider, riderPage, fetchRiderTasks]);

    const filteredOrders = useMemo(() => {
        return orders.filter((item) => {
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

    const renderOrderItem = useCallback(({ item }: { item: Order }) => {
        const orderColor = getOrderStatusColor(item.status);
        const paymentColor = getPaymentStatusColor(item.paymentStatus);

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
                    <View style={[styles.statusBadge, { backgroundColor: orderColor.background, borderColor: orderColor.border || orderColor.background, borderWidth: 1 }]}>
                        <Text style={[styles.statusText, { color: orderColor.text }]}>{item.status?.toUpperCase()}</Text>
                    </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.orderDetailsRow}>
                    <Text style={styles.detailLabel}>{type === 'dhobi' ? 'Customer:' : 'Service Partner:'}</Text>
                    <Text style={styles.detailValue}>
                        {(type === 'dhobi' ? (item.userId as any)?.name : (item.providerId as any)?.name) || 'N/A'}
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

                {item.deliveryNotes ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FAF5FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginTop: 6, borderWidth: 1, borderColor: '#E9D5FF' }}>
                        <SvgXml xml={SVG_ICON.Document_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: '#475569', marginLeft: 6, flex: 1 }} numberOfLines={1}>
                            Note: "{item.deliveryNotes}"
                        </Text>
                    </View>
                ) : null}


                <View style={styles.orderFooter}>
                    <View>
                        <Text style={styles.detailLabel}>Amount</Text>
                        <Text style={styles.detailValueAmount}>₹{getOrderTotalAmount(item, user?.role || type)}</Text>
                    </View>

                    <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.detailLabel}>Payment Status</Text>
                        <Text style={[styles.paymentStatus, { color: paymentColor.text }]}>
                            {item.paymentStatus?.toUpperCase()}
                        </Text>
                    </View>
                </View>

                {type !== 'dhobi' && user?.role !== 'rider' && !['completed', 'paid'].includes((item.paymentStatus || '').toLowerCase()) && item.status !== 'cancelled' && (
                    <TouchableOpacity
                        style={{
                            marginTop: 10,
                            backgroundColor: COLORS.SUCCESS,
                            paddingVertical: 8,
                            paddingHorizontal: 12,
                            borderRadius: 8,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                        onPress={(e) => {
                            e.stopPropagation();
                            navigation.navigate('OrderDetails', { orderId: item._id, initialOrder: item });
                        }}
                        activeOpacity={0.8}
                    >
                        <Text style={{ color: COLORS.WHITE, fontFamily: FONT_FAMILY_SEMIBOLD, fontSize: 12 }}>
                            Proceed to Payment (₹{getOrderTotalAmount(item, user?.role || type)})
                        </Text>
                    </TouchableOpacity>
                )}
            </TouchableOpacity>
        );
    }, [navigation, type, user?.role]);

    const handleRespondTask = useCallback(async (task: RiderTask, resp: 'accepted' | 'declined') => {
        try {
            setActionLoadingId(task.orderId + task.taskType);
            const res = await riderService.respondTask(task.orderId, task.taskType, resp);
            showToastSuccess(`Task ${resp}`, res.message || `Task ${resp} successfully`);
            fetchRiderTasks(1, true);
        } catch (err: any) {
            console.error('[RespondTask] error:', err);
            const msg = err?.response?.data?.message || 'Failed to respond to task';
            showToastError('Task Error', msg);
        } finally {
            setActionLoadingId(null);
        }
    }, [fetchRiderTasks]);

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
            fetchRiderTasks(1, true);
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
            fetchRiderTasks(1, true);
        } catch (err: any) {
            console.error('[UpdateTripStatus] error:', err);
            const msg = err?.response?.data?.message || 'Failed to update trip status';
            const isAlreadyDone = msg.toLowerCase().includes('already complete');
            showToastError(
                isAlreadyDone ? 'Task Leg Completed' : 'Update Failed',
                isAlreadyDone ? 'This task leg is already marked complete.' : msg
            );
            fetchRiderTasks(1, true);
        } finally {
            setActionLoadingId(null);
        }
    }, [actionLoadingId, fetchRiderTasks]);

    const riderTaskCounts = useMemo(() => {
        let pending = 0;
        let active = 0;
        let completed = 0;
        let declined = 0;
        riderTasks.forEach((t) => {
            const bucket = classifyRiderTask(t);
            if (bucket === 'pending') pending += 1;
            else if (bucket === 'active') active += 1;
            else if (bucket === 'completed') completed += 1;
            else if (bucket === 'declined') declined += 1;
        });
        return {
            all: riderTasks.length,
            pending,
            active,
            completed,
            declined,
        };
    }, [riderTasks]);

    const filteredRiderTasks = useMemo(() => {
        const sorted = sortRiderTasks(riderTasks);
        if (riderTabFilter === 'all') return sorted;
        return sorted.filter((task) => classifyRiderTask(task) === riderTabFilter);
    }, [riderTasks, riderTabFilter]);

    const renderRiderTaskItem = useCallback(({ item }: { item: RiderTask }) => (
        <RiderTaskCard
            task={item}
            onRespond={handleRespondTask}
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
    ), [handleRespondTask, handleAdvanceRiderStatus, actionLoadingId, navigation]);

    const renderRiderTasksView = () => (
        <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 50 : 20) }]}>
            <Header
                title="Rider Orders"
                subtitle={`${riderTaskCounts.pending + riderTaskCounts.active} active · ${riderTotalCount !== null ? riderTotalCount : riderTasks.length} total legs`}
                isRightIcon
                rightIconSource={SVG_ICON.Refresh_Icon(COLORS.BLACK)}
                onRightPress={onRefresh}
            />

            <View style={{ backgroundColor: COLORS.WHITE, borderBottomWidth: 1, borderBottomColor: COLORS.BORDER_LIGHT }}>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 10, gap: 8 }}
                >
                    {([
                        { key: 'all', label: 'All' },
                        { key: 'pending', label: 'Pending' },
                        { key: 'active', label: 'Active' },
                        { key: 'completed', label: 'Completed' },
                        { key: 'declined', label: 'Closed' },
                    ] as const).map(({ key: st, label }) => {
                        const isSel = riderTabFilter === st;
                        const count = riderTaskCounts[st];
                        return (
                            <TouchableOpacity
                                key={st}
                                style={{
                                    paddingHorizontal: 12,
                                    paddingVertical: 6,
                                    borderRadius: 18,
                                    backgroundColor: isSel ? COLORS.PURPLE_600 : COLORS.SLATE_100,
                                    borderWidth: 1,
                                    borderColor: isSel ? COLORS.PURPLE_600 : COLORS.BORDER_LIGHT,
                                }}
                                onPress={() => setRiderTabFilter(st)}
                                activeOpacity={0.7}
                            >
                                <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: isSel ? COLORS.WHITE : COLORS.SLATE_600 }}>
                                    {label} ({count})
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </View>

            {loading && !refreshing ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
                    <Text style={styles.loadingText}>Fetching tasks...</Text>
                </View>
            ) : filteredRiderTasks.length === 0 ? (
                <View style={styles.emptyListContainer}>
                    <SvgXml xml={SVG_ICON.Bike_Icon(COLORS.GRAY_300)} width={80} height={80} />
                    <Text style={styles.emptyListText}>No tasks found in this section.</Text>
                </View>
            ) : (
                <FlatList
                    data={filteredRiderTasks}
                    keyExtractor={(item, index) => `${item.orderId}_${item.taskType}_${index}`}
                    contentContainerStyle={[styles.listContent, { paddingBottom: 100 }]}
                    showsVerticalScrollIndicator={false}
                    onEndReached={handleLoadMoreRider}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={
                        loadingMoreRider ? (
                            <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                                <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                                <Text style={{ fontSize: 12, color: COLORS.GRAY_500, marginTop: 6, fontFamily: FONT_FAMILY_SEMIBOLD }}>Loading more tasks...</Text>
                            </View>
                        ) : null
                    }
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.PURPLE_600]} />}
                    renderItem={renderRiderTaskItem}
                />
            )}
        </SafeAreaView>
    );

    if (type === 'rider' || user?.role === 'rider') {
        return renderRiderTasksView();
    }

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 50 : 20) }]}>
            <Header
                title={type === 'dhobi' ? 'Service Orders' : 'My Laundry Orders'}
                isRightIcon
                rightIconSource={SVG_ICON.Refresh_Icon(COLORS.BLACK)}
                onRightPress={onRefresh}
            />

            <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, backgroundColor: COLORS.WHITE }}>
                <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: COLORS.GRAY_50,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    borderWidth: 1,
                    borderColor: COLORS.GRAY_200,
                    height: 42,
                }}>
                    <SvgXml xml={SVG_ICON.Search_Icon(COLORS.GRAY_500)} width={16} height={16} style={{ marginRight: 8 }} />
                    <TextInput
                        style={{
                            flex: 1,
                            fontSize: 13,
                            fontFamily: FONT_FAMILY_MEDIUM,
                            color: COLORS.BLACK,
                            paddingVertical: 0,
                        }}
                        placeholder="Search by order ID, name, mobile..."
                        placeholderTextColor={COLORS.GRAY_400}
                        value={searchQuery}
                        onChangeText={(text) => setSearchQuery(text.replace(/^\s+/, ''))}
                        onSubmitEditing={() => fetchOrders(1, true)}
                        returnKeyType="search"
                        maxLength={60}
                        clearButtonMode="while-editing"
                    />
                </View>
            </View>

            <View style={styles.filterRowContainer}>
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
                    {type === 'dhobi' ? 'Active Jobs' : 'Your Orders'}: {loading ? '...' : (totalCount !== null ? totalCount : filteredOrders.length)}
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