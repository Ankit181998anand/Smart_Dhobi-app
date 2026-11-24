import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    SafeAreaView,
    StatusBar,
    ActivityIndicator,
    RefreshControl,
    Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../../navigations/types';
import COLORS from '../../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import Header from '../../../../components/Header';
import { orderService } from '../../../../services/orderService';
import { RefundItem } from '../../../../types';
import moment from 'moment';
import styles from './styles';

export const RefundHistoryScreen = () => {
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const insets = useSafeAreaInsets();

    const [refunds, setRefunds] = useState<RefundItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [page, setPage] = useState(1);
    const [hasNextPage, setHasNextPage] = useState(false);

    const fetchRefunds = async (pageNum: number, isRefresh = false) => {
        try {
            if (pageNum === 1 && !isRefresh) {
                setLoading(true);
            }
            const res = await orderService.getRefundHistory({ page: pageNum, limit: 20 });
            if (res?.success) {
                const newItems = res.data || [];
                if (pageNum === 1) {
                    setRefunds(newItems);
                } else {
                    setRefunds(prev => [...prev, ...newItems]);
                }
                setHasNextPage(!!res.pagination?.hasNextPage);
                setPage(pageNum);
            }
        } catch (error: any) {
            console.error('[REFUND HISTORY ERROR]', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
            setLoadingMore(false);
        }
    };

    useEffect(() => {
        fetchRefunds(1);
    }, []);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchRefunds(1, true);
    }, []);

    const onEndReached = () => {
        if (!loadingMore && hasNextPage) {
            setLoadingMore(true);
            fetchRefunds(page + 1);
        }
    };

    const getStatusStyle = (status?: string) => {
        const rawStatus = (status || '').trim();
        const s = rawStatus.toLowerCase();
        const displayLabel = rawStatus ? rawStatus.replace(/_/g, ' ').toUpperCase() : 'REQUESTED';
        switch (s) {
            case 'completed':
                return { bg: '#ECFDF5', border: '#A7F3D0', text: '#059669', label: displayLabel };
            case 'processing':
                return { bg: '#EFF6FF', border: '#BFDBFE', text: '#2563EB', label: displayLabel };
            case 'rejected':
                return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626', label: displayLabel };
            case 'failed':
                return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626', label: displayLabel };
            case 'requested':
            case 'pending':
            default:
                return { bg: '#FEF3C7', border: '#FDE68A', text: '#D97706', label: displayLabel };
        }
    };

    const renderItem = ({ item }: { item: RefundItem }) => {
        const orderInfo = typeof item.orderId === 'object' ? item.orderId : null;
        const displayOrderId = orderInfo?.orderId || (typeof item.orderId === 'string' ? item.orderId : 'ORDER');
        const targetMongoId = orderInfo?._id || (typeof item.orderId === 'string' ? item.orderId : '');
        const rawStatus = item.status || item.refundStatus || orderInfo?.refundStatus || 'REQUESTED';
        const statusConfig = getStatusStyle(rawStatus);
        const formattedDate = item.requestedAt ? moment(item.requestedAt).format('DD MMM YYYY, hh:mm A') : '';

        return (
            <TouchableOpacity
                style={styles.refundCard}
                activeOpacity={0.8}
                onPress={() => {
                    if (targetMongoId) {
                        navigation.navigate('OrderDetails', { orderId: targetMongoId });
                    }
                }}
            >
                <View style={styles.cardHeader}>
                    <Text style={styles.orderIdText}>#{displayOrderId}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: statusConfig.bg, borderColor: statusConfig.border }]}>
                        <Text style={[styles.statusBadgeText, { color: statusConfig.text }]}>{statusConfig.label}</Text>
                    </View>
                </View>

                <View style={styles.amountRow}>
                    <View style={styles.amountBlock}>
                        <Text style={styles.amountLabel}>Requested Refund</Text>
                        <Text style={styles.amountValue}>₹{item.requestedAmount}</Text>
                    </View>
                    {item.refundedAmount && item.refundedAmount > 0 ? (
                        <View style={[styles.amountBlock, { alignItems: 'flex-end' }]}>
                            <Text style={styles.amountLabel}>Refunded Amount</Text>
                            <Text style={[styles.amountValue, { color: COLORS.GREEN_600 }]}>₹{item.refundedAmount}</Text>
                        </View>
                    ) : null}
                </View>

                {item.reason ? (
                    <View style={styles.reasonBox}>
                        <Text style={styles.reasonLabel}>Reason</Text>
                        <Text style={styles.reasonText}>"{item.reason}"</Text>
                    </View>
                ) : null}

                {item.reviewRemarks ? (
                    <View style={styles.remarksBox}>
                        <Text style={styles.remarksLabel}>Admin Remarks</Text>
                        <Text style={styles.remarksText}>{item.reviewRemarks}</Text>
                    </View>
                ) : null}

                <View style={styles.cardFooter}>
                    <Text style={styles.dateText}>{formattedDate}</Text>
                    <Text style={styles.viewOrderText}>View Order Details ›</Text>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 50 : 20) }]}>
            <StatusBar barStyle="dark-content" />
            <Header
                title="Refund History"
                subtitle="Track your cancellation refund requests"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
                    <Text style={styles.loadingText}>Loading refunds...</Text>
                </View>
            ) : (
                <FlatList
                    data={refunds}
                    keyExtractor={item => item._id}
                    renderItem={renderItem}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            colors={[COLORS.PURPLE_600]}
                            tintColor={COLORS.PURPLE_600}
                        />
                    }
                    onEndReached={onEndReached}
                    onEndReachedThreshold={0.3}
                    ListFooterComponent={
                        loadingMore ? (
                            <View style={styles.footerLoader}>
                                <ActivityIndicator size="small" color={COLORS.PURPLE_600} />
                            </View>
                        ) : null
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <View style={styles.emptyIconCircle}>
                                <SvgXml xml={SVG_ICON.Refund_Icon(COLORS.PURPLE_600)} width={36} height={36} />
                            </View>
                            <Text style={styles.emptyTitle}>No Refund Requests Yet</Text>
                            <Text style={styles.emptySubtitle}>
                                When you cancel a paid order and request a refund, its approval status and details will appear here.
                            </Text>
                        </View>
                    }
                />
            )}
        </SafeAreaView>
    );
};

export default RefundHistoryScreen;
