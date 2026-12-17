import React, { useCallback, useEffect, useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    StatusBar,
    Alert,
    Linking,
    Platform,
    LayoutAnimation,
    UIManager,
} from 'react-native';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../../navigations/types';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { orderService } from '../../../../services/orderService';
import { useSelector } from 'react-redux';
import { RootState } from '../../../../redux/store';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import Header from '../../../../components/Header';
import { Order, RefundItem, TrackingSnapshot } from '../../../../types';
import { showMessage } from 'react-native-flash-message';
import LinearGradient from 'react-native-linear-gradient';
import moment from 'moment';
import RazorpayCheckout from 'react-native-razorpay';
import { getItemTotalPrice, getOrderTotalAmount, enrichOrderWithPrices } from '../../../../utils/priceHelper';
import ReasonActionModal from '../components/ReasonActionModal';
import OrderLiveMap from '../../../../components/OrderLiveMap';
import ConfirmationModal from '../../../../components/ConfirmationModal';
import { riderService } from '../../../../services/riderService';
import { socketService } from '../../../../services/socketService';
import { riderTrackingService, RiderTrackingState } from '../../../../services/riderTrackingService';
import { generateUuidV4 } from '../../../../utils/locationHelper';
import { getNextRiderStatus } from '../../../../components/RiderTaskCard';
import { getRiderTaskStatusColor } from '../../../../utils/statusColors';
import { showToastSuccess, showToastError, showToastWarning } from '../../../../utils/toast';
import styles from './styles';

type OrderDetailsRouteProp = RouteProp<RootStackParamList, 'OrderDetails'>;

const OrderDetailsScreen = () => {
    const route = useRoute<OrderDetailsRouteProp>();
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const { orderId, initialOrder, initialTaskType } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);

    const [isLoading, setIsLoading] = useState(!initialOrder);
    const [order, setOrder] = useState<Order | null>(initialOrder || null);
    const [timeline, setTimeline] = useState<any[]>([]);
    const [isTimelineOpen, setIsTimelineOpen] = useState(false);
    const [isMapExpanded, setIsMapExpanded] = useState(false);
    const [mapInitialFocus, setMapInitialFocus] = useState<'route' | 'customer' | 'dhobi'>('route');
    const [mapFocusTick, setMapFocusTick] = useState(0);
    const [isItemsExpanded, setIsItemsExpanded] = useState(false);
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [paying, setPaying] = useState(false);
    const [cancelModalVisible, setCancelModalVisible] = useState(false);
    const [cancelReason, setCancelReason] = useState('');
    const [cancellingOrder, setCancellingOrder] = useState(false);
    const [rejectModalVisible, setRejectModalVisible] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [rejectingOrder, setRejectingOrder] = useState(false);
    const [updatingRiderAction, setUpdatingRiderAction] = useState(false);
    const [refundData, setRefundData] = useState<RefundItem | null>(null);
    const [loadingRefund, setLoadingRefund] = useState(false);
    const [refundModalVisible, setRefundModalVisible] = useState(false);
    const [refundReason, setRefundReason] = useState('Order was cancelled before service started');
    const [requestingRefund, setRequestingRefund] = useState(false);
    const [collectingCash, setCollectingCash] = useState(false);
    const [confirmModalConfig, setConfirmModalConfig] = useState<{
        visible: boolean;
        type: 'decline_task' | 'collect_cash' | null;
        taskType?: 'pickup' | 'delivery';
        codAmount?: number | null;
    }>({ visible: false, type: null });
    const [trackingSnapshot, setTrackingSnapshot] = useState<TrackingSnapshot | null>(null);
    const [riderTrackingState, setRiderTrackingState] = useState<RiderTrackingState>(
        riderTrackingService.getState()
    );
    const [incidentModalVisible, setIncidentModalVisible] = useState(false);
    const [incidentReason, setIncidentReason] = useState('');
    const [incidentClientRequestId, setIncidentClientRequestId] = useState<string>('');
    const [incidentTargetLeg, setIncidentTargetLeg] = useState<{
        taskType: 'pickup' | 'delivery';
        assignmentVersion: number;
    } | null>(null);
    const [submittingIncident, setSubmittingIncident] = useState(false);

    const toggleTimeline = useCallback(() => {
        if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
            UIManager.setLayoutAnimationEnabledExperimental(true);
        }
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setIsTimelineOpen(prev => !prev);
    }, []);

    const toggleMap = useCallback(() => {
        setMapInitialFocus('route');
        setMapFocusTick((t) => t + 1);
        setIsMapExpanded((prev) => !prev);
    }, []);

    const openMapAtTarget = useCallback((target: 'customer' | 'dhobi') => {
        setMapInitialFocus(target);
        setMapFocusTick((t) => t + 1);
        setIsMapExpanded(true);
    }, []);

    const toggleItems = useCallback(() => {
        if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
            UIManager.setLayoutAnimationEnabledExperimental(true);
        }
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setIsItemsExpanded(prev => !prev);
    }, []);

    const fetchRefundInfo = useCallback(async (targetId: string, fallbackOrder?: Order | null) => {
        try {
            setLoadingRefund(true);
            const res = await orderService.getRefundRequest(targetId);
            if (res?.success && res.data) {
                setRefundData(res.data);
                return;
            }
        } catch (e) {
            // Check refund history fallback if single order refund request returns 404
            try {
                const histRes = await orderService.getRefundHistory({ page: 1, limit: 20 });
                if (histRes?.success && Array.isArray(histRes.data)) {
                    const matched = histRes.data.find((item: any) => {
                        const oId = typeof item.orderId === 'object' ? item.orderId?._id : item.orderId;
                        const dispId = typeof item.orderId === 'object' ? item.orderId?.orderId : null;
                        return oId === targetId || dispId === targetId || item._id === targetId || (fallbackOrder?.orderId && dispId === fallbackOrder.orderId);
                    });
                    if (matched) {
                        setRefundData(matched);
                        return;
                    }
                }
            } catch (hErr) {}
            if (fallbackOrder?.refundStatus && fallbackOrder.refundStatus !== 'none') {
                setRefundData({
                    status: fallbackOrder.refundStatus,
                    refundStatus: fallbackOrder.refundStatus,
                    requestedAmount: getOrderTotalAmount(fallbackOrder),
                    reason: (fallbackOrder as any).cancellationReason || fallbackOrder?.cancellationRequest?.reason,
                } as any);
                return;
            }
            setRefundData(null);
        } finally {
            setLoadingRefund(false);
        }
    }, []);

    const fetchOrderDetails = useCallback(async () => {
        try {
            setIsLoading(true);
            console.log("[ORDER DETAILS] Fetching order details & timeline from API for orderId:", orderId);

            let realMongoId = orderId;
            const isMongoId = /^[0-9a-fA-F]{24}$/.test(orderId);

            if (!isMongoId) {
                try {
                    const userId = user?.mainUserId || user?._id || '';
                    const isDhobi = user?.role === 'dhobi';
                    const listRes = isDhobi
                        ? await orderService.getDhobiOrders(userId, { limit: 50 })
                        : await orderService.getUserOrders(userId, { limit: 50 });

                    const orderList = listRes?.data || [];
                    const matched = orderList.find((o: any) =>
                        o._id === orderId ||
                        o.orderId === orderId ||
                        (o.orderId && o.orderId.toLowerCase() === orderId.toLowerCase())
                    );

                    if (matched) {
                        realMongoId = matched._id;
                        const enrichedMatched = await enrichOrderWithPrices(matched, user?.role);
                        setOrder(enrichedMatched);
                    }
                } catch (resolveErr) {
                    console.log("[ORDER DETAILS] Error resolving custom order ID to Mongo ID:", resolveErr);
                }
            }

            const [response, timelineRes] = await Promise.all([
                orderService.getDetails(realMongoId).catch(async (err) => {
                    console.log("[ORDER DETAILS API ERROR]", err?.response?.data || err?.message || err);
                    if (!isMongoId) return null;
                    try {
                        const userId = user?.mainUserId || user?._id || '';
                        const isDhobi = user?.role === 'dhobi';
                        const listRes = isDhobi
                            ? await orderService.getDhobiOrders(userId, { limit: 50 })
                            : await orderService.getUserOrders(userId, { limit: 50 });
                        const matched = (listRes?.data || []).find((o: any) =>
                            o._id === orderId || o.orderId === orderId || (o.orderId && o.orderId.toLowerCase() === orderId.toLowerCase())
                        );
                        if (matched) {
                            return { success: true, message: 'Resolved', data: matched };
                        }
                    } catch (e) { }
                    return null;
                }),
                orderService.getTimeline(realMongoId).catch(err => {
                    console.log("[ORDER TIMELINE FETCH ERROR]", err?.response?.data || err?.message || err);
                    return null;
                })
            ]);

            console.log("[ORDER DETAILS] API response data:", response?.data);
            console.log("[ORDER DETAILS] Timeline data:", timelineRes?.data);

            if (response?.data) {
                const enriched = await enrichOrderWithPrices(response.data, user?.role);
                setOrder(enriched);
                if (enriched.status === 'cancelled') {
                    fetchRefundInfo(enriched._id, enriched);
                }
            }
            if (timelineRes?.data && Array.isArray(timelineRes.data)) {
                setTimeline(timelineRes.data);
            }
        } catch (error: any) {
            console.log("[ORDER DETAILS] API Fetch Error:", error?.response?.data || error?.message || error);
            showMessage({
                message: "Error",
                description: "Failed to load order details from API",
                type: "danger",
            });
        } finally {
            setIsLoading(false);
        }
    }, [orderId, user?.mainUserId, user?._id, user?.role, fetchRefundInfo]);

    const handleRequestRefund = async () => {
        if (!refundReason.trim()) {
            showToastError('Reason Required', 'Please provide a reason for the refund request');
            return;
        }
        const targetId = order?._id || orderId;
        try {
            setRequestingRefund(true);
            const res = await orderService.requestRefund(targetId, refundReason.trim());
            showToastSuccess('Refund Requested', res?.message || 'Refund request submitted successfully');
            setRefundModalVisible(false);
            setRefundReason('Order was cancelled before service started');
            if (res?.data) {
                setRefundData(res.data);
            }
            await fetchOrderDetails();
            await fetchRefundInfo(targetId, order);
        } catch (err: any) {
            console.error('[REFUND REQUEST ERROR]', err);
            const msg = err?.response?.data?.message || err?.message || 'Failed to submit refund request';
            showToastError('Request Failed', msg);
        } finally {
            setRequestingRefund(false);
        }
    };

    const handleCollectCash = async () => {
        const targetId = order?._id || orderId;
        try {
            setCollectingCash(true);
            const res = await riderService.collectCash(targetId);
            showToastSuccess('Cash Collected', res?.message || 'Cash collected and sent for admin verification');
            await fetchOrderDetails();
        } catch (err: any) {
            console.error('[COLLECT CASH ERROR]', err);
            const msg = err?.response?.data?.message || err?.message || 'Failed to collect cash';
            showToastError('Action Failed', msg);
        } finally {
            setCollectingCash(false);
        }
    };

    useEffect(() => {
        console.log("[ORDER DETAILS] Mounted | Order ID:", orderId, "| User Role:", user?.role);
        fetchOrderDetails();
    }, [fetchOrderDetails, orderId, user?.role]);

    useEffect(() => {
        const unsubTracking = riderTrackingService.subscribe(setRiderTrackingState);
        return () => unsubTracking();
    }, []);

    const orderMongoId = order?._id;
    const orderStatusRaw = order?.status;
    const pickupLegResponse = order?.pickupRider?.response;
    const pickupLegStatus = order?.pickupRider?.status;
    const pickupLegVersion = order?.pickupRider?.assignmentVersion;
    const deliveryLegResponse = order?.deliveryRider?.response;
    const deliveryLegStatus = order?.deliveryRider?.status;
    const deliveryLegVersion = order?.deliveryRider?.assignmentVersion;

    useEffect(() => {
        if (!orderMongoId) return;

        const statusNorm = (orderStatusRaw || '').toLowerCase();
        if (['cancelled', 'delivered', 'completed'].includes(statusNorm)) {
            setTrackingSnapshot(null);
            if (riderTrackingService.getState().orderId === orderMongoId) {
                riderTrackingService.stopTracking().catch(() => {});
            }
            return;
        }

        let activeLeg: 'pickup' | 'delivery' | null = null;
        if (
            deliveryLegResponse === 'accepted' &&
            deliveryLegStatus &&
            !['unassigned', 'delivered'].includes(deliveryLegStatus) &&
            statusNorm === 'ready'
        ) {
            activeLeg = 'delivery';
        } else if (
            pickupLegResponse === 'accepted' &&
            pickupLegStatus &&
            !['unassigned', 'dropped_at_dhobi'].includes(pickupLegStatus)
        ) {
            activeLeg = 'pickup';
        }

        const unsubNotif = socketService.onNotification((notif: any) => {
            const notifOrderId =
                typeof notif?.orderId === 'object' ? notif?.orderId?._id : notif?.orderId;
            if (!notifOrderId || String(notifOrderId) === String(orderMongoId)) {
                fetchOrderDetails();
            }
        });

        if (!activeLeg) {
            setTrackingSnapshot(null);
            return () => unsubNotif();
        }

        const currentLegVersion =
            activeLeg === 'delivery'
                ? (deliveryLegVersion ?? 0)
                : (pickupLegVersion ?? 0);

        const refreshTrackingSnapshot = async () => {
            try {
                const res = await orderService.getTracking(orderMongoId, activeLeg!);
                if (res?.data) {
                    setTrackingSnapshot(res.data);
                }
            } catch {}
        };

        refreshTrackingSnapshot();

        const unsubSocket = socketService.subscribeOrderTracking(
            orderMongoId,
            activeLeg,
            {
                onSnapshot: (snap) => {
                    setTrackingSnapshot(snap);
                },
                onLocation: (event) => {
                    if (
                        typeof event.assignmentVersion === 'number' &&
                        event.assignmentVersion < currentLegVersion
                    ) {
                        return;
                    }
                    setTrackingSnapshot(event);
                },
                onTrackingStopped: (event) => {
                    setTrackingSnapshot((prev) => ({
                        taskType: event.taskType,
                        assignmentVersion: event.assignmentVersion ?? prev?.assignmentVersion ?? currentLegVersion,
                        available: false,
                        stale: event.stale ?? true,
                        location: null,
                        recordedAt: event.recordedAt ?? null,
                        serverReceivedAt: event.serverReceivedAt ?? null,
                        distanceMeters: event.distanceMeters ?? null,
                        distanceType: event.distanceType ?? 'straight_line',
                        etaSeconds: null,
                        journeyStartedAt: event.journeyStartedAt ?? prev?.journeyStartedAt ?? null,
                    }));
                    fetchOrderDetails();
                },
                onReconnect: () => {
                    refreshTrackingSnapshot();
                    fetchOrderDetails();
                },
            }
        );

        // Guide Section 8.3: 5-second fallback polling while viewing active tracking
        const pollInterval = setInterval(refreshTrackingSnapshot, 5000);

        return () => {
            unsubNotif();
            unsubSocket();
            clearInterval(pollInterval);
        };
    }, [
        orderMongoId,
        orderStatusRaw,
        pickupLegResponse,
        pickupLegStatus,
        pickupLegVersion,
        deliveryLegResponse,
        deliveryLegStatus,
        deliveryLegVersion,
        fetchOrderDetails,
    ]);

    const handleConfirmCancel = async () => {
        const targetOrderId = order?._id || orderId;
        const trimmedReason = cancelReason.trim().slice(0, 1000);
        if (!trimmedReason) {
            showMessage({
                message: "Cancellation reason is required",
                type: "warning",
            });
            return;
        }

        try {
            setCancellingOrder(true);
            console.log("[ORDER DETAILS] Submitting cancel for orderId:", targetOrderId, "reason:", trimmedReason);
            const res = await orderService.cancelOrder(targetOrderId, trimmedReason);
            console.log("[ORDER DETAILS] Order cancel response:", res);

            setCancelModalVisible(false);
            setCancelReason('');

            if (res?.data) {
                const enriched = await enrichOrderWithPrices(res.data, user?.role);
                setOrder(enriched);
            }
            await fetchOrderDetails();

            const isReviewRequest = res?.message?.toLowerCase()?.includes('review') ||
                res?.message?.toLowerCase()?.includes('request') ||
                currentStatus !== 'pending';

            const backendMsg = res?.message || (isReviewRequest
                ? "Cancellation request submitted for admin review"
                : "Order has been cancelled successfully");

            showMessage({
                message: backendMsg,
                type: isReviewRequest ? "info" : "warning",
            });
        } catch (error: any) {
            console.error("[ORDER DETAILS] Cancel order error:", error);
            const errorMsg = error?.response?.data?.message || error?.message || "Failed to cancel order";
            showMessage({
                message: errorMsg,
                type: "danger",
            });
        } finally {
            setCancellingOrder(false);
        }
    };

    const handleConfirmReject = async () => {
        const targetOrderId = order?._id || orderId;
        const trimmedReason = rejectReason.trim().slice(0, 500);
        if (!trimmedReason) {
            showMessage({
                message: "Rejection reason is required",
                type: "warning",
            });
            return;
        }

        try {
            setRejectingOrder(true);
            console.log("[ORDER DETAILS] Submitting reject for orderId:", targetOrderId, "reason:", trimmedReason);
            const res = await orderService.rejectOrder(targetOrderId, trimmedReason);
            console.log("[ORDER DETAILS] Order reject response:", res);

            setRejectModalVisible(false);
            setRejectReason('');

            if (res?.data) {
                const enriched = await enrichOrderWithPrices(res.data, user?.role);
                setOrder(enriched);
            }
            await fetchOrderDetails();

            const backendMsg = res?.message || "Order rejected and customer notified";
            showMessage({
                message: backendMsg,
                type: "info",
            });
        } catch (error: any) {
            console.error("[ORDER DETAILS] Reject order error:", error);
            const errorMsg = error?.response?.data?.message || error?.message || "Failed to reject order";
            showMessage({
                message: errorMsg,
                type: "danger",
            });
        } finally {
            setRejectingOrder(false);
        }
    };

    const handleUpdateStatus = async (newStatus: string) => {
        const targetOrderId = order?._id || orderId;
        console.log("[ORDER DETAILS] Requested status update to:", newStatus, "for order:", targetOrderId);

        if (newStatus === 'cancelled') {
            setCancelModalVisible(true);
            return;
        }

        try {
            setUpdatingStatus(true);
            console.log("[ORDER DETAILS] Updating status to:", newStatus, "for targetOrderId:", targetOrderId);
            let res: any;
            if (newStatus === 'accepted') {
                try {
                    res = await orderService.acceptOrder(targetOrderId);
                } catch (acceptErr: any) {
                    if (acceptErr?.response?.status === 404 || acceptErr?.response?.status === 405) {
                        res = await orderService.updateStatus(targetOrderId, 'accepted');
                    } else {
                        throw acceptErr;
                    }
                }
            } else if (newStatus === 'in_progress') {
                try {
                    res = await orderService.startWashing(targetOrderId);
                } catch (washErr: any) {
                    if (washErr?.response?.status === 404 || washErr?.response?.status === 405) {
                        res = await orderService.updateStatus(targetOrderId, 'in_progress');
                    } else {
                        throw washErr;
                    }
                }
            } else if (newStatus === 'ready') {
                try {
                    res = await orderService.markReadyForDelivery(targetOrderId);
                } catch (readyErr: any) {
                    if (readyErr?.response?.status === 404 || readyErr?.response?.status === 405) {
                        res = await orderService.updateStatus(targetOrderId, 'ready');
                    } else {
                        throw readyErr;
                    }
                }
            } else {
                res = await orderService.updateStatus(targetOrderId, newStatus);
            }
            console.log("[ORDER DETAILS] Status updated response:", res);
            if (res?.data) {
                const enriched = await enrichOrderWithPrices(res.data, user?.role);
                setOrder(enriched);
            }
            await fetchOrderDetails();
            const successMsg = res?.message || `Order status updated to ${newStatus.replace('_', ' ')}`;
            showMessage({
                message: successMsg,
                type: "success",
            });
        } catch (error: any) {
            console.error("[ORDER DETAILS] Update status error:", error?.response?.data || error);
            const errorMsg = error?.response?.data?.message || error?.message || "Failed to update status";
            showMessage({
                message: errorMsg,
                type: "danger",
            });
        } finally {
            setUpdatingStatus(false);
        }
    };

    const handlePayNow = async (targetOrder: Order) => {
        try {
            setPaying(true);
            const primaryId = targetOrder.orderId || targetOrder._id;
            const fallbackId = targetOrder._id || targetOrder.orderId;

            let initiateResponse: any;
            try {
                initiateResponse = await orderService.initiatePayment({ orderId: primaryId });
            } catch (initErr: any) {
                if (initErr?.response?.status === 404 && fallbackId !== primaryId) {
                    console.log("[PAY NOW] 404 with primary ID, retrying with fallback ID:", fallbackId);
                    initiateResponse = await orderService.initiatePayment({ orderId: fallbackId });
                } else {
                    throw initErr;
                }
            }

            if (!initiateResponse?.success) {
                throw new Error(initiateResponse?.message || "Failed to initiate online payment");
            }

            const { razorpayOrderId, key, amount, currency } = initiateResponse.data;

            const options = {
                description: 'Smart Dhobi Laundry Service',
                image: 'https://i.imgur.com/3g7nmJC.png',
                currency: currency,
                key: key,
                amount: amount,
                name: 'Smart Dhobi',
                order_id: razorpayOrderId,
                prefill: {
                    email: user?.email || '',
                    contact: user?.mobile || '',
                    name: user?.name || ''
                },
                theme: { color: COLORS.PURPLE_600 }
            };

            RazorpayCheckout.open(options).then(async (data: any) => {
                try {
                    let verifyResponse: any;
                    try {
                        verifyResponse = await orderService.verifyPayment({
                            orderId: primaryId,
                            razorpayOrderId: data.razorpay_order_id,
                            razorpayPaymentId: data.razorpay_payment_id,
                            razorpaySignature: data.razorpay_signature
                        });
                    } catch (verErr: any) {
                        if (verErr?.response?.status === 404 && fallbackId !== primaryId) {
                            verifyResponse = await orderService.verifyPayment({
                                orderId: fallbackId,
                                razorpayOrderId: data.razorpay_order_id,
                                razorpayPaymentId: data.razorpay_payment_id,
                                razorpaySignature: data.razorpay_signature
                            });
                        } else {
                            throw verErr;
                        }
                    }

                    if (verifyResponse?.success) {
                        showMessage({
                            message: "Payment Successful",
                            description: "Payment verified successfully!",
                            type: "success"
                        });
                        fetchOrderDetails();
                    } else {
                        Alert.alert("Payment Verification Failed", "Payment verification could not be completed.");
                    }
                } catch (err: any) {
                    console.error("Payment verification error:", err);
                    Alert.alert("Payment Error", err?.message || "Failed to verify payment with server.");
                }
            }).catch((error: any) => {
                console.log("[RAZORPAY CANCELLED/FAILED]", error);
                Alert.alert("Payment Cancelled", error?.description || "Payment process was cancelled.");
            });
        } catch (error: any) {
            console.error("[PAY NOW ERROR]", error);
            const msg = error?.response?.data?.message || error?.message || "Failed to start payment";
            showMessage({
                message: "Payment Failed",
                description: msg,
                type: "danger"
            });
        } finally {
            setPaying(false);
        }
    };

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.PRIMARY} />
                <Text style={styles.loadingText}>Loading details...</Text>
            </View>
        );
    }

    if (!order) {
        return (
            <View style={styles.loadingContainer}>
                <Text>Order not found</Text>
            </View>
        );
    }

    const isDhobi = user?.role === 'dhobi';
    const isRider = user?.role === 'rider';
    const currentStatus = (order.status || '').toLowerCase().replace('-', '_');

    const handleRiderRespond = async (taskType: 'pickup' | 'delivery', responseVal: 'accepted' | 'declined') => {
        const targetOrderId = order?._id || orderId;
        try {
            setUpdatingRiderAction(true);
            console.log(`[RIDER ACTION] Responding to task: ${targetOrderId}, taskType: ${taskType}, response: ${responseVal}`);
            const res = await riderService.respondTask(targetOrderId, taskType, responseVal);
            showToastSuccess(
                `Task ${responseVal === 'accepted' ? 'Accepted' : 'Declined'}`,
                res.message || `Task ${responseVal} successfully`
            );
            await fetchOrderDetails();
        } catch (err: any) {
            console.error('[RIDER RESPOND ERROR]', err);
            const msg = err?.response?.data?.message || err?.message || 'Failed to respond to task';
            showToastError('Action Failed', msg);
            await fetchOrderDetails();
        } finally {
            setUpdatingRiderAction(false);
        }
    };

    const handleRiderConfirmHandoff = async (taskType: 'pickup' | 'delivery', assignmentVersion: number) => {
        const targetOrderId = order?._id || orderId;
        try {
            setUpdatingRiderAction(true);
            const res = await riderService.confirmHandoff(targetOrderId, taskType, assignmentVersion);
            showToastSuccess('Handoff Confirmed', res?.message || 'Custody handoff confirmed');
            await fetchOrderDetails();
        } catch (err: any) {
            const msg = err?.response?.data?.message || err?.message || 'Failed to confirm handoff';
            showToastError('Handoff Failed', msg);
            await fetchOrderDetails();
        } finally {
            setUpdatingRiderAction(false);
        }
    };

    const handleRiderStartJourney = async (taskType: 'pickup' | 'delivery', assignmentVersion: number) => {
        const targetOrderId = order?._id || orderId;
        try {
            setUpdatingRiderAction(true);
            const res = await riderService.startJourney(targetOrderId, taskType, assignmentVersion);
            showToastSuccess('Journey Started', res?.message || 'Customer notified that you are on the way');
            riderTrackingService.startTracking(targetOrderId, taskType, assignmentVersion).then((started) => {
                if (!started) {
                    const trackErr = riderTrackingService.getState().lastError;
                    if (trackErr) {
                        showToastWarning('GPS Tracking Notice', trackErr);
                    }
                }
            }).catch(() => {});
            await fetchOrderDetails();
        } catch (err: any) {
            const msg = err?.response?.data?.message || err?.message || 'Failed to start journey';
            showToastError('Start Journey Failed', msg);
            await fetchOrderDetails();
        } finally {
            setUpdatingRiderAction(false);
        }
    };

    const handleOpenIncidentModal = (taskType: 'pickup' | 'delivery', assignmentVersion: number) => {
        const sameTarget =
            incidentTargetLeg?.taskType === taskType &&
            incidentTargetLeg?.assignmentVersion === assignmentVersion &&
            Boolean(incidentClientRequestId);

        if (!sameTarget) {
            // Guide Section 11.1: Generate and persist clientRequestId before submitting; reuse on retry
            setIncidentClientRequestId(`incident-${generateUuidV4()}`);
            setIncidentTargetLeg({ taskType, assignmentVersion });
            setIncidentReason('');
        }
        setIncidentModalVisible(true);
    };

    const handleSubmitIncident = async () => {
        if (!incidentTargetLeg || !incidentReason.trim()) {
            showToastWarning('Reason Required', 'Please describe the issue before submitting.');
            return;
        }
        const targetOrderId = order?._id || orderId;
        const reqId = incidentClientRequestId || `incident-${generateUuidV4()}`;
        if (!incidentClientRequestId) {
            setIncidentClientRequestId(reqId);
        }

        try {
            setSubmittingIncident(true);
            await riderService.reportIncident(targetOrderId, {
                taskType: incidentTargetLeg.taskType,
                assignmentVersion: incidentTargetLeg.assignmentVersion,
                reason: incidentReason.trim().slice(0, 1000),
                clientRequestId: reqId,
            });
            showToastSuccess('Assistance Requested', 'Admin, Customer, and Dhobi have been notified.');
            setIncidentModalVisible(false);
            setIncidentReason('');
            setIncidentClientRequestId('');
            setIncidentTargetLeg(null);
            await riderTrackingService.stopTracking();
            await fetchOrderDetails();
        } catch (err: any) {
            const msg = err?.response?.data?.message || err?.message || 'Failed to report incident';
            showToastError('Report Failed', msg);
            await fetchOrderDetails();
        } finally {
            setSubmittingIncident(false);
        }
    };

    const handleRiderAdvance = async (taskType: 'pickup' | 'delivery', nextStatus: string) => {
        const targetOrderId = order?._id || orderId;

        if (taskType === 'delivery' && nextStatus === 'picked_up_from_dhobi' && currentStatus !== 'ready') {
            showToastWarning(
                'Cannot Pick Up Yet',
                'Order is not marked ready yet. Waiting for Dhobi to finish and mark it ready.'
            );
            return;
        }

        // Strict COD check: Rider must collect cash before marking clothes as picked up
        if (taskType === 'pickup' && (nextStatus === 'picked_up' || nextStatus === 'picked_up_from_customer')) {
            const method = (order?.paymentMethod || '').toLowerCase();
            const isCodOrder = method === 'cod' || method === 'cash' || (Boolean(order?.cashCollection) && method !== 'online') || !!order?.cashCollectedAt;
            const isCashDone =
                (order?.paymentStatus || '').toLowerCase() === 'cash_collected' ||
                (order?.paymentStatus || '').toLowerCase() === 'completed' ||
                (order?.paymentStatus || '').toLowerCase() === 'paid' ||
                (order?.cashCollection?.status || '').toLowerCase() === 'cash_collected' ||
                (order?.cashCollection?.status || '').toLowerCase() === 'completed' ||
                (order?.cashCollection?.status || '').toLowerCase() === 'paid' ||
                Boolean(order?.cashCollectedAt);

            if (isCodOrder && !isCashDone) {
                const codAmt = order?.cashCollection?.amount;
                showToastWarning(
                    'Cash Collection Required',
                    codAmt !== undefined && codAmt !== null
                        ? `Please collect ₹${codAmt} cash before marking clothes as picked up.`
                        : 'Please collect COD cash before marking clothes as picked up.'
                );
                return;
            }
        }

        try {
            setUpdatingRiderAction(true);
            console.log(`[RIDER ACTION] Updating trip status: ${targetOrderId}, taskType: ${taskType}, nextStatus: ${nextStatus}`);
            const res = await riderService.updateTripStatus(targetOrderId, taskType, nextStatus);
            if (nextStatus === 'dropped_at_dhobi' || nextStatus === 'delivered') {
                await riderTrackingService.stopTracking();
            }
            showToastSuccess(
                'Status Updated',
                res.message || `Status updated to ${nextStatus.replace(/_/g, ' ')}`
            );
            await fetchOrderDetails();
        } catch (err: any) {
            console.error('[RIDER ADVANCE ERROR]', err);
            const msg = err?.response?.data?.message || err?.message || 'Failed to update trip status';
            const isAlreadyDone = msg.toLowerCase().includes('already complete');
            showToastError(
                isAlreadyDone ? 'Task Leg Completed' : 'Update Failed',
                isAlreadyDone ? 'This task leg is already marked complete.' : msg
            );
            await fetchOrderDetails();
        } finally {
            setUpdatingRiderAction(false);
        }
    };

    const getRiderTasksForOrder = () => {
        const list: Array<{
            taskType: 'pickup' | 'delivery';
            status: string;
            response: 'pending' | 'accepted' | 'declined' | string;
            assignmentVersion: number;
            journeyStartedAt?: string | null;
            handoffRequired?: boolean;
            handoffConfirmedAt?: string | null;
            from?: string;
            to?: string;
            scheduledAt?: string;
        }> = [];

        const currentRiderId = String(user?.mainUserId || user?._id || '').trim();
        const initialTask = route.params?.initialOrder as any;
        const initialType = initialTask?.taskType as 'pickup' | 'delivery' | undefined;
        const legMap = new Map<string, any>();
        if (Array.isArray(order?.riderLegs)) {
            for (const leg of order.riderLegs) {
                if (leg?.taskType) legMap.set(leg.taskType, leg);
            }
        }

        const matchesRider = (field: any) => {
            if (!field) return false;
            if (!field.riderId) return true;
            const id = typeof field.riderId === 'object' ? field.riderId._id : field.riderId;
            return !currentRiderId || !id || String(id).trim() === currentRiderId;
        };

        if (order?.pickupRider && order.pickupRider.status !== 'unassigned') {
            const isMatched = matchesRider(order.pickupRider) || initialType === 'pickup' || !order.deliveryRider;
            if (isMatched) {
                const legInfo = legMap.get('pickup');
                list.push({
                    taskType: 'pickup',
                    status: order.pickupRider.status || 'assigned',
                    response: order.pickupRider.response || (initialType === 'pickup' ? initialTask?.response : 'accepted') || 'accepted',
                    assignmentVersion: typeof order.pickupRider.assignmentVersion === 'number' ? order.pickupRider.assignmentVersion : 0,
                    journeyStartedAt: order.pickupRider.journeyStartedAt || null,
                    handoffRequired: Boolean(order.pickupRider.handoffRequired),
                    handoffConfirmedAt: order.pickupRider.handoffConfirmedAt || null,
                    from: legInfo?.from || order.locations?.customer?.address || order.pickupAddress || 'Customer Location',
                    to: legInfo?.to || order.locations?.dhobi?.address || (typeof order.providerId === 'object' && order.providerId?.address) || 'Dhobi Shop',
                    scheduledAt: order.pickupTime || order.pickupRider.assignedAt || undefined,
                });
            }
        } else if (initialType === 'pickup') {
            list.push({
                taskType: 'pickup',
                status: initialTask.status || 'assigned',
                response: initialTask.response || 'accepted',
                assignmentVersion: 0,
                from: initialTask.from || order?.pickupAddress || 'Customer Location',
                to: initialTask.to || (typeof order?.providerId === 'object' && order?.providerId?.address) || 'Dhobi Shop',
                scheduledAt: initialTask.scheduledAt || order?.pickupTime,
            });
        }

        if (order?.deliveryRider && order.deliveryRider.status !== 'unassigned') {
            const isMatched = matchesRider(order.deliveryRider) || initialType === 'delivery';
            if (isMatched) {
                const legInfo = legMap.get('delivery');
                list.push({
                    taskType: 'delivery',
                    status: order.deliveryRider.status || 'assigned',
                    response: order.deliveryRider.response || (initialType === 'delivery' ? initialTask?.response : 'accepted') || 'accepted',
                    assignmentVersion: typeof order.deliveryRider.assignmentVersion === 'number' ? order.deliveryRider.assignmentVersion : 0,
                    journeyStartedAt: order.deliveryRider.journeyStartedAt || null,
                    handoffRequired: Boolean(order.deliveryRider.handoffRequired),
                    handoffConfirmedAt: order.deliveryRider.handoffConfirmedAt || null,
                    from: legInfo?.from || order.locations?.dhobi?.address || (typeof order.providerId === 'object' && order.providerId?.address) || 'Dhobi Shop',
                    to: legInfo?.to || order.locations?.customer?.address || order.deliveryAddress || order.pickupAddress || 'Customer Location',
                    scheduledAt: order.deliveryTime || order.deliveryRider.assignedAt || undefined,
                });
            }
        } else if (initialType === 'delivery') {
            list.push({
                taskType: 'delivery',
                status: initialTask.status || 'assigned',
                response: initialTask.response || 'accepted',
                assignmentVersion: 0,
                from: initialTask.from || (typeof order?.providerId === 'object' && order?.providerId?.address) || 'Dhobi Shop',
                to: initialTask.to || order?.deliveryAddress || order?.pickupAddress || 'Customer Location',
                scheduledAt: initialTask.scheduledAt || order?.deliveryTime,
            });
        }

        if (list.length === 0 && user?.role === 'rider') {
            if (order?.pickupRider) {
                list.push({
                    taskType: 'pickup',
                    status: order.pickupRider.status || 'assigned',
                    response: order.pickupRider.response || 'accepted',
                    assignmentVersion: typeof order.pickupRider.assignmentVersion === 'number' ? order.pickupRider.assignmentVersion : 0,
                    journeyStartedAt: order.pickupRider.journeyStartedAt || null,
                    handoffRequired: Boolean(order.pickupRider.handoffRequired),
                    handoffConfirmedAt: order.pickupRider.handoffConfirmedAt || null,
                });
            }
            if (order?.deliveryRider) {
                list.push({
                    taskType: 'delivery',
                    status: order.deliveryRider.status || 'assigned',
                    response: order.deliveryRider.response || 'accepted',
                    assignmentVersion: typeof order.deliveryRider.assignmentVersion === 'number' ? order.deliveryRider.assignmentVersion : 0,
                    journeyStartedAt: order.deliveryRider.journeyStartedAt || null,
                    handoffRequired: Boolean(order.deliveryRider.handoffRequired),
                    handoffConfirmedAt: order.deliveryRider.handoffConfirmedAt || null,
                });
            }
        }

        return list;
    };

    const statusColors: any = {
        'pending': COLORS.AMBER_500,
        'accepted': COLORS.BLUE_500,
        'in_progress': COLORS.PURPLE_500,
        'ready': COLORS.PURPLE_600,
        'delivered': COLORS.GREEN_500,
        'completed': COLORS.GREEN_500,
        'cancelled': COLORS.RED,
    };

    const isCancelled = currentStatus === 'cancelled';
    const isOnlinePayment = ((order?.paymentMethod || '').toLowerCase() === 'online' || !order?.paymentMethod) && ['completed', 'paid'].includes((order?.paymentStatus || '').toLowerCase());
    const isClothesNotDropped = order?.pickupRider?.status !== 'dropped_at_dhobi';
    const hasRefundRequested = !!refundData || (!!order?.refundStatus && order.refundStatus !== 'none');
    const isEligibleForRefund = !isDhobi && !isRider && isCancelled && isOnlinePayment && isClothesNotDropped && order?.paymentStatus !== 'refunded' && !hasRefundRequested;

    const getRefundStatusInfo = (status?: string) => {
        const rawStatus = (status || '').trim();
        const s = rawStatus.toLowerCase();
        // Strictly use raw backend status string
        const displayLabel = rawStatus ? rawStatus.replace(/_/g, ' ').toUpperCase() : 'REQUESTED';
        switch (s) {
            case 'requested':
            case 'pending':
                return { label: displayLabel, bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
            case 'processing':
                return { label: displayLabel, bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' };
            case 'completed':
                return { label: displayLabel, bg: '#DCFCE7', text: '#15803D', border: '#86EFAC' };
            case 'rejected':
                return { label: displayLabel, bg: '#FEE2E2', text: '#B91C1C', border: '#FCA5A5' };
            case 'failed':
                return { label: displayLabel, bg: '#FEE2E2', text: '#B91C1C', border: '#FCA5A5' };
            default:
                return { label: displayLabel, bg: '#F1F5F9', text: '#475569', border: '#CBD5E1' };
        }
    };

    const renderFixedBottomActionBar = () => {
        if (!order || currentStatus === 'completed' || currentStatus === 'delivered') {
            return null;
        }

        const bottomBarPaddingBottom = Platform.OS === 'android'
            ? Math.max(insets.bottom + 12, 56)
            : (insets.bottom > 0 ? insets.bottom + 10 : 16);

        // 1. DHOBI / VENDOR ROLE
        if (isDhobi) {
            if (currentStatus === 'cancelled') return null;

            if (currentStatus === 'pending') {
                return (
                    <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                        <View style={styles.bottomBarRow}>
                            <TouchableOpacity
                                style={styles.fixedRejectBtn}
                                onPress={() => {
                                    setRejectReason('');
                                    setRejectModalVisible(true);
                                }}
                                disabled={updatingStatus || rejectingOrder}
                                activeOpacity={0.7}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                    <SvgXml xml={SVG_ICON.Cancel_Icon('#DC2626')} width={14} height={14} style={{ marginRight: 6 }} />
                                    <Text style={styles.fixedRejectBtnText}>Reject Order</Text>
                                </View>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.fixedPrimaryBtnWrapper}
                                onPress={() => handleUpdateStatus('accepted')}
                                disabled={updatingStatus || rejectingOrder}
                                activeOpacity={0.8}
                            >
                                <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.actionGradient}>
                                    {updatingStatus ? <ActivityIndicator color={COLORS.WHITE} /> : <Text style={styles.actionButtonText}>Accept Order</Text>}
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    </View>
                );
            }

            if (currentStatus === 'accepted') {
                const isDroppedAtDhobi = order?.pickupRider?.status === 'dropped_at_dhobi';
                if (isDroppedAtDhobi) {
                    return (
                        <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                            <TouchableOpacity
                                style={styles.fixedFullBtnWrapper}
                                onPress={() => handleUpdateStatus('in_progress')}
                                disabled={updatingStatus}
                                activeOpacity={0.8}
                            >
                                <LinearGradient colors={['#8B5CF6', '#6D28D9']} style={styles.actionGradient}>
                                    {updatingStatus ? <ActivityIndicator color={COLORS.WHITE} /> : <Text style={styles.actionButtonText}>Continue Washing</Text>}
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    );
                } else {
                    return null;
                }
            }

            if (currentStatus === 'in_progress') {
                return (
                    <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                        <TouchableOpacity
                            style={styles.fixedFullBtnWrapper}
                            onPress={() => handleUpdateStatus('ready')}
                            disabled={updatingStatus}
                            activeOpacity={0.8}
                        >
                            <LinearGradient colors={['#A855F7', '#9333EA']} style={styles.actionGradient}>
                                {updatingStatus ? <ActivityIndicator color={COLORS.WHITE} /> : <Text style={styles.actionButtonText}>Mark as Ready for Delivery</Text>}
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                );
            }

            if (currentStatus === 'ready') {
                return null;
            }

            return null;
        }

        // 2. RIDER ROLE
        if (isRider || user?.role === 'rider') {
            if (currentStatus === 'cancelled') return null;

            const tasks = getRiderTasksForOrder();
            const preferredTask = initialTaskType
                ? tasks.find((t) => t.taskType === initialTaskType)
                : undefined;
            const preferredIncomplete = preferredTask &&
                !['dropped_at_dhobi', 'delivered', 'completed'].includes((preferredTask.status || '').toLowerCase().trim()) &&
                preferredTask.response !== 'declined'
                ? preferredTask
                : undefined;
            const activeTask = preferredIncomplete || tasks.find(t => {
                const statusLower = (t.status || '').toLowerCase().trim();
                return statusLower !== 'dropped_at_dhobi' && statusLower !== 'delivered' && statusLower !== 'completed' && t.response !== 'declined';
            }) || preferredTask || tasks[0];

            if (!activeTask) return null;

            const isPickup = activeTask.taskType === 'pickup';
            const isPending = activeTask.response === 'pending';
            const isDeclined = activeTask.response === 'declined';
            const isDeliveryWaiting = activeTask.taskType === 'delivery' && activeTask.status === 'assigned' && currentStatus !== 'ready';
            const nextObj = getNextRiderStatus(activeTask);

            if (isPending) {
                return (
                    <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                        <View style={styles.bottomBarRow}>
                            {!activeTask.handoffRequired && (
                                <TouchableOpacity
                                    style={styles.fixedRejectBtn}
                                    onPress={() =>
                                        setConfirmModalConfig({
                                            visible: true,
                                            type: 'decline_task',
                                            taskType: activeTask.taskType,
                                        })
                                    }
                                    disabled={updatingRiderAction}
                                    activeOpacity={0.7}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                        <SvgXml xml={SVG_ICON.Cancel_Icon('#DC2626')} width={14} height={14} style={{ marginRight: 6 }} />
                                        <Text style={styles.fixedRejectBtnText}>Decline</Text>
                                    </View>
                                </TouchableOpacity>
                            )}

                            <TouchableOpacity
                                style={activeTask.handoffRequired ? styles.fixedFullBtnWrapper : styles.fixedPrimaryBtnWrapper}
                                onPress={() => handleRiderRespond(activeTask.taskType, 'accepted')}
                                disabled={updatingRiderAction}
                                activeOpacity={0.8}
                            >
                                <LinearGradient colors={['#3B82F6', '#2563EB']} style={styles.actionGradient}>
                                    {updatingRiderAction ? <ActivityIndicator color={COLORS.WHITE} /> : <Text style={styles.actionButtonText}>Accept Task</Text>}
                                </LinearGradient>
                            </TouchableOpacity>
                        </View>
                    </View>
                );
            }

            if (isDeliveryWaiting) {
                return null;
            }

            if (isDeclined) {
                return null;
            }

            // Guide Sections 5.3 & 11.2: Replacement rider with custody handoff must confirm handoff before progressing
            if (activeTask.handoffRequired) {
                return (
                    <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                        <TouchableOpacity
                            style={styles.fixedFullBtnWrapper}
                            onPress={() => handleRiderConfirmHandoff(activeTask.taskType, activeTask.assignmentVersion)}
                            disabled={updatingRiderAction}
                            activeOpacity={0.8}
                        >
                            <LinearGradient colors={['#F59E0B', '#D97706']} style={styles.actionGradient}>
                                {updatingRiderAction ? (
                                    <ActivityIndicator color={COLORS.WHITE} />
                                ) : (
                                    <Text style={styles.actionButtonText}>Confirm Custody Handoff</Text>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                );
            }

            const statusLower = (activeTask.status || '').toLowerCase().trim();
            // Guide Sections 5.3, 9 & 10: Explicit Start Journey triggers on-the-way notification & starts GPS
            const canStartPickupJourney =
                isPickup && ['assigned', 'arrived'].includes(statusLower) && !activeTask.journeyStartedAt;
            const canStartDeliveryJourney =
                !isPickup && statusLower === 'picked_up_from_dhobi' && currentStatus === 'ready' && !activeTask.journeyStartedAt;

            if (canStartPickupJourney || canStartDeliveryJourney) {
                return (
                    <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                        <TouchableOpacity
                            style={styles.fixedFullBtnWrapper}
                            onPress={() => handleRiderStartJourney(activeTask.taskType, activeTask.assignmentVersion)}
                            disabled={updatingRiderAction}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={isPickup ? ['#2563EB', '#1D4ED8'] : ['#7C3AED', '#6D28D9']}
                                style={styles.actionGradient}
                            >
                                {updatingRiderAction ? (
                                    <ActivityIndicator color={COLORS.WHITE} />
                                ) : (
                                    <Text style={styles.actionButtonText}>Start Journey</Text>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                );
            }

            // Rider COD Cash Collection logic (Guide Section 12.2: source amount from cashCollection.amount)
            const isPickupArrived = isPickup && (order?.pickupRider?.status === 'arrived' || statusLower === 'arrived');
            const method = (order?.paymentMethod || '').toLowerCase();
            const isCod = method === 'cod' || method === 'cash' || (Boolean(order?.cashCollection) && method !== 'online') || !!order?.cashCollectedAt;
            const isCashCollected =
                (order?.paymentStatus || '').toLowerCase() === 'cash_collected' ||
                (order?.cashCollection?.status || '').toLowerCase() === 'cash_collected' ||
                Boolean(order?.cashCollectedAt);
            const isPaymentCompleted =
                ['completed', 'paid'].includes((order?.paymentStatus || '').toLowerCase()) ||
                ['completed', 'paid'].includes((order?.cashCollection?.status || '').toLowerCase());
            const isCashPending = isCod && !isCashCollected && !isPaymentCompleted;
            const canCollectCash = isPickupArrived && isCashPending;
            const codAmount = order?.cashCollection?.amount;

            if (canCollectCash) {
                return (
                    <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                        <TouchableOpacity
                            style={styles.fixedFullBtnWrapper}
                            onPress={() =>
                                setConfirmModalConfig({
                                    visible: true,
                                    type: 'collect_cash',
                                    codAmount: codAmount ?? null,
                                })
                            }
                            disabled={collectingCash}
                            activeOpacity={0.8}
                        >
                            <LinearGradient colors={['#10B981', '#059669']} style={styles.actionGradient}>
                                {collectingCash ? (
                                    <ActivityIndicator color={COLORS.WHITE} />
                                ) : (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                        <SvgXml xml={SVG_ICON.Cash_Icon(COLORS.WHITE)} width={18} height={18} style={{ marginRight: 6 }} />
                                        <Text style={styles.actionButtonText}>
                                            {codAmount !== undefined && codAmount !== null
                                                ? `Collect Cash (₹${codAmount})`
                                                : 'Collect Cash'}
                                        </Text>
                                    </View>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                );
            }

            if (isCashCollected && !nextObj) {
                return null;
            }

            if (nextObj) {
                // Strict check: if this is a COD pickup task and cash has NOT been collected, do not show Mark Picked Up
                const isBlockedByPendingCash = isPickup && (nextObj.nextStatus === 'picked_up' || nextObj.nextStatus === 'picked_up_from_customer') && isCashPending;
                if (isBlockedByPendingCash) {
                    return null;
                }

                return (
                    <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                        <TouchableOpacity
                            style={styles.fixedFullBtnWrapper}
                            onPress={() => handleRiderAdvance(activeTask.taskType, nextObj.nextStatus)}
                            disabled={updatingRiderAction}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={isPickup ? ['#3B82F6', '#1D4ED8'] : ['#8B5CF6', '#6D28D9']}
                                style={styles.actionGradient}
                            >
                                {updatingRiderAction ? (
                                    <ActivityIndicator color={COLORS.WHITE} />
                                ) : (
                                    <Text style={styles.actionButtonText}>{nextObj.label}</Text>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                );
            }

            if (statusLower === 'dropped_at_dhobi' || statusLower === 'delivered' || statusLower === 'completed') {
                return null;
            }

            return null;
        }

        // 3. CUSTOMER ROLE
        if (currentStatus === 'cancelled') {
            if (loadingRefund) {
                return null;
            }
            const activeRefund = refundData || (order?.refundStatus && order.refundStatus !== 'none' ? {
                status: order.refundStatus,
                refundStatus: order.refundStatus,
            } : null);

            if (activeRefund) {
                return null;
            }

            if (isEligibleForRefund) {
                return (
                    <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                        <TouchableOpacity
                            style={styles.fixedFullBtnWrapper}
                            onPress={() => setRefundModalVisible(true)}
                            activeOpacity={0.8}
                        >
                            <LinearGradient colors={['#10B981', '#059669']} style={styles.actionGradient}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                    <SvgXml xml={SVG_ICON.Refund_Icon(COLORS.WHITE)} width={18} height={18} style={{ marginRight: 8 }} />
                                    <Text style={styles.actionButtonText}>Request Refund</Text>
                                </View>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                );
            }

            return null;
        }

        const isPaid = ['completed', 'paid'].includes((order.paymentStatus || '').toLowerCase());
        const isClothesDropped = order?.pickupRider?.status === 'dropped_at_dhobi';
        const canCancel = ['pending', 'accepted', 'in_progress'].includes(currentStatus) && !isClothesDropped && order?.cancellationRequest?.status !== 'pending';
        const hasPendingCancellation = order?.cancellationRequest?.status === 'pending';

        if (!isPaid) {
            const totalAmount = getOrderTotalAmount(order, user?.role);
            return (
                <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                    <View style={styles.bottomBarRow}>
                        {canCancel ? (
                            <TouchableOpacity
                                style={styles.fixedRejectBtn}
                                onPress={() => setCancelModalVisible(true)}
                                disabled={updatingStatus}
                                activeOpacity={0.7}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                    <SvgXml xml={SVG_ICON.Cancel_Icon('#DC2626')} width={14} height={14} style={{ marginRight: 6 }} />
                                    <Text style={styles.fixedRejectBtnText}>
                                        {currentStatus === 'pending' ? 'Cancel' : 'Req Cancel'}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        ) : null}

                        <TouchableOpacity
                            style={canCancel ? styles.fixedPrimaryBtnWrapper : styles.fixedFullBtnWrapper}
                            onPress={() => handlePayNow(order)}
                            disabled={paying}
                            activeOpacity={0.8}
                        >
                            <LinearGradient colors={['#10B981', '#059669']} style={styles.actionGradient}>
                                {paying ? (
                                    <ActivityIndicator color={COLORS.WHITE} />
                                ) : (
                                    <Text style={styles.actionButtonText}>Pay Now (₹{totalAmount})</Text>
                                )}
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </View>
            );
        }

        if (hasPendingCancellation) {
            return null;
        }

        if (canCancel) {
            return (
                <View style={[styles.fixedBottomBar, { paddingBottom: bottomBarPaddingBottom }]}>
                    <TouchableOpacity
                        style={styles.fixedFullRejectBtn}
                        onPress={() => setCancelModalVisible(true)}
                        disabled={updatingStatus}
                        activeOpacity={0.7}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                            <SvgXml xml={SVG_ICON.Cancel_Icon('#DC2626')} width={16} height={16} style={{ marginRight: 8 }} />
                            <Text style={styles.fixedRejectBtnText}>
                                {currentStatus === 'pending' ? 'Cancel Order' : 'Request Order Cancellation'}
                            </Text>
                        </View>
                    </TouchableOpacity>
                </View>
            );
        }

        return null;
    };

    const fixedBottomBarNode = renderFixedBottomActionBar();
    const hasFixedBottomBar = Boolean(fixedBottomBarNode);

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 50 : 20) }]}>
            <StatusBar barStyle="dark-content" />
            <Header
                title={`Order Details`}
                subtitle={`#${order._id?.slice(-8).toUpperCase()}`}
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            <ScrollView
                style={{ flex: 1 }}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{
                    flexGrow: 1,
                    paddingBottom: hasFixedBottomBar
                        ? 24
                        : Platform.OS === 'android'
                            ? Math.max(insets.bottom, 16) + 12
                            : (insets.bottom > 0 ? insets.bottom + 8 : 20)
                }}
            >
                <LinearGradient
                    colors={[COLORS.PURPLE_700, COLORS.PURPLE_300]}
                    style={styles.premiumHeader}
                >
                    <View style={styles.headerContent}>
                        <View style={[styles.statusBadgeUltra, { backgroundColor: statusColors[currentStatus] || COLORS.GRAY_400 }]}>
                            <Text style={styles.statusTextUltra}>{order.status?.toUpperCase()}</Text>
                        </View>
                        <Text style={styles.orderIdHeader}>{order.orderId}</Text>
                        <View style={styles.orderMetaRow}>
                            <SvgXml xml={SVG_ICON.clock_Icon(COLORS.PURPLE_100)} width={14} height={14} />
                            <Text style={styles.orderMetaText}>
                                {moment(order.createdAt).format('DD MMM YYYY, hh:mm A')}
                            </Text>
                        </View>
                    </View>
                </LinearGradient>

                <View style={styles.contentOverlay}>
                    {(() => {
                        const rawUser = order.userId as any;
                        const rawProvider = order.providerId as any;

                        const customerName = (typeof rawUser === 'object' && rawUser?.name) || (order as any).customerName || (order as any).userName || (order as any).name || 'Customer';
                        const customerMobile = (typeof rawUser === 'object' && rawUser?.mobile) || (order as any).customerMobile || (order as any).phone || (order as any).mobile || '';
                        const customerEmail = (typeof rawUser === 'object' && rawUser?.email) || (order as any).customerEmail || '';
                        const customerAddress = order.locations?.customer?.address || order.pickupAddress || '';

                        const providerName = (typeof rawProvider === 'object' && rawProvider?.name) || (order as any).providerName || 'Smart Dhobi Partner';
                        const providerMobile = (typeof rawProvider === 'object' && rawProvider?.mobile) || (order as any).providerMobile || '';
                        const providerEmail = (typeof rawProvider === 'object' && rawProvider?.email) || (order as any).providerEmail || '';
                        const providerAddress = order.locations?.dhobi?.address || (typeof rawProvider === 'object' && rawProvider?.address) || order.deliveryAddress || '';

                        if (isRider) {
                            return (
                                <View style={styles.premiumCard}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                        <Text style={styles.cardTitlePremium}>Order Contacts</Text>
                                        <View style={{ backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>
                                            <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.BLUE_600 }}>DISPATCH ASSIST</Text>
                                        </View>
                                    </View>

                                    {/* Customer Row */}
                                    <View style={{
                                        backgroundColor: '#F8FAFC',
                                        borderRadius: 14,
                                        padding: 12,
                                        borderWidth: 1,
                                        borderColor: '#E2E8F0',
                                        marginBottom: 10,
                                    }}>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                                                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#DBEAFE', justifyContent: 'center', alignItems: 'center', marginRight: 8 }}>
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.BLUE_600 }}>C</Text>
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.BLACK }} numberOfLines={1}>
                                                        {customerName}
                                                    </Text>
                                                    <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.BLUE_600 }}>Customer (Pickup & Delivery)</Text>
                                                </View>
                                            </View>
                                            {customerMobile ? (
                                                <TouchableOpacity
                                                    style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: '#BFDBFE' }}
                                                    onPress={() => Linking.openURL(`tel:${customerMobile}`)}
                                                >
                                                    <SvgXml xml={SVG_ICON.Call_Icon(COLORS.BLUE_600)} width={12} height={12} />
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.BLUE_600, marginLeft: 4 }}>Call Customer</Text>
                                                </TouchableOpacity>
                                            ) : null}
                                        </View>
                                        {customerAddress ? (
                                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 6 }}>
                                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.BLUE_600)} width={14} height={14} style={{ marginRight: 4, marginTop: 1 }} />
                                                <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600, flex: 1 }} numberOfLines={2}>
                                                    {customerAddress}
                                                </Text>
                                            </View>
                                        ) : null}
                                    </View>

                                    {/* Dhobi Store Row */}
                                    <View style={{
                                        backgroundColor: '#FAF5FF',
                                        borderRadius: 14,
                                        padding: 12,
                                        borderWidth: 1,
                                        borderColor: '#E9D5FF',
                                    }}>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                                                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#E9D5FF', justifyContent: 'center', alignItems: 'center', marginRight: 8 }}>
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.PURPLE_600 }}>D</Text>
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.BLACK }} numberOfLines={1}>
                                                        {providerName}
                                                    </Text>
                                                    <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.PURPLE_600 }}>Dhobi Store (Processing)</Text>
                                                </View>
                                            </View>
                                            {providerMobile ? (
                                                <TouchableOpacity
                                                    style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3E8FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: '#D8B4FE' }}
                                                    onPress={() => Linking.openURL(`tel:${providerMobile}`)}
                                                >
                                                    <SvgXml xml={SVG_ICON.Call_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600, marginLeft: 4 }}>Call Store</Text>
                                                </TouchableOpacity>
                                            ) : null}
                                        </View>
                                        {providerAddress ? (
                                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 6 }}>
                                                <SvgXml xml={SVG_ICON.Store_Icon(COLORS.PURPLE_600)} width={14} height={14} style={{ marginRight: 4, marginTop: 1 }} />
                                                <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600, flex: 1 }} numberOfLines={2}>
                                                    {providerAddress}
                                                </Text>
                                            </View>
                                        ) : null}
                                    </View>
                                </View>
                            );
                        }

                        const personName = isDhobi ? customerName : providerName;
                        const personMobile = isDhobi ? customerMobile : providerMobile;
                        const personEmail = isDhobi ? customerEmail : providerEmail;

                        return (
                            <View style={styles.premiumCard}>
                                <View style={styles.cardHeaderRow}>
                                    <Text style={styles.cardTitlePremium}>{isDhobi ? 'Customer Info' : 'Partner Info'}</Text>
                                    {personMobile ? (
                                        <TouchableOpacity
                                            style={styles.iconCircle}
                                            onPress={() => Linking.openURL(`tel:${personMobile}`)}
                                        >
                                            <SvgXml xml={SVG_ICON.Call_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                                        </TouchableOpacity>
                                    ) : null}
                                </View>
                                <View style={styles.userSection}>
                                    <LinearGradient
                                        colors={[COLORS.PURPLE_100, COLORS.PURPLE_50]}
                                        style={styles.avatarLarge}
                                    >
                                        <Text style={styles.avatarTextLarge}>
                                            {(personName || 'C')?.charAt(0).toUpperCase()}
                                        </Text>
                                    </LinearGradient>
                                    <View style={styles.userDetails}>
                                        <Text style={styles.nameHeader}>{personName}</Text>

                                        {personMobile ? (
                                            <TouchableOpacity
                                                style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}
                                                onPress={() => Linking.openURL(`tel:${personMobile}`)}
                                            >
                                                <SvgXml xml={SVG_ICON.Call_Icon(COLORS.GRAY_500)} width={13} height={13} />
                                                <Text style={[styles.phoneHeader, { marginLeft: 6 }]}>{personMobile}</Text>
                                            </TouchableOpacity>
                                        ) : null}

                                        {personEmail ? (
                                            <TouchableOpacity
                                                style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}
                                                onPress={() => Linking.openURL(`mailto:${personEmail}`)}
                                            >
                                                <SvgXml xml={SVG_ICON.mail_Icon(COLORS.GRAY_500)} width={13} height={13} />
                                                <Text style={[styles.phoneHeader, { marginLeft: 6, color: COLORS.PURPLE_600 }]} numberOfLines={1}>
                                                    {personEmail}
                                                </Text>
                                            </TouchableOpacity>
                                        ) : null}

                                        {isDhobi && customerAddress ? (
                                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 }}>
                                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.GRAY_500)} width={13} height={13} style={{ marginTop: 2 }} />
                                                <Text style={[styles.phoneHeader, { marginLeft: 6, flex: 1, color: COLORS.GRAY_600 }]} numberOfLines={2}>
                                                    {customerAddress}
                                                </Text>
                                            </View>
                                        ) : null}

                                        {!isDhobi && providerAddress ? (
                                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 }}>
                                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.GRAY_500)} width={13} height={13} style={{ marginTop: 2 }} />
                                                <Text style={[styles.phoneHeader, { marginLeft: 6, flex: 1 }]} numberOfLines={2}>
                                                    {providerAddress}
                                                </Text>
                                            </View>
                                        ) : null}
                                    </View>
                                </View>
                            </View>
                        );
                    })()}

                    {order.deliveryNotes ? (
                        <View style={styles.deliveryNotesCardStandalone}>
                            <View style={styles.deliveryNotesHeaderRow}>
                                <View style={styles.deliveryNotesIconCircle}>
                                    <SvgXml xml={SVG_ICON.Document_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={styles.deliveryNotesCardTitle}>Delivery Instructions</Text>
                                    <Text style={styles.deliveryNotesCardSub}>Customer note for pickup & delivery</Text>
                                </View>
                            </View>
                            <View style={styles.deliveryNotesContentBox}>
                                <Text style={styles.deliveryNotesCardText}>{order.deliveryNotes}</Text>
                            </View>
                        </View>
                    ) : null}

                    {/* Rider COD Cash Collection Banner Card - Prominent at top for Rider */}
                    {isRider && currentStatus !== 'cancelled' && (
                        (order?.paymentMethod || '').toLowerCase() === 'cod' ||
                        (order?.paymentMethod || '').toLowerCase() === 'cash' ||
                        (Boolean(order?.cashCollection) && (order?.paymentMethod || '').toLowerCase() !== 'online') ||
                        !!order?.cashCollectedAt
                    ) && (() => {
                        const isCashCollected =
                            (order?.paymentStatus || '').toLowerCase() === 'cash_collected' ||
                            (order?.cashCollection?.status || '').toLowerCase() === 'cash_collected' ||
                            Boolean(order?.cashCollectedAt);
                        const isPaymentCompleted =
                            ['completed', 'paid'].includes((order?.paymentStatus || '').toLowerCase()) ||
                            ['completed', 'paid'].includes((order?.cashCollection?.status || '').toLowerCase());
                        const isPickupArrived = (order?.pickupRider?.status || '').toLowerCase() === 'arrived';
                        const isDroppedAtDhobi = (order?.pickupRider?.status || '').toLowerCase() === 'dropped_at_dhobi';
                        const codAmount = order?.cashCollection?.amount ?? getOrderTotalAmount(order, user?.role);

                        return (
                            <View style={styles.codCardPremium}>
                                <View style={styles.codHeaderRow}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        <View style={{
                                            width: 36,
                                            height: 36,
                                            borderRadius: 18,
                                            backgroundColor: isPaymentCompleted ? '#DCFCE7' : isCashCollected ? '#EFF6FF' : '#FEF3C7',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            marginRight: 10,
                                        }}>
                                            <SvgXml
                                                xml={SVG_ICON.Cash_Icon(isPaymentCompleted ? '#15803D' : isCashCollected ? '#1D4ED8' : '#92400E')}
                                                width={20}
                                                height={20}
                                            />
                                        </View>
                                        <View>
                                            <Text style={styles.codTitle}>Cash to Collect (COD)</Text>
                                            <Text style={styles.codAmountText}>₹{codAmount}</Text>
                                        </View>
                                    </View>
                                    <View style={{
                                        backgroundColor: isPaymentCompleted ? '#DCFCE7' : isCashCollected ? '#EFF6FF' : '#FEF3C7',
                                        paddingHorizontal: 10,
                                        paddingVertical: 4,
                                        borderRadius: 8,
                                        borderWidth: 1,
                                        borderColor: isPaymentCompleted ? '#86EFAC' : isCashCollected ? '#BFDBFE' : '#FDE68A',
                                    }}>
                                        <Text style={{
                                            fontSize: 11,
                                            fontFamily: FONT_FAMILY_EXTRABOLD,
                                            color: isPaymentCompleted ? '#15803D' : isCashCollected ? '#1D4ED8' : '#B45309',
                                        }}>
                                            {isPaymentCompleted ? 'VERIFIED' : isCashCollected ? 'COLLECTED' : 'PENDING'}
                                        </Text>
                                    </View>
                                </View>
                                <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#FDE68A' }}>
                                    <Text style={styles.codSub}>
                                        {isPaymentCompleted
                                            ? `Cash payment of ₹${codAmount} has been verified by Admin.`
                                            : isCashCollected
                                                ? `₹${codAmount} collected from customer. Awaiting Admin verification.`
                                                : isPickupArrived
                                                    ? `Please collect ₹${codAmount} in cash from customer now before picking up clothes.`
                                                    : isDroppedAtDhobi
                                                        ? `Cash collection was ₹${codAmount} (pending).`
                                                        : `Collect ₹${codAmount} in cash from customer upon arriving at customer's address.`}
                                    </Text>
                                </View>
                            </View>
                        );
                    })()}

                    {/* Collapsible Items Ordered Card */}
                    <View style={styles.premiumCard}>
                        <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={toggleItems}
                            style={[styles.cardHeaderRow, { marginBottom: isItemsExpanded ? 14 : 0 }]}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <Text style={styles.cardTitlePremium}>Items Ordered</Text>
                                <View style={styles.itemCountBadge}>
                                    <Text style={styles.itemCountText}>{order.services?.length || 0} Items</Text>
                                </View>
                            </View>

                            <View style={styles.cardHeaderToggleBtn}>
                                <Text style={styles.cardHeaderToggleText}>{isItemsExpanded ? 'Collapse' : 'View All'}</Text>
                                <SvgXml
                                    xml={isItemsExpanded ? SVG_ICON.chevron_up(COLORS.PURPLE_700) : SVG_ICON.chevron_down(COLORS.PURPLE_700)}
                                    width={12}
                                    height={12}
                                />
                            </View>
                        </TouchableOpacity>

                        {!isItemsExpanded ? (
                            <TouchableOpacity
                                activeOpacity={0.7}
                                onPress={toggleItems}
                                style={styles.compactPreviewBox}
                            >
                                <View style={{ flex: 1, paddingRight: 8 }}>
                                    <Text style={styles.compactPreviewTitle} numberOfLines={1}>
                                        {order.services?.[0]?.name ? `${order.services[0].name} (x${order.services[0].quantity || 1})` : 'Services'}
                                        {(order.services?.length || 0) > 1 ? ` + ${(order.services?.length || 0) - 1} more` : ''}
                                    </Text>
                                    <Text style={styles.compactPreviewSub}>Tap to expand item breakdown</Text>
                                </View>
                                {user?.role !== 'rider' && (
                                    <Text style={styles.compactPreviewPrice}>₹{getOrderTotalAmount(order, user?.role)}</Text>
                                )}
                            </TouchableOpacity>
                        ) : (
                            <>
                                {order.services?.map((item: any, i: number) => (
                                    <View key={i} style={styles.premiumItemRow}>
                                        <View style={styles.itemInfo}>
                                            <Text style={styles.premiumItemName}>{item.name}</Text>
                                            <Text style={styles.premiumItemQty}>Qty: {item.quantity || 1}</Text>
                                        </View>
                                        {user?.role !== 'rider' && (
                                            <Text style={styles.premiumItemPrice}>₹{getItemTotalPrice(item, user?.role)}</Text>
                                        )}
                                    </View>
                                ))}

                                {user?.role !== 'rider' && (
                                    <View style={styles.totalSectionPremium}>
                                        <Text style={styles.totalLabelPremium}>Total Amount</Text>
                                        <Text style={styles.totalValuePremium}>₹{getOrderTotalAmount(order, user?.role)}</Text>
                                    </View>
                                )}
                            </>
                        )}
                    </View>

                    {user?.role !== 'rider' && (
                        <View style={styles.premiumCard}>
                            <View style={styles.cardHeaderRow}>
                                <Text style={styles.cardTitlePremium}>Payment Details</Text>
                                <View style={[
                                    styles.statusBadgeUltra,
                                    {
                                        backgroundColor: (order.paymentStatus === 'completed' || order.paymentStatus === 'paid')
                                            ? COLORS.GREEN_600
                                            : COLORS.AMBER_500,
                                        marginBottom: 0
                                    }
                                ]}>
                                    <Text style={styles.statusTextUltra}>
                                        {(order.paymentStatus || 'PENDING').toUpperCase()}
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.premiumItemRow}>
                                <Text style={styles.detailLabel}>Total Paid / Due</Text>
                                <Text style={[styles.premiumItemPrice, { color: COLORS.PURPLE_600, fontSize: 18 }]}>₹{getOrderTotalAmount(order, user?.role)}</Text>
                            </View>

                            {/* {order.razorpayOrderId ? (
                                <View style={[styles.premiumItemRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                                    <Text style={styles.detailLabel}>Razorpay Ref ID</Text>
                                    <Text style={[styles.premiumItemName, { fontSize: 12, color: COLORS.GRAY_600, fontFamily: FONT_FAMILY_SEMIBOLD }]}>
                                        {order.razorpayOrderId}
                                    </Text>
                                </View>
                            ) : null} */}

                            {!isDhobi && !['completed', 'paid'].includes((order.paymentStatus || '').toLowerCase()) && order.status !== 'cancelled' && (
                                <View style={{ marginTop: 10, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#FEF3C7', borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}>
                                    <SvgXml xml={SVG_ICON.clock_Icon(COLORS.AMBER_600)} width={16} height={16} />
                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.AMBER_800, marginLeft: 8 }}>
                                        Payment Pending · Pay securely using the button below
                                    </Text>
                                </View>
                            )}
                        </View>
                    )}


                    {/* Unified Route & Locations with Collapsible Map */}
                    {(() => {
                        const rawProvider = order.providerId as any;
                        const pCoords = (order as any).pickupLocation?.coordinates;
                        const dCoords = (order as any).deliveryLocation?.coordinates;
                        const provCoords = typeof rawProvider === 'object' && Array.isArray(rawProvider?.location?.coordinates) ? rawProvider.location.coordinates : null;

                        const customerAddress = order.locations?.customer?.address || order.pickupAddress || 'Customer Address';
                        const dhobiAddress = order.locations?.dhobi?.address || (typeof rawProvider === 'object' && rawProvider?.address) || order.deliveryAddress || 'Dhobi Store Address';

                        const pLon = (order.locations?.customer?.longitude != null)
                            ? order.locations.customer.longitude
                            : (Array.isArray(pCoords) && pCoords.length === 2 && typeof pCoords[0] === 'number') ? pCoords[0] : 75.135565;
                        const pLat = (order.locations?.customer?.latitude != null)
                            ? order.locations.customer.latitude
                            : (Array.isArray(pCoords) && pCoords.length === 2 && typeof pCoords[1] === 'number') ? pCoords[1] : 21.9401483;

                        const dLon = (order.locations?.dhobi?.longitude != null)
                            ? order.locations.dhobi.longitude
                            : (Array.isArray(dCoords) && dCoords.length === 2 && typeof dCoords[0] === 'number')
                                ? dCoords[0]
                                : (provCoords && typeof provCoords[0] === 'number') ? provCoords[0] : pLon;
                        const dLat = (order.locations?.dhobi?.latitude != null)
                            ? order.locations.dhobi.latitude
                            : (Array.isArray(dCoords) && dCoords.length === 2 && typeof dCoords[1] === 'number')
                                ? dCoords[1]
                                : (provCoords && typeof provCoords[1] === 'number') ? provCoords[1] : pLat;

                        const getDistanceText = (lat1: number, lon1: number, lat2: number, lon2: number) => {
                            if (!lat1 || !lon1 || !lat2 || !lon2) return '≈ 0 km';
                            if (lat1 === lat2 && lon1 === lon2) return '≈ 0 km';
                            const R = 6371;
                            const dLatVal = (lat2 - lat1) * Math.PI / 180;
                            const dLonVal = (lon2 - lon1) * Math.PI / 180;
                            const a = Math.sin(dLatVal / 2) * Math.sin(dLatVal / 2) +
                                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                                Math.sin(dLonVal / 2) * Math.sin(dLonVal / 2);
                            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                            const dist = R * c;
                            return dist < 1 ? `≈ ${Math.round(dist * 1000)} m` : `≈ ${dist.toFixed(1)} km`;
                        };

                        const distanceStr = getDistanceText(pLat, pLon, dLat, dLon);

                        return (
                            <View style={styles.premiumCard}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                    <View>
                                        <Text style={styles.cardTitlePremium}>Route & Locations</Text>
                                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, marginTop: 2 }}>
                                            Distance: {distanceStr} apart
                                        </Text>
                                    </View>

                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={toggleMap}
                                        style={styles.cardHeaderToggleBtn}
                                    >
                                        <SvgXml
                                            xml={isMapExpanded ? SVG_ICON.chevron_up(COLORS.PURPLE_700) : SVG_ICON.chevron_down(COLORS.PURPLE_700)}
                                            width={12}
                                            height={12}
                                        />
                                        <Text style={styles.cardHeaderToggleText}>{isMapExpanded ? 'Hide Map' : 'View Map'}</Text>
                                    </TouchableOpacity>
                                </View>

                                <View style={styles.trackingContainer}>
                                    <View style={styles.trackingLine} />

                                    {/* Pickup Location - Customer Address */}
                                    <View style={styles.trackingPoint}>
                                        <View
                                            style={[
                                                styles.dotLarge,
                                                { backgroundColor: COLORS.PURPLE_600 },
                                            ]}
                                        />

                                        <View style={styles.trackingText}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                                <Text style={styles.trackingLabel}>
                                                    1. Pickup from Customer
                                                </Text>
                                                <TouchableOpacity onPress={() => openMapAtTarget('customer')} activeOpacity={0.7}>
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: '#059669' }}>
                                                        View on Map
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>

                                            <Text style={styles.trackingValue} numberOfLines={2}>
                                                {customerAddress}
                                            </Text>

                                            {order.pickupTime ? (() => {
                                                const isDropped = order?.pickupRider?.status === 'dropped_at_dhobi';
                                                const isPicked = order?.pickupRider?.status === 'picked_up' || isDropped || ['in_progress', 'ready', 'delivered', 'completed'].includes(currentStatus);
                                                const droppedAt = order?.pickupRider?.droppedAt;
                                                const pickedAt = order?.pickupRider?.pickedUpAt;

                                                let timeLabel = moment(order.pickupTime).format('ddd, hh:mm A');
                                                if (droppedAt) {
                                                    timeLabel = `Dropped: ${moment(droppedAt).format('DD MMM, hh:mm A')}`;
                                                } else if (pickedAt) {
                                                    timeLabel = `Picked: ${moment(pickedAt).format('DD MMM, hh:mm A')}`;
                                                } else if (isPicked) {
                                                    timeLabel = `Picked up · Slot: ${moment(order.pickupTime).format('ddd, hh:mm A')}`;
                                                } else {
                                                    timeLabel = `Slot: ${moment(order.pickupTime).format('ddd, hh:mm A')}`;
                                                }

                                                return (
                                                    <View style={styles.timeBadge}>
                                                        <Text style={styles.timeBadgeText}>
                                                            {timeLabel}
                                                        </Text>
                                                    </View>
                                                );
                                            })() : null}
                                        </View>
                                    </View>

                                    {/* Dhobi / Store Location */}
                                    <View style={[styles.trackingPoint, { marginTop: 18 }]}>
                                        <View
                                            style={[
                                                styles.dotLarge,
                                                { backgroundColor: COLORS.BLUE_600 },
                                            ]}
                                        />

                                        <View style={styles.trackingText}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                                                <Text style={styles.trackingLabel}>
                                                    2. Dhobi Partner Store
                                                </Text>
                                                <TouchableOpacity onPress={() => openMapAtTarget('dhobi')} activeOpacity={0.7}>
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600 }}>
                                                        View on Map
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>

                                            <Text style={styles.trackingValue} numberOfLines={2}>
                                                {dhobiAddress}
                                            </Text>
                                            {typeof rawProvider === 'object' && rawProvider?.name ? (
                                                <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, marginTop: 2 }}>
                                                    {rawProvider.name}
                                                </Text>
                                            ) : null}
                                        </View>
                                    </View>

                                    {/* Delivery Location - Customer Address */}
                                    <View style={[styles.trackingPoint, { marginTop: 18 }]}>
                                        <View
                                            style={[
                                                styles.dotLarge,
                                                { backgroundColor: COLORS.GREEN_600 },
                                            ]}
                                        />

                                        <View style={styles.trackingText}>
                                            <Text style={styles.trackingLabel}>
                                                3. Delivery to Customer
                                            </Text>

                                            <Text style={styles.trackingValue} numberOfLines={2}>
                                                {customerAddress}
                                            </Text>

                                            {order.deliveryTime ? (() => {
                                                const isDelivered = ['completed', 'delivered'].includes(currentStatus) || order?.deliveryRider?.status === 'delivered';
                                                const deliveredAt = order?.deliveryRider?.deliveredAt;
                                                const isEarly = isDelivered && moment().isBefore(moment(order.deliveryTime));

                                                let timeLabel = moment(order.deliveryTime).format('ddd, hh:mm A');
                                                if (isDelivered) {
                                                    if (deliveredAt) {
                                                        timeLabel = `Delivered: ${moment(deliveredAt).format('DD MMM, hh:mm A')}`;
                                                    } else if (isEarly) {
                                                        timeLabel = `Delivered Early (Slot: ${moment(order.deliveryTime).format('ddd, hh:mm A')})`;
                                                    } else {
                                                        timeLabel = `Delivered: ${moment(order.deliveryTime).format('ddd, hh:mm A')}`;
                                                    }
                                                } else {
                                                    timeLabel = `Slot: ${moment(order.deliveryTime).format('ddd, hh:mm A')}`;
                                                }

                                                return (
                                                    <View
                                                        style={[
                                                            styles.timeBadge,
                                                            { backgroundColor: isDelivered ? '#DCFCE7' : COLORS.GREEN_50 },
                                                        ]}
                                                    >
                                                        <Text
                                                            style={[
                                                                styles.timeBadgeText,
                                                                { color: isDelivered ? '#15803D' : COLORS.GREEN_700 },
                                                            ]}
                                                        >
                                                            {timeLabel}
                                                        </Text>
                                                    </View>
                                                );
                                            })() : null}
                                        </View>
                                    </View>
                                </View>

                                {/* Collapsible Native Google Map with Live Tracking */}
                                {!isMapExpanded ? (
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={toggleMap}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            backgroundColor: '#F3E8FF',
                                            borderRadius: 12,
                                            paddingVertical: 10,
                                            marginTop: 14,
                                            gap: 6
                                        }}
                                    >
                                        <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={14} height={14} />
                                        <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_700 }}>
                                            {trackingSnapshot?.available && !trackingSnapshot?.stale
                                                ? `Show Live Tracking Map (${distanceStr})`
                                                : `Show Route Map (${distanceStr})`}
                                        </Text>
                                    </TouchableOpacity>
                                ) : (
                                    <OrderLiveMap
                                        customerCoord={{
                                            latitude: pLat,
                                            longitude: pLon,
                                            address: customerAddress,
                                        }}
                                        dhobiCoord={{
                                            latitude: dLat,
                                            longitude: dLon,
                                            address: dhobiAddress,
                                        }}
                                        trackingSnapshot={trackingSnapshot}
                                        activeLeg={trackingSnapshot?.taskType ?? null}
                                        distanceLabel={distanceStr}
                                        initialFocus={mapInitialFocus}
                                        focusTick={mapFocusTick}
                                        onHideMap={toggleMap}
                                        onOpenDirections={
                                            isRider
                                                ? (lat, lng, label) => {
                                                      const url = Platform.select({
                                                          ios: `maps://app?daddr=${lat},${lng}`,
                                                          android: `google.navigation:q=${lat},${lng}`,
                                                      });
                                                      if (url) {
                                                          Linking.openURL(url).catch(() =>
                                                              Linking.openURL(
                                                                  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&q=${encodeURIComponent(label)}`
                                                              )
                                                          );
                                                      }
                                                  }
                                                : undefined
                                        }
                                    />
                                )}
                            </View>
                        );
                    })()}


                    {/* Rider & Dispatch Details (Deduplicated if same partner) */}
                    {(() => {
                        const hasPickupRider = !!(
                            order.pickupRider &&
                            order.pickupRider.riderId != null &&
                            order.pickupRider.status !== 'unassigned'
                        );

                        const hasDeliveryRider = !!(
                            order.deliveryRider &&
                            order.deliveryRider.riderId != null &&
                            order.deliveryRider.status !== 'unassigned'
                        );

                        if (isRider || (!hasPickupRider && !hasDeliveryRider)) return null;

                        const pickupRiderObj = typeof order.pickupRider?.riderId === 'object' ? (order.pickupRider?.riderId as any) : null;
                        const deliveryRiderObj = typeof order.deliveryRider?.riderId === 'object' ? (order.deliveryRider?.riderId as any) : null;

                        const pId = pickupRiderObj?._id || pickupRiderObj?.id || order.pickupRider?.riderId;
                        const dId = deliveryRiderObj?._id || deliveryRiderObj?.id || order.deliveryRider?.riderId;
                        const pName = pickupRiderObj?.name;
                        const dName = deliveryRiderObj?.name;

                        const isSameRider = hasPickupRider && hasDeliveryRider && (
                            (pId && dId && String(pId) === String(dId)) ||
                            (pName && dName && pName === dName)
                        );

                        const riderObj = pickupRiderObj || deliveryRiderObj;
                        const riderName = riderObj?.name || 'Assigned Rider';
                        const riderMobile = riderObj?.mobile || '';

                        if (isSameRider) {
                            return (
                                <View style={styles.premiumCard}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                        <View>
                                            <Text style={styles.cardTitlePremium}>Assigned Delivery Partner</Text>
                                            <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, marginTop: 2 }}>
                                                Handling both Pickup & Drop
                                            </Text>
                                        </View>
                                        <View style={{ backgroundColor: '#F3E8FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
                                            <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.PURPLE_700 }}>SAME PARTNER</Text>
                                        </View>
                                    </View>

                                    {/* Single Rider Contact Row */}
                                    <View style={{
                                        flexDirection: 'row',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        backgroundColor: '#FAF5FF',
                                        borderWidth: 1,
                                        borderColor: '#E9D5FF',
                                        padding: 12,
                                        borderRadius: 14,
                                        marginBottom: 12
                                    }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                                            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#E9D5FF', justifyContent: 'center', alignItems: 'center', marginRight: 10 }}>
                                                <SvgXml xml={SVG_ICON.Bike_Icon(COLORS.PURPLE_700)} width={20} height={20} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={{ fontSize: 14, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.GRAY_900 }}>{riderName}</Text>
                                                {riderMobile ? (
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, marginTop: 1 }}>{riderMobile}</Text>
                                                ) : null}
                                                {(riderObj?.vehicleType || riderObj?.vehicleNumber) ? (
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_700, marginTop: 2 }}>
                                                        {[riderObj?.vehicleType ? String(riderObj.vehicleType).toUpperCase() : null, riderObj?.vehicleNumber].filter(Boolean).join(' · ')}
                                                    </Text>
                                                ) : null}
                                            </View>
                                        </View>

                                        {riderMobile ? (
                                            <TouchableOpacity
                                                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.PURPLE_600, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 }}
                                                onPress={() => Linking.openURL(`tel:${riderMobile}`)}
                                                activeOpacity={0.8}
                                            >
                                                <SvgXml xml={SVG_ICON.Call_Icon(COLORS.WHITE)} width={13} height={13} />
                                                <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.WHITE, marginLeft: 5 }}>Call Rider</Text>
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>

                                    {/* Leg Statuses in 2 clean side-by-side badges */}
                                    {(() => {
                                        const formatLegStatus = (status?: string) => {
                                            if (!status) return 'ASSIGNED';
                                            const s = status.toLowerCase().replace(/_/g, ' ').trim();
                                            if (s === 'dropped at dhobi' || s === 'dropped_at_dhobi') return 'AT DHOBI';
                                            if (s === 'out for delivery' || s === 'out_for_delivery') return 'ON WAY';
                                            if (s === 'picked up' || s === 'picked_up') return 'PICKED UP';
                                            if (s === 'delivered') return 'DELIVERED';
                                            if (s === 'assigned') return 'ASSIGNED';
                                            if (s === 'accepted') return 'ACCEPTED';
                                            return s.toUpperCase();
                                        };

                                        return (
                                            <View style={{ flexDirection: 'row', gap: 10 }}>
                                                {/* Pickup Leg */}
                                                <View style={{
                                                    flex: 1,
                                                    backgroundColor: '#FAF5FF',
                                                    borderWidth: 1,
                                                    borderColor: '#E9D5FF',
                                                    borderRadius: 12,
                                                    padding: 10
                                                }}>
                                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.PURPLE_800, flexShrink: 0 }}>
                                                            Pickup Leg
                                                        </Text>
                                                        <View style={{
                                                            backgroundColor: '#EDE9FE',
                                                            paddingHorizontal: 6,
                                                            paddingVertical: 2,
                                                            borderRadius: 6,
                                                            flexShrink: 1,
                                                            marginLeft: 4
                                                        }}>
                                                            <Text
                                                                numberOfLines={1}
                                                                style={{ fontSize: 9, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.PURPLE_700 }}
                                                            >
                                                                {formatLegStatus(order.pickupRider!.status)}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                    {order.pickupRider!.droppedAt ? (
                                                        <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600 }}>
                                                            Dropped: {moment(order.pickupRider!.droppedAt).format('DD MMM, hh:mm A')}
                                                        </Text>
                                                    ) : order.pickupRider!.pickedUpAt ? (
                                                        <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600 }}>
                                                            Picked: {moment(order.pickupRider!.pickedUpAt).format('DD MMM, hh:mm A')}
                                                        </Text>
                                                    ) : (
                                                        <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_400 }}>Assigned</Text>
                                                    )}
                                                </View>

                                                {/* Delivery Leg */}
                                                <View style={{
                                                    flex: 1,
                                                    backgroundColor: '#F0FDF4',
                                                    borderWidth: 1,
                                                    borderColor: '#BBF7D0',
                                                    borderRadius: 12,
                                                    padding: 10
                                                }}>
                                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                                                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.GREEN_900, flexShrink: 0 }}>
                                                            Delivery Leg
                                                        </Text>
                                                        <View style={{
                                                            backgroundColor: '#DCFCE7',
                                                            paddingHorizontal: 6,
                                                            paddingVertical: 2,
                                                            borderRadius: 6,
                                                            flexShrink: 1,
                                                            marginLeft: 4
                                                        }}>
                                                            <Text
                                                                numberOfLines={1}
                                                                style={{ fontSize: 9, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.GREEN_800 }}
                                                            >
                                                                {formatLegStatus(order.deliveryRider!.status)}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                    {order.deliveryRider!.deliveredAt ? (
                                                        <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GREEN_700 }}>
                                                            Delivered: {moment(order.deliveryRider!.deliveredAt).format('DD MMM, hh:mm A')}
                                                        </Text>
                                                    ) : order.deliveryRider!.pickedUpAt ? (
                                                        <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600 }}>
                                                            Picked: {moment(order.deliveryRider!.pickedUpAt).format('DD MMM, hh:mm A')}
                                                        </Text>
                                                    ) : (
                                                        <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_400 }}>
                                                            {order.deliveryRider!.response ? order.deliveryRider!.response.toUpperCase() : 'Assigned'}
                                                        </Text>
                                                    )}
                                                </View>
                                            </View>
                                        );
                                    })()}
                                </View>
                            );
                        }

                        // Different riders: render distinct pickup & delivery cards
                        return (
                            <View style={styles.premiumCard}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                                    <Text style={styles.cardTitlePremium}>Rider & Dispatch Details</Text>
                                    <View style={{ backgroundColor: '#F3E8FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
                                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.PURPLE_600 }}>DISPATCH LIVE</Text>
                                    </View>
                                </View>

                                {hasPickupRider ? (
                                    <View style={{
                                        backgroundColor: '#FAF5FF',
                                        borderRadius: 16,
                                        borderWidth: 1,
                                        borderColor: '#E9D5FF',
                                        padding: 14,
                                        marginBottom: hasDeliveryRider ? 14 : 0
                                    }}>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#E9D5FF', justifyContent: 'center', alignItems: 'center', marginRight: 8 }}>
                                                    <SvgXml xml={SVG_ICON.Check_Circle(COLORS.PURPLE_600)} width={16} height={16} />
                                                </View>
                                                <Text style={{ fontSize: 14, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.PURPLE_800 }}>Pickup Partner</Text>
                                            </View>
                                            <View style={{ backgroundColor: COLORS.PURPLE_600, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                                                <Text style={{ fontSize: 10, color: COLORS.WHITE, fontFamily: FONT_FAMILY_EXTRABOLD, letterSpacing: 0.5 }}>
                                                    {(order.pickupRider!.status || 'Assigned').replace(/_/g, ' ').toUpperCase()}
                                                </Text>
                                            </View>
                                        </View>

                                        {pickupRiderObj?.name ? (
                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.WHITE, padding: 10, borderRadius: 10, marginBottom: 10 }}>
                                                <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_800 }}>
                                                    {pickupRiderObj.name}
                                                </Text>
                                                {pickupRiderObj?.mobile ? (
                                                    <TouchableOpacity
                                                        style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3E8FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}
                                                        onPress={() => Linking.openURL(`tel:${pickupRiderObj.mobile}`)}
                                                    >
                                                        <SvgXml xml={SVG_ICON.Call_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                                                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600, marginLeft: 4 }}>Call Rider</Text>
                                                    </TouchableOpacity>
                                                ) : null}
                                            </View>
                                        ) : null}
                                    </View>
                                ) : null}

                                {hasDeliveryRider ? (
                                    <View style={{
                                        backgroundColor: '#F0FDF4',
                                        borderRadius: 16,
                                        borderWidth: 1,
                                        borderColor: '#BBF7D0',
                                        padding: 14
                                    }}>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#DCFCE7', justifyContent: 'center', alignItems: 'center', marginRight: 8 }}>
                                                    <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)} width={16} height={16} />
                                                </View>
                                                <Text style={{ fontSize: 14, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.GREEN_900 }}>Delivery Partner</Text>
                                            </View>
                                            <View style={{ backgroundColor: COLORS.GREEN_600, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                                                <Text style={{ fontSize: 10, color: COLORS.WHITE, fontFamily: FONT_FAMILY_EXTRABOLD, letterSpacing: 0.5 }}>
                                                    {(order.deliveryRider!.status || 'Assigned').replace(/_/g, ' ').toUpperCase()}
                                                </Text>
                                            </View>
                                        </View>

                                        {deliveryRiderObj?.name ? (
                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.WHITE, padding: 10, borderRadius: 10, marginBottom: 10 }}>
                                                <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_800 }}>
                                                    {deliveryRiderObj.name}
                                                </Text>
                                                {deliveryRiderObj?.mobile ? (
                                                    <TouchableOpacity
                                                        style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}
                                                        onPress={() => Linking.openURL(`tel:${deliveryRiderObj.mobile}`)}
                                                    >
                                                        <SvgXml xml={SVG_ICON.Call_Icon(COLORS.GREEN_600)} width={12} height={12} />
                                                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GREEN_700, marginLeft: 4 }}>Call Rider</Text>
                                                    </TouchableOpacity>
                                                ) : null}
                                            </View>
                                        ) : null}
                                    </View>
                                ) : null}
                            </View>
                        );
                    })()}

                    {timeline && timeline.length > 0 ? (() => {
                        const latestTimelineItem = timeline[timeline.length - 1];

                        return (
                            <View style={styles.premiumCard}>
                                <TouchableOpacity
                                    activeOpacity={0.7}
                                    onPress={toggleTimeline}
                                >
                                    {/* Header Row */}
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Text style={styles.cardTitlePremium}>Order Activity Timeline</Text>

                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                            <View style={{ backgroundColor: COLORS.PURPLE_50, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                                                <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600 }}>
                                                    {timeline.length} Updates
                                                </Text>
                                            </View>
                                            <View style={{
                                                width: 28,
                                                height: 28,
                                                borderRadius: 14,
                                                backgroundColor: COLORS.PURPLE_50,
                                                justifyContent: 'center',
                                                alignItems: 'center'
                                            }}>
                                                <SvgXml
                                                    xml={isTimelineOpen ? SVG_ICON.chevron_up(COLORS.PURPLE_600) : SVG_ICON.chevron_down(COLORS.PURPLE_600)}
                                                    width={16}
                                                    height={16}
                                                />
                                            </View>
                                        </View>
                                    </View>

                                    {/* Latest Status Pill with Green Tick */}
                                    {latestTimelineItem ? (
                                        <View style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            marginTop: 10,
                                            backgroundColor: '#F8FAFC',
                                            paddingHorizontal: 12,
                                            paddingVertical: 8,
                                            borderRadius: 12,
                                            borderWidth: 1,
                                            borderColor: '#E2E8F0',
                                        }}>
                                            <SvgXml
                                                xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)}
                                                width={16}
                                                height={16}
                                                style={{ marginRight: 8 }}
                                            />
                                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600, flex: 1 }} numberOfLines={1}>
                                                Latest: <Text style={{ fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_800 }}>{latestTimelineItem.action}</Text>
                                            </Text>
                                            <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, marginLeft: 8 }}>
                                                {moment(latestTimelineItem.timestamp).format('hh:mm A')}
                                            </Text>
                                        </View>
                                    ) : null}
                                </TouchableOpacity>

                                {isTimelineOpen ? (
                                    <View style={{ marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingLeft: 4 }}>
                                        {[...timeline].reverse().map((item: any, index: number, arr: any[]) => {
                                            const isLast = index === arr.length - 1;

                                            const roleColor =
                                                item.role === 'user' ? COLORS.BLUE_600 :
                                                    item.role === 'dhobi' ? COLORS.PURPLE_600 :
                                                        item.role === 'rider' ? COLORS.AMBER_600 :
                                                            item.role === 'system' ? COLORS.GRAY_600 :
                                                                COLORS.GREEN_600;

                                            const roleBg =
                                                item.role === 'user' ? '#EFF6FF' :
                                                    item.role === 'dhobi' ? '#FAF5FF' :
                                                        item.role === 'rider' ? '#FFFBEB' :
                                                            item.role === 'system' ? COLORS.GRAY_100 :
                                                                '#F0FDF4';

                                            const roleLabel =
                                                item.role === 'user' ? 'Customer' :
                                                    item.role === 'dhobi' ? 'Dhobi' :
                                                        item.role === 'rider' ? 'Rider' :
                                                            item.role === 'system' ? 'System' :
                                                                'Admin';

                                            return (
                                                <View key={item._id || index} style={{ flexDirection: 'row', marginBottom: 16, position: 'relative' }}>
                                                    {!isLast && (
                                                        <View
                                                            style={{
                                                                position: 'absolute',
                                                                left: 11,
                                                                top: 24,
                                                                bottom: -16,
                                                                width: 2,
                                                                backgroundColor: COLORS.GRAY_200,
                                                                zIndex: 0,
                                                            }}
                                                        />
                                                    )}

                                                    <View
                                                        style={{
                                                            width: 24,
                                                            height: 24,
                                                            borderRadius: 12,
                                                            backgroundColor: roleBg,
                                                            borderWidth: 2,
                                                            borderColor: roleColor,
                                                            justifyContent: 'center',
                                                            alignItems: 'center',
                                                            marginRight: 12,
                                                            zIndex: 1,
                                                        }}
                                                    >
                                                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: roleColor }} />
                                                    </View>

                                                    <View style={{ flex: 1, backgroundColor: '#F8FAFC', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E2E8F0' }}>
                                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                                            <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.BLACK, flex: 1, marginRight: 8 }}>
                                                                {item.action}
                                                            </Text>
                                                            <View style={{ backgroundColor: roleBg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1, borderColor: roleColor + '30' }}>
                                                                <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: roleColor }}>
                                                                    {roleLabel}
                                                                </Text>
                                                            </View>
                                                        </View>

                                                        {item.userName ? (
                                                            <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600, marginBottom: 2 }}>
                                                                By: <Text style={{ fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_800 }}>{item.userName}</Text>
                                                            </Text>
                                                        ) : null}

                                                        {item.remarks ? (
                                                            <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, fontStyle: 'italic', marginBottom: 4 }}>
                                                                "{item.remarks}"
                                                            </Text>
                                                        ) : null}

                                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                                                            <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, flexShrink: 1 }}>
                                                                {moment(item.timestamp).format('DD MMM YYYY, hh:mm A')}
                                                            </Text>
                                                            {item.newStatus ? (
                                                                <View style={{ backgroundColor: COLORS.GRAY_200, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start' }}>
                                                                    <Text style={{ fontSize: 9, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_700 }}>
                                                                        STATUS: {item.newStatus.toUpperCase().replace(/_/g, ' ')}
                                                                    </Text>
                                                                </View>
                                                            ) : null}
                                                        </View>
                                                    </View>
                                                </View>
                                            );
                                        })}

                                        <TouchableOpacity
                                            activeOpacity={0.7}
                                            onPress={toggleTimeline}
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                paddingVertical: 12,
                                                borderRadius: 14,
                                                backgroundColor: COLORS.PURPLE_50,
                                                borderWidth: 1,
                                                borderColor: '#E9D5FF',
                                                marginTop: 4,
                                                gap: 8,
                                            }}
                                        >
                                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600 }}>
                                                Collapse Activity Timeline
                                            </Text>
                                            <SvgXml xml={SVG_ICON.chevron_up(COLORS.PURPLE_600)} width={14} height={14} />
                                        </TouchableOpacity>
                                    </View>
                                ) : null}
                            </View>
                        );
                    })() : null}

                    {/* Dhobi Status Notice in ScrollView */}
                    {isDhobi && (
                        (currentStatus === 'accepted' && order?.pickupRider?.status !== 'dropped_at_dhobi') ? (
                            <View style={styles.actionSectionPremium}>
                                <View style={styles.waitingPickupBanner}>
                                    <View style={styles.waitingPickupIconCircle}>
                                        <SvgXml xml={SVG_ICON.Bike_Icon(COLORS.BLUE_600)} width={22} height={22} />
                                    </View>
                                    <View style={styles.waitingPickupTextContainer}>
                                        <Text style={styles.waitingPickupTitle}>Waiting for Pickup</Text>
                                        <Text style={styles.waitingPickupSub}>
                                            Waiting for the pickup rider to drop this order off at your shop before you can start washing.
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        ) : currentStatus === 'ready' ? (
                            <View style={styles.actionSectionPremium}>
                                <View style={[styles.successBannerPremium, { backgroundColor: '#F3E8FF' }]}>
                                    <SvgXml xml={SVG_ICON.Check_Circle(COLORS.PURPLE_600)} width={24} height={24} />
                                    <Text style={[styles.successBannerText, { color: COLORS.PURPLE_700 }]}>
                                        Order Marked as Ready. Waiting for delivery rider to pick up from your shop.
                                    </Text>
                                </View>
                            </View>
                        ) : null
                    )}

                    {/* Open Rider Incident Notice (Guide Section 11.1) */}
                    {((order.openIncidentCount ?? 0) > 0 || (Array.isArray(order.incidents) && order.incidents.some(inc => inc.status === 'open'))) && (
                        <View style={styles.actionSectionPremium}>
                            <View style={styles.warningBannerPremium}>
                                <SvgXml xml={SVG_ICON.clock_Icon(COLORS.AMBER_600)} width={20} height={20} />
                                <View style={{ marginLeft: 10, flex: 1 }}>
                                    <Text style={styles.warningBannerTitle}>Waiting for Admin Assistance</Text>
                                    <Text style={styles.warningBannerSub}>
                                        A rider assistance incident is open for this order. Admin will review and reassign if needed.
                                    </Text>
                                </View>
                            </View>
                        </View>
                    )}

                    {/* Rider Live GPS & Incident Assistance Controls */}
                    {isRider && !['cancelled', 'delivered', 'completed'].includes(currentStatus) && (() => {
                        const tasks = getRiderTasksForOrder();
                        const activeTask = tasks.find(t => {
                            const s = (t.status || '').toLowerCase().trim();
                            return s !== 'dropped_at_dhobi' && s !== 'delivered' && s !== 'completed' && t.response === 'accepted';
                        });
                        if (!activeTask) return null;

                        const isGpsActiveHere =
                            riderTrackingState.isTracking &&
                            riderTrackingState.orderId === order._id &&
                            riderTrackingState.taskType === activeTask.taskType;
                        const hasOpenIncident =
                            (order.openIncidentCount ?? 0) > 0 ||
                            (Array.isArray(order.incidents) &&
                                order.incidents.some(i => i.status === 'open' && i.taskType === activeTask.taskType));

                        return (
                            <View style={styles.actionSectionPremium}>
                                <View style={[styles.premiumCard, { marginBottom: 0, padding: 14 }]}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                                        <View style={{ flex: 1, marginRight: 8 }}>
                                            <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.GRAY_900 }}>
                                                {isGpsActiveHere ? 'Live GPS Sharing Active' : 'Trip GPS & Assistance'}
                                            </Text>
                                            <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: riderTrackingState.lastError ? COLORS.RED_600 : COLORS.GRAY_500, marginTop: 2 }}>
                                                {isGpsActiveHere
                                                    ? `Seq #${riderTrackingState.sequence}${riderTrackingState.lastSentAt ? ` · Sent ${moment(riderTrackingState.lastSentAt).format('hh:mm:ss A')}` : ''}`
                                                    : (riderTrackingState.lastError || 'Share GPS while heading to pickup or delivery')}
                                            </Text>
                                        </View>
                                        <TouchableOpacity
                                            onPress={() => {
                                                if (isGpsActiveHere) {
                                                    riderTrackingService.stopTracking();
                                                } else {
                                                    riderTrackingService.startTracking(
                                                        order._id,
                                                        activeTask.taskType,
                                                        activeTask.assignmentVersion
                                                    );
                                                }
                                            }}
                                            style={{
                                                backgroundColor: isGpsActiveHere ? COLORS.RED_50 : COLORS.BLUE_50,
                                                borderColor: isGpsActiveHere ? COLORS.RED_200 : COLORS.BLUE_200,
                                                borderWidth: 1,
                                                paddingHorizontal: 12,
                                                paddingVertical: 7,
                                                borderRadius: 10,
                                            }}
                                        >
                                            <Text style={{ fontSize: 11.5, fontFamily: FONT_FAMILY_SEMIBOLD, color: isGpsActiveHere ? COLORS.RED_700 : COLORS.BLUE_700 }}>
                                                {isGpsActiveHere ? 'Stop GPS' : 'Share GPS'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>

                                    {!hasOpenIncident && (
                                        <TouchableOpacity
                                            onPress={() => handleOpenIncidentModal(activeTask.taskType, activeTask.assignmentVersion)}
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                backgroundColor: COLORS.AMBER_50,
                                                borderColor: COLORS.AMBER_200,
                                                borderWidth: 1,
                                                borderRadius: 10,
                                                paddingVertical: 9,
                                                gap: 6,
                                            }}
                                        >
                                            <SvgXml xml={SVG_ICON.clock_Icon(COLORS.AMBER_700)} width={14} height={14} />
                                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.AMBER_800 }}>
                                                Report Breakdown / Request Admin Assistance
                                            </Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            </View>
                        );
                    })()}

                    {/* Customer Cancellation Request Review Notice */}
                    {!isDhobi && user?.role !== 'rider' && currentStatus !== 'cancelled' && order?.cancellationRequest?.status === 'pending' && (
                        <View style={styles.actionSectionPremium}>
                            <View style={styles.warningBannerPremium}>
                                <SvgXml xml={SVG_ICON.clock_Icon(COLORS.AMBER_600)} width={20} height={20} />
                                <View style={{ marginLeft: 10, flex: 1 }}>
                                    <Text style={styles.warningBannerTitle}>
                                        Cancellation Request: {(order.cancellationRequest.status || 'pending').replace(/_/g, ' ').toUpperCase()}
                                    </Text>
                                    <Text style={styles.warningBannerSub}>
                                        Your cancellation request has been submitted to the admin.
                                    </Text>
                                    {order.cancellationRequest.reason ? (
                                        <Text style={styles.warningBannerReason}>
                                            Reason: "{order.cancellationRequest.reason}"
                                        </Text>
                                    ) : null}
                                </View>
                            </View>
                        </View>
                    )}

                    {/* Rider Task Cards (Overview in ScrollView - only shown for status banners) */}
                    {isRider && currentStatus !== 'cancelled' && (() => {
                        // If order is completed or delivered, suppress individual task cards so that
                        // only the overarching "Order Completed Successfully" banner below is shown once.
                        if (['completed', 'delivered'].includes(currentStatus)) {
                            return null;
                        }

                        const tasks = getRiderTasksForOrder();
                        const hasDeliveryTask = tasks.some(t => t.taskType === 'delivery');

                        const bannerTasks = tasks.filter((rt) => {
                            const isDeclined = rt.response === 'declined';
                            const statusLower = (rt.status || '').toLowerCase().trim();
                            const isDeliveryWaiting = rt.taskType === 'delivery' && rt.status === 'assigned' && currentStatus !== 'ready';
                            // Only show dropped_at_dhobi completion if rider doesn't have an active or upcoming delivery task
                            const isPickupOnlyCompleted = rt.taskType === 'pickup' && statusLower === 'dropped_at_dhobi' && !hasDeliveryTask;
                            return isDeclined || isDeliveryWaiting || isPickupOnlyCompleted;
                        });

                        if (bannerTasks.length === 0) return null;

                        return (
                            <View style={styles.actionSectionPremium}>
                                {bannerTasks.map((rt) => {
                                    const isPickup = rt.taskType === 'pickup';
                                    const isDeclined = rt.response === 'declined';
                                    const statusLower = (rt.status || '').toLowerCase().trim();
                                    const isCompleted = statusLower === 'dropped_at_dhobi' || statusLower === 'delivered' || statusLower === 'completed';
                                    const isDeliveryWaiting = rt.taskType === 'delivery' && rt.status === 'assigned' && currentStatus !== 'ready';
                                    const taskColor = getRiderTaskStatusColor(rt.status);

                                    return (
                                        <View key={rt.taskType} style={styles.riderActionCard}>
                                            <View style={styles.riderActionHeader}>
                                                <View style={[styles.riderTypeBadge, { backgroundColor: isPickup ? COLORS.BLUE_100 : COLORS.PURPLE_100 }]}>
                                                    <Text style={[styles.riderTypeBadgeText, { color: isPickup ? COLORS.BLUE_800 : COLORS.PURPLE_800 }]}>
                                                        {rt.taskType.toUpperCase()} TASK
                                                    </Text>
                                                </View>
                                                <View style={[styles.statusBadgeSmall, { backgroundColor: taskColor.background }]}>
                                                    <Text style={[styles.statusTextSmall, { color: taskColor.text }]}>
                                                        {rt.status.replace(/_/g, ' ').toUpperCase()}
                                                    </Text>
                                                </View>
                                            </View>

                                            {isDeclined ? (
                                                <View style={styles.riderDeclinedBanner}>
                                                    <SvgXml xml={SVG_ICON.Trash_Icon(COLORS.RED_600)} width={18} height={18} />
                                                    <Text style={styles.riderDeclinedText}>You declined this task.</Text>
                                                </View>
                                            ) : isCompleted ? (
                                                <View style={styles.riderCompletedBanner}>
                                                    <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)} width={20} height={20} />
                                                    <Text style={styles.riderCompletedText}>
                                                        {isPickup ? 'Pickup Completed (Dropped at Dhobi)' : 'Delivery Completed to Customer'}
                                                    </Text>
                                                </View>
                                            ) : isDeliveryWaiting ? (
                                                <View style={styles.waitingPickupBanner}>
                                                    <View style={styles.waitingPickupIconCircle}>
                                                        <SvgXml xml={SVG_ICON.clock_Icon(COLORS.AMBER_600)} width={20} height={20} />
                                                    </View>
                                                    <View style={styles.waitingPickupTextContainer}>
                                                        <Text style={styles.waitingPickupTitle}>Waiting for Dhobi</Text>
                                                        <Text style={styles.waitingPickupSub}>
                                                            The order is currently being processed. You can pick up for delivery once the Dhobi marks it as ready.
                                                        </Text>
                                                    </View>
                                                </View>
                                            ) : null}
                                        </View>
                                    );
                                })}
                            </View>
                        );
                    })()}



                    {['completed', 'delivered'].includes(currentStatus) && (
                        <View style={styles.successBannerPremium}>
                            <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)} width={24} height={24} />
                            <Text style={styles.successBannerText}>Order Completed Successfully</Text>
                        </View>
                    )}

                    {currentStatus === 'cancelled' && (() => {
                        const reason = (order as any).cancellationReason || (order as any).reason || order.cancellationRequest?.reason;
                        const by = (order.cancelledBy || '').toLowerCase();
                        const cancelledByDisplay = by === 'dhobi' || by === 'provider'
                            ? 'Dhobi'
                            : by === 'customer' || by === 'user'
                                ? 'Customer'
                                : by === 'admin'
                                    ? 'Admin'
                                    : (order.cancelledBy || 'Dhobi');

                        const activeRefund = refundData || (order?.refundStatus && order.refundStatus !== 'none' ? {
                            status: order.refundStatus,
                            refundStatus: order.refundStatus,
                            requestedAmount: getOrderTotalAmount(order, user?.role),
                            reason: (order as any).cancellationReason || order?.cancellationRequest?.reason,
                        } as any : null);

                        const refundStatus = activeRefund?.status || activeRefund?.refundStatus || order?.refundStatus;
                        const refundStatusInfo = refundStatus ? getRefundStatusInfo(refundStatus) : null;
                        const refundAmount = activeRefund?.refundAmount || activeRefund?.requestedAmount || getOrderTotalAmount(order, user?.role);

                        return (
                            <View style={styles.cancelledCardStandalone}>
                                <View style={styles.cancelledHeaderRow}>
                                    <View style={styles.cancelledIconCircle}>
                                        <SvgXml xml={SVG_ICON.Cancel_Icon(COLORS.RED_600)} width={16} height={16} />
                                    </View>
                                    <View style={{ flex: 1, marginLeft: 10 }}>
                                        <Text style={styles.cancelledCardTitle}>Order Cancelled</Text>
                                        <Text style={styles.cancelledCardSub}>Cancelled By: {cancelledByDisplay}</Text>
                                    </View>
                                </View>
                                {reason ? (
                                    <View style={styles.cancelledContentBox}>
                                        <Text style={styles.cancelledCardText}>
                                            <Text style={{ color: '#991B1B', fontFamily: FONT_FAMILY_EXTRABOLD }}>Reason: </Text>
                                            {reason}
                                        </Text>
                                    </View>
                                ) : null}

                                {/* Refund Information or Request Banner */}
                                {loadingRefund ? (
                                    <View style={{ paddingVertical: 14, alignItems: 'center', justifyContent: 'center' }}>
                                        <ActivityIndicator color={COLORS.GREEN_600} size="small" />
                                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, marginTop: 4 }}>
                                            Checking refund status...
                                        </Text>
                                    </View>
                                ) : activeRefund ? (() => {
                                    return (
                                        <View style={styles.refundCardPremium}>
                                            <View style={styles.refundHeaderRow}>
                                                <View style={styles.refundHeaderLeft}>
                                                    <View style={styles.refundIconCircle}>
                                                        <SvgXml xml={SVG_ICON.Refund_Icon('#065F46')} width={16} height={16} />
                                                    </View>
                                                    <View>
                                                        <Text style={styles.refundCardTitle}>Refund Request</Text>
                                                        <Text style={styles.refundCardSub}>
                                                            Amount: ₹{refundAmount}
                                                        </Text>
                                                    </View>
                                                </View>
                                                {refundStatusInfo && (
                                                    <View style={{
                                                        backgroundColor: refundStatusInfo.bg,
                                                        borderColor: refundStatusInfo.border,
                                                        borderWidth: 1,
                                                        paddingHorizontal: 8,
                                                        paddingVertical: 3,
                                                        borderRadius: 8
                                                    }}>
                                                        <Text style={{
                                                            fontSize: 10,
                                                            fontFamily: FONT_FAMILY_EXTRABOLD,
                                                            color: refundStatusInfo.text
                                                        }}>
                                                            {refundStatusInfo.label}
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>

                                            {/* Details Info List */}
                                            <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
                                                {refundStatusInfo ? (
                                                    <View style={styles.refundDetailRow}>
                                                        <Text style={styles.refundDetailLabel}>Status</Text>
                                                        <Text style={[styles.refundDetailValue, { color: refundStatusInfo.text, fontFamily: FONT_FAMILY_EXTRABOLD }]}>
                                                            {refundStatusInfo.label}
                                                        </Text>
                                                    </View>
                                                ) : null}

                                                {activeRefund.reason ? (
                                                    <View style={styles.refundDetailRow}>
                                                        <Text style={styles.refundDetailLabel}>Reason</Text>
                                                        <Text style={[styles.refundDetailValue, { flex: 1, textAlign: 'right', marginLeft: 8 }]} numberOfLines={2}>
                                                            {activeRefund.reason}
                                                        </Text>
                                                    </View>
                                                ) : null}

                                                {activeRefund.requestedAt ? (
                                                    <View style={styles.refundDetailRow}>
                                                        <Text style={styles.refundDetailLabel}>Requested Date</Text>
                                                        <Text style={styles.refundDetailValue}>
                                                            {moment(activeRefund.requestedAt).format('DD MMM YYYY, hh:mm A')}
                                                        </Text>
                                                    </View>
                                                ) : null}

                                                {activeRefund.refundedAmount && activeRefund.refundedAmount > 0 ? (
                                                    <View style={styles.refundDetailRow}>
                                                        <Text style={styles.refundDetailLabel}>Refunded Amount</Text>
                                                        <Text style={[styles.refundDetailValue, { color: '#15803D' }]}>
                                                            ₹{activeRefund.refundedAmount}
                                                        </Text>
                                                    </View>
                                                ) : null}

                                                {(activeRefund.remarks || activeRefund.reviewRemarks) ? (
                                                    <View style={styles.refundDetailRow}>
                                                        <Text style={styles.refundDetailLabel}>Admin Remarks</Text>
                                                        <Text style={[styles.refundDetailValue, { fontStyle: 'italic', color: '#047857' }]}>
                                                            "{activeRefund.remarks || activeRefund.reviewRemarks}"
                                                        </Text>
                                                    </View>
                                                ) : null}

                                                {activeRefund.razorpayRefundId ? (
                                                    <View style={styles.refundDetailRow}>
                                                        <Text style={styles.refundDetailLabel}>Razorpay Ref</Text>
                                                        <Text style={[styles.refundDetailValue, { fontSize: 11 }]}>
                                                            {activeRefund.razorpayRefundId}
                                                        </Text>
                                                    </View>
                                                ) : null}
                                            </View>

                                            <TouchableOpacity
                                                style={styles.refundViewHistoryBtn}
                                                onPress={() => navigation.navigate('RefundHistory')}
                                                activeOpacity={0.7}
                                            >
                                                <Text style={styles.refundViewHistoryText}>View All Refund Requests</Text>
                                                <SvgXml xml={SVG_ICON.chevron_right('#065F46')} width={14} height={14} />
                                            </TouchableOpacity>
                                        </View>
                                    );
                                })() : isEligibleForRefund ? (
                                    <View style={styles.refundEligibleBanner}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                                            <SvgXml xml={SVG_ICON.Refund_Icon(COLORS.GREEN_700)} width={18} height={18} style={{ marginRight: 6 }} />
                                            <Text style={styles.refundEligibleTitle}>Eligible for Full Refund</Text>
                                        </View>
                                        <Text style={styles.refundEligibleSub}>
                                            Your payment of ₹{refundAmount} was completed and this order was cancelled before clothes reached dhobi. Use the "Request Refund" button below to initiate your refund.
                                        </Text>
                                    </View>
                                ) : order?.paymentStatus === 'refunded' ? (
                                    <View style={[styles.refundEligibleBanner, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                            <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)} width={18} height={18} style={{ marginRight: 6 }} />
                                            <Text style={[styles.refundEligibleTitle, { marginBottom: 0 }]}>
                                                Payment Refunded
                                            </Text>
                                        </View>
                                        <Text style={[styles.refundEligibleSub, { marginTop: 4, marginBottom: 0 }]}>
                                            The refund has been successfully processed to your original payment method.
                                        </Text>
                                    </View>
                                ) : null}
                            </View>
                        );
                    })()}
                </View>
            </ScrollView>

            {fixedBottomBarNode}

            {/* Customer Cancel Order Modal */}
            <ReasonActionModal
                visible={cancelModalVisible}
                title={currentStatus === 'pending' ? 'Cancel Order' : 'Request Order Cancellation'}
                subtitle={
                    currentStatus === 'pending'
                        ? 'Your order has not been accepted yet. It will be cancelled immediately.'
                        : 'This order has already been accepted/started. A cancellation request will be submitted for admin review.'
                }
                presetReasons={[
                    'Change of plans',
                    'Pickup time not suitable',
                    'Placed order by mistake',
                    'Selected wrong service/items',
                ]}
                placeholder="Enter reason for cancellation (Required)"
                reason={cancelReason}
                onChangeReason={setCancelReason}
                onDismiss={() => setCancelModalVisible(false)}
                onConfirm={handleConfirmCancel}
                isLoading={cancellingOrder}
                confirmText={currentStatus === 'pending' ? 'Yes, Cancel' : 'Submit Request'}
                dismissText="Keep Order"
                maxLength={1000}
            />

            {/* Dhobi Reject Order Modal */}
            <ReasonActionModal
                visible={rejectModalVisible}
                title="Reject Order"
                subtitle="Are you sure you want to reject this order? The customer will be notified immediately."
                presetReasons={[
                    'Shop is unavailable today',
                    'Capacity full for the day',
                    'Items cannot be serviced',
                    'Machinery maintenance',
                ]}
                placeholder="Enter reason for rejection (Required)"
                reason={rejectReason}
                onChangeReason={setRejectReason}
                onDismiss={() => setRejectModalVisible(false)}
                onConfirm={handleConfirmReject}
                isLoading={rejectingOrder}
                confirmText="Confirm Reject"
                dismissText="Keep Order"
                confirmBtnColor={COLORS.RED_600}
                maxLength={500}
            />

            {/* Customer Refund Request Modal */}
            <ReasonActionModal
                visible={refundModalVisible}
                title="Request Refund"
                subtitle="Request a refund for your cancelled order. If approved by Admin, the amount will be refunded directly to your original payment method."
                presetReasons={[
                    'Order was cancelled before service started',
                    'Charged twice for order',
                    'Dhobi was unable to service order',
                    'Cancellation approved by support',
                ]}
                placeholder="Enter reason for refund request (Required)"
                reason={refundReason}
                onChangeReason={setRefundReason}
                onDismiss={() => setRefundModalVisible(false)}
                onConfirm={handleRequestRefund}
                isLoading={requestingRefund}
                confirmText="Submit Refund Request"
                dismissText="Cancel"
                confirmBtnColor={COLORS.GREEN_600}
                maxLength={500}
            />
            {/* Rider Incident / Assistance Modal */}
            <ReasonActionModal
                visible={incidentModalVisible}
                title="Request Admin Assistance"
                subtitle="Report a vehicle breakdown or emergency. Admin, Customer, and Dhobi will be notified immediately."
                presetReasons={[
                    'Vehicle breakdown; assistance required.',
                    'Flat tire / mechanical issue on route.',
                    'Unable to reach location due to road closure.',
                    'Personal emergency; need reassignment.',
                ]}
                placeholder="Describe what happened (Required)"
                reason={incidentReason}
                onChangeReason={setIncidentReason}
                onDismiss={() => setIncidentModalVisible(false)}
                onConfirm={handleSubmitIncident}
                isLoading={submittingIncident}
                confirmText="Report Incident"
                dismissText="Cancel"
                confirmBtnColor={COLORS.AMBER_600}
                maxLength={1000}
            />

            <ConfirmationModal
                visible={confirmModalConfig.visible}
                title={
                    confirmModalConfig.type === 'collect_cash'
                        ? 'Confirm Cash Collection'
                        : 'Decline Assigned Task?'
                }
                message={
                    confirmModalConfig.type === 'collect_cash'
                        ? confirmModalConfig.codAmount !== null && confirmModalConfig.codAmount !== undefined
                            ? `Confirm that you have collected ₹${confirmModalConfig.codAmount} cash from the customer. This cannot be undone.`
                            : 'Confirm that you have collected the COD cash from the customer. This cannot be undone.'
                        : 'Are you sure you want to decline this task? It will be unassigned and Admin will be notified.'
                }
                confirmText={
                    confirmModalConfig.type === 'collect_cash' ? 'Yes, Cash Collected' : 'Decline Task'
                }
                cancelText="Cancel"
                variant={confirmModalConfig.type === 'collect_cash' ? 'success' : 'danger'}
                loading={updatingRiderAction || collectingCash}
                onConfirm={async () => {
                    const actionType = confirmModalConfig.type;
                    const taskType = confirmModalConfig.taskType;
                    if (actionType === 'collect_cash') {
                        await handleCollectCash();
                    } else if (actionType === 'decline_task' && taskType) {
                        await handleRiderRespond(taskType, 'declined');
                    }
                    setConfirmModalConfig({ visible: false, type: null });
                }}
                onCancel={() => {
                    if (!updatingRiderAction && !collectingCash) {
                        setConfirmModalConfig({ visible: false, type: null });
                    }
                }}
            />
        </SafeAreaView>
    );
};

export default OrderDetailsScreen;
