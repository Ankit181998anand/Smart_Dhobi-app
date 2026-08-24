import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    RefreshControl,
    Alert,
    StatusBar,
    Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { notificationService, NotificationItem } from '../../../services/notificationService';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import Header from '../../../components/Header';
import { showMessage } from 'react-native-flash-message';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const NotificationScreen = () => {
    const navigation = useNavigation<NavigationProp>();
    const insets = useSafeAreaInsets();

    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);

    const [page, setPage] = useState(1);
    const [hasNextPage, setHasNextPage] = useState(false);

    const fetchNotifications = useCallback(async (targetPage = 1, isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else if (targetPage === 1) {
                setIsLoading(true);
            } else {
                setLoadingMore(true);
            }

            const res = await notificationService.getNotifications(targetPage, 20);
            const list = res.data || res.notifications || [];

            if (targetPage === 1 || isRefresh) {
                setNotifications(list);
            } else {
                setNotifications(prev => {
                    const existingIds = new Set(prev.map(item => item._id));
                    const newItems = list.filter(item => !existingIds.has(item._id));
                    return [...prev, ...newItems];
                });
            }

            setPage(res.pagination?.page || targetPage);
            setHasNextPage(res.pagination?.hasNextPage ?? false);
        } catch (error) {
            console.error("Fetch notifications error:", error);
        } finally {
            setIsLoading(false);
            setRefreshing(false);
            setLoadingMore(false);
        }
    }, []);

    useEffect(() => {
        fetchNotifications(1);
    }, [fetchNotifications]);

    const onRefresh = () => {
        fetchNotifications(1, true);
    };

    const handleLoadMore = () => {
        if (!loadingMore && hasNextPage) {
            fetchNotifications(page + 1);
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await notificationService.markAllAsRead();
            setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
            showMessage({
                message: "All Marked as Read",
                type: "success",
                duration: 2000,
            });
        } catch (error) {
            Alert.alert("Error", "Failed to mark notifications as read.");
        }
    };

    const handleItemPress = async (item: NotificationItem) => {
        if (!item.isRead) {
            try {
                await notificationService.markAsRead(item._id);
                setNotifications(prev =>
                    prev.map(n => (n._id === item._id ? { ...n, isRead: true } : n))
                );
            } catch (err) {
                console.error("Mark read error:", err);
            }
        }

        // Extract order ID from top-level item.orderId (object or string), item.data, or regex in message
        let targetOrderId: string | undefined = undefined;

        if (item.orderId) {
            if (typeof item.orderId === 'object') {
                targetOrderId = item.orderId._id || item.orderId.id || item.orderId.orderId;
            } else if (typeof item.orderId === 'string') {
                targetOrderId = item.orderId;
            }
        }

        if (!targetOrderId && item.data) {
            if (typeof item.data.orderId === 'object') {
                targetOrderId = item.data.orderId._id || item.data.orderId.id || item.data.orderId.orderId;
            } else if (typeof item.data.orderId === 'string') {
                targetOrderId = item.data.orderId;
            } else if (typeof item.data.order === 'string') {
                targetOrderId = item.data.order;
            }
        }

        // Parse order code (e.g. #ORD-MSSINFSW-2BD2182C or ORD-12345) from message string if orderId is null
        if (!targetOrderId && item.message) {
            const match = item.message.match(/#?(ORD-[A-Z0-9-]+)/i);
            if (match && match[1]) {
                targetOrderId = match[1];
            }
        }

        if (targetOrderId) {
            navigation.navigate('OrderDetails', { orderId: targetOrderId });
            return;
        }

        // Fallback for order or general notifications
        if (item.type === 'order' || item.type === 'general' || item.message?.toLowerCase().includes('order') || item.message?.toLowerCase().includes('approved') || item.message?.toLowerCase().includes('account')) {
            try {
                const { store } = require('../../../redux/store');
                const state = store.getState();
                const role = state.auth?.user?.role;
                const mappedRole = role === 'user' ? 'customer' : 'dhobi';
                navigation.navigate('MainTabs', {
                    type: mappedRole,
                    screen: 'Dashboard',
                    params: { type: mappedRole }
                });
            } catch (navErr) {
                console.error("Navigation error for notification:", navErr);
            }
        }
    };

    const formatTime = (dateStr?: string) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return '';
        const now = new Date();
        const diffMs = now.getTime() - d.getTime();
        const diffMins = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays === 1) return 'Yesterday';
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    const unreadCount = notifications.filter(n => !n.isRead).length;

    const renderItem = ({ item }: { item: NotificationItem }) => {
        const displayTitle = item.title || (item.type === 'order' ? 'Order Update' : 'Notification');

        return (
            <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => handleItemPress(item)}
                style={[
                    styles.card,
                    !item.isRead && styles.unreadCard
                ]}
            >
                {/* Left Unread Indicator Dot & Icon */}
                <View style={styles.iconContainer}>
                    <View style={[
                        styles.iconCircle,
                        !item.isRead ? styles.unreadIconCircle : styles.readIconCircle
                    ]}>
                        <SvgXml
                            xml={SVG_ICON.Notification_Icon(!item.isRead ? COLORS.WHITE : COLORS.GRAY_500)}
                            width={18}
                            height={18}
                        />
                    </View>
                    {!item.isRead && <View style={styles.unreadDot} />}
                </View>

                {/* Notification Text Content */}
                <View style={styles.contentContainer}>
                    <View style={styles.cardHeader}>
                        <Text style={[styles.itemTitle, !item.isRead && styles.unreadTitle]} numberOfLines={1}>
                            {displayTitle}
                        </Text>
                        <Text style={styles.timeText}>{formatTime(item.createdAt)}</Text>
                    </View>
                    <Text style={styles.itemMessage} numberOfLines={2}>
                        {item.message}
                    </Text>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Platform.OS === 'android' ? insets.top : 0 }]}>
            <StatusBar barStyle="dark-content" />

            {/* Top Bar Header */}
            <Header
                title="Notifications"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
                rightSection={
                    unreadCount > 0 ? (
                        <TouchableOpacity onPress={handleMarkAllRead} style={styles.markAllBtn}>
                            <Text style={styles.markAllText}>Mark all read</Text>
                        </TouchableOpacity>
                    ) : undefined
                }
            />

            {isLoading && !refreshing && page === 1 ? (
                <View style={styles.loadingBox}>
                    <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
                </View>
            ) : (
                <FlatList
                    data={notifications}
                    keyExtractor={(item) => item._id}
                    renderItem={renderItem}
                    contentContainerStyle={styles.listContent}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.PURPLE_600]} />
                    }
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={
                        loadingMore ? (
                            <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                                <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                            </View>
                        ) : null
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <View style={styles.emptyIconCircle}>
                                <SvgXml xml={SVG_ICON.Notification_Icon(COLORS.PURPLE_600)} width={40} height={40} />
                            </View>
                            <Text style={styles.emptyTitle}>No Notifications</Text>
                            <Text style={styles.emptySubtitle}>You're all caught up! Updates regarding your orders and account will appear here.</Text>
                        </View>
                    }
                />
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.GRAY_50,
    },
    headerRightActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    markAllBtn: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        marginRight: 8,
        borderRadius: 12,
        backgroundColor: '#F3E8FF',
    },
    markAllText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
    },
    clearAllBtn: {
        padding: 4,
    },
    loadingBox: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        padding: 16,
        paddingBottom: 40,
    },
    card: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 16,
        padding: 14,
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: COLORS.GRAY_200,
    },
    unreadCard: {
        backgroundColor: '#FAF5FF',
        borderColor: '#E9D5FF',
    },
    iconContainer: {
        position: 'relative',
        marginRight: 12,
    },
    iconCircle: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    unreadIconCircle: {
        backgroundColor: COLORS.PURPLE_600,
    },
    readIconCircle: {
        backgroundColor: COLORS.GRAY_100,
    },
    unreadDot: {
        position: 'absolute',
        top: 0,
        right: 0,
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: COLORS.PURPLE_600,
        borderWidth: 1.5,
        borderColor: COLORS.WHITE,
    },
    contentContainer: {
        flex: 1,
        marginRight: 8,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    itemTitle: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_700,
        flex: 1,
        marginRight: 6,
    },
    unreadTitle: {
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    timeText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_400,
    },
    itemMessage: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_600,
        lineHeight: 18,
    },
    deleteBtn: {
        padding: 6,
    },
    emptyContainer: {
        marginTop: 100,
        alignItems: 'center',
        paddingHorizontal: 30,
    },
    emptyIconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#F3E8FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    emptyTitle: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        marginBottom: 8,
    },
    emptySubtitle: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        textAlign: 'center',
        lineHeight: 18,
    },
});

export default NotificationScreen;
