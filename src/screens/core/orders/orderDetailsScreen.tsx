import React, { useCallback, useEffect, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    StatusBar,
    Alert,
    Linking,
    Platform
} from 'react-native';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { orderService } from '../../../services/orderService';
import { useSelector } from 'react-redux';
import { RootState } from '../../../redux/store';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import Header from '../../../components/Header';
import { Order } from '../../../types';
import { showMessage } from 'react-native-flash-message';
import LinearGradient from 'react-native-linear-gradient';
import moment from 'moment';
import { WebView } from 'react-native-webview';
// @ts-ignore
import RazorpayCheckout from 'react-native-razorpay';

type OrderDetailsRouteProp = RouteProp<RootStackParamList, 'OrderDetails'>;

const OrderDetailsScreen = () => {
    const route = useRoute<OrderDetailsRouteProp>();
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const { orderId } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);

    const [isLoading, setIsLoading] = useState(true);
    const [order, setOrder] = useState<Order | null>(null);
    const [timeline, setTimeline] = useState<any[]>([]);
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [paying, setPaying] = useState(false);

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
                        setOrder(matched);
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
                setOrder(response.data);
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
    }, [orderId, user?.mainUserId, user?._id, user?.role]);

    useEffect(() => {
        console.log("[ORDER DETAILS] Mounted | Order ID:", orderId, "| User Role:", user?.role);
        fetchOrderDetails();
    }, [fetchOrderDetails, user?.role, orderId]);

    const handleUpdateStatus = async (newStatus: string) => {
        console.log("[ORDER DETAILS] Requested status update to:", newStatus, "for order:", orderId);
        if (newStatus === 'cancelled') {
            Alert.alert(
                "Cancel Order",
                "Are you sure you want to cancel this order?",
                [
                    { text: "No", style: "cancel" },
                    {
                        text: "Yes, Cancel",
                        style: "destructive",
                        onPress: async () => {
                            try {
                                setUpdatingStatus(true);
                                console.log("[ORDER DETAILS] Cancelling orderId:", orderId);
                                const res = await orderService.updateStatus(orderId, newStatus);
                                console.log("[ORDER DETAILS] Order cancelled response:", res);
                                if (res?.data) {
                                    setOrder(res.data);
                                }
                                await fetchOrderDetails();
                                showMessage({
                                    message: "Cancelled",
                                    description: "Order has been cancelled",
                                    type: "warning",
                                });
                            } catch (error: any) {
                                console.error("[ORDER DETAILS] Cancel order error:", error);
                                const errorMsg = error?.response?.data?.message || "Failed to cancel order";
                                showMessage({
                                    message: "Error",
                                    description: errorMsg,
                                    type: "danger",
                                });
                            } finally {
                                setUpdatingStatus(false);
                            }
                        }
                    }
                ]
            );
            return;
        }

        try {
            setUpdatingStatus(true);
            console.log("[ORDER DETAILS] Updating status to:", newStatus);
            let res: any;
            if (newStatus === 'accepted') {
                res = await orderService.acceptOrder(orderId);
            } else if (newStatus === 'ready') {
                res = await orderService.markReadyForDelivery(orderId);
            } else {
                res = await orderService.updateStatus(orderId, newStatus);
            }
            console.log("[ORDER DETAILS] Status updated response:", res);
            if (res?.data) {
                setOrder(res.data);
            }
            await fetchOrderDetails();
            showMessage({
                message: "Success",
                description: `Order status updated to ${newStatus.replace('_', ' ')}`,
                type: "success",
            });
        } catch (error: any) {
            console.error("[ORDER DETAILS] Update status error:", error?.response?.data || error);
            const errorMsg = error?.response?.data?.message || "Failed to update status";
            showMessage({
                message: "Update Failed",
                description: errorMsg,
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
    const currentStatus = (order.status || '').toLowerCase().replace('-', '_');

    const statusColors: any = {
        'pending': COLORS.AMBER_500,
        'accepted': COLORS.BLUE_500,
        'in_progress': COLORS.PURPLE_500,
        'ready': COLORS.PURPLE_600,
        'delivered': COLORS.GREEN_500,
        'completed': COLORS.GREEN_500,
        'cancelled': COLORS.RED,
    };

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
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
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

                        const personName = isDhobi
                            ? (typeof rawUser === 'object' && rawUser?.name) || (order as any).customerName || (order as any).userName || (order as any).name || 'Customer'
                            : (typeof rawProvider === 'object' && rawProvider?.name) || (order as any).providerName || 'Smart Dhobi Partner';

                        const personMobile = isDhobi
                            ? (typeof rawUser === 'object' && rawUser?.mobile) || (order as any).customerMobile || (order as any).phone || (order as any).mobile || ''
                            : (typeof rawProvider === 'object' && rawProvider?.mobile) || (order as any).providerMobile || '';

                        const personEmail = isDhobi
                            ? (typeof rawUser === 'object' && rawUser?.email) || (order as any).customerEmail || ''
                            : (typeof rawProvider === 'object' && rawProvider?.email) || (order as any).providerEmail || '';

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

                                        {isDhobi && order.pickupAddress ? (
                                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 }}>
                                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.GRAY_500)} width={13} height={13} style={{ marginTop: 2 }} />
                                                <Text style={[styles.phoneHeader, { marginLeft: 6, flex: 1, color: COLORS.GRAY_600 }]} numberOfLines={2}>
                                                    {order.pickupAddress}
                                                </Text>
                                            </View>
                                        ) : null}

                                        {!isDhobi && (typeof rawProvider === 'object' && rawProvider?.address) ? (
                                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 }}>
                                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.GRAY_500)} width={13} height={13} style={{ marginTop: 2 }} />
                                                <Text style={[styles.phoneHeader, { marginLeft: 6, flex: 1 }]} numberOfLines={2}>
                                                    {rawProvider.address}
                                                </Text>
                                            </View>
                                        ) : null}
                                    </View>
                                </View>
                            </View>
                        );
                    })()}

                    <View style={styles.premiumCard}>
                        <View style={styles.cardHeaderRow}>
                            <Text style={styles.cardTitlePremium}>Items Ordered</Text>
                            <View style={styles.itemCountBadge}>
                                <Text style={styles.itemCountText}>{order.services?.length || 0} Items</Text>
                            </View>
                        </View>
                        {order.services?.map((item: any, i: number) => (
                            <View key={i} style={styles.premiumItemRow}>
                                <View style={styles.itemInfo}>
                                    <Text style={styles.premiumItemName}>{item.name}</Text>
                                    <Text style={styles.premiumItemQty}>Qty: {item.quantity || 1}</Text>
                                </View>
                                <Text style={styles.premiumItemPrice}>₹{item.price * (item.quantity || 1)}</Text>
                            </View>
                        ))}

                        <View style={styles.totalSectionPremium}>
                            <Text style={styles.totalLabelPremium}>Total Amount</Text>
                            <Text style={styles.totalValuePremium}>₹{order.amount}</Text>
                        </View>
                    </View>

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
                            <Text style={[styles.premiumItemPrice, { color: COLORS.PURPLE_600, fontSize: 18 }]}>₹{order.amount}</Text>
                        </View>

                        {order.razorpayOrderId ? (
                            <View style={[styles.premiumItemRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
                                <Text style={styles.detailLabel}>Razorpay Ref ID</Text>
                                <Text style={[styles.premiumItemName, { fontSize: 12, color: COLORS.GRAY_600, fontFamily: FONT_FAMILY_SEMIBOLD }]}>
                                    {order.razorpayOrderId}
                                </Text>
                            </View>
                        ) : null}

                        {!isDhobi && user?.role !== 'rider' && !['completed', 'paid'].includes((order.paymentStatus || '').toLowerCase()) && order.status !== 'cancelled' && (
                            <TouchableOpacity
                                style={[styles.primaryActionBtn, { marginTop: 12 }]}
                                onPress={() => handlePayNow(order)}
                                disabled={paying}
                                activeOpacity={0.8}
                            >
                                <LinearGradient
                                    colors={['#10B981', '#059669']}
                                    style={styles.actionGradient}
                                >
                                    {paying ? (
                                        <ActivityIndicator color={COLORS.WHITE} />
                                    ) : (
                                        <Text style={styles.actionButtonText}>Proceed to Payment (₹{order.amount})</Text>
                                    )}
                                </LinearGradient>
                            </TouchableOpacity>
                        )}
                    </View>

                    <View style={styles.premiumCard}>
                        <Text style={styles.cardTitlePremium}>Tracking Details</Text>
                        <View style={styles.trackingContainer}>
                            <View style={styles.trackingLine} />
                            <View style={styles.trackingPoint}>
                                <View style={[styles.dotLarge, { backgroundColor: COLORS.PURPLE_600 }]} />
                                <View style={styles.trackingText}>
                                    <Text style={styles.trackingLabel}>Pickup Location</Text>
                                    <Text style={styles.trackingValue}>{order.pickupAddress}</Text>
                                    <View style={styles.timeBadge}>
                                        <Text style={styles.timeBadgeText}>{moment(order.pickupTime).format('ddd, hh:mm A')}</Text>
                                    </View>
                                </View>
                            </View>
                            <View style={[styles.trackingPoint, { marginTop: 25 }]}>
                                <View style={[styles.dotLarge, { backgroundColor: COLORS.GREEN_600 }]} />
                                <View style={styles.trackingText}>
                                    <Text style={styles.trackingLabel}>Delivery Location</Text>
                                    <Text style={styles.trackingValue}>{order.deliveryAddress}</Text>
                                    <View style={[styles.timeBadge, { backgroundColor: COLORS.GREEN_50 }]}>
                                        <Text style={[styles.timeBadgeText, { color: COLORS.GREEN_700 }]}>{moment(order.deliveryTime).format('ddd, hh:mm A')}</Text>
                                    </View>
                                </View>
                            </View>
                        </View>
                    </View>

                    {(() => {
                        const pCoords = (order as any).pickupLocation?.coordinates;
                        const dCoords = (order as any).deliveryLocation?.coordinates;

                        const pLon = (Array.isArray(pCoords) && pCoords.length === 2 && typeof pCoords[0] === 'number') ? pCoords[0] : 75.135565;
                        const pLat = (Array.isArray(pCoords) && pCoords.length === 2 && typeof pCoords[1] === 'number') ? pCoords[1] : 21.9401483;

                        const dLon = (Array.isArray(dCoords) && dCoords.length === 2 && typeof dCoords[0] === 'number') ? dCoords[0] : pLon;
                        const dLat = (Array.isArray(dCoords) && dCoords.length === 2 && typeof dCoords[1] === 'number') ? dCoords[1] : pLat;

                        const getDistanceText = (lat1: number, lon1: number, lat2: number, lon2: number) => {
                            if (!lat1 || !lon1 || !lat2 || !lon2) return '≈ 0 km apart';
                            if (lat1 === lat2 && lon1 === lon2) return '≈ 0 km apart';
                            const R = 6371;
                            const dLat = (lat2 - lat1) * Math.PI / 180;
                            const dLon = (lon2 - lon1) * Math.PI / 180;
                            const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                                Math.sin(dLon / 2) * Math.sin(dLon / 2);
                            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                            const dist = R * c;
                            return dist < 1 ? `≈ ${Math.round(dist * 1000)} m apart` : `≈ ${dist.toFixed(1)} km apart`;
                        };

                        return (
                            <View style={styles.premiumCard}>
                                <View style={styles.cardHeaderRow}>
                                    <Text style={styles.cardTitlePremium}>Pickup & Delivery Map</Text>
                                </View>

                                <View style={{ height: 260, borderRadius: 16, overflow: 'hidden', backgroundColor: COLORS.GRAY_100, marginVertical: 8 }}>
                                    <WebView
                                        originWhitelist={['*']}
                                        source={{
                                            html: `
                                                <!DOCTYPE html>
                                                <html>
                                                <head>
                                                    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes" />
                                                    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
                                                    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
                                                    <style>
                                                        html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #f3f4f6; }
                                                        .leaflet-control-attribution { font-size: 9px !important; }
                                                        .marker-pin {
                                                            width: 30px;
                                                            height: 30px;
                                                            border-radius: 50%;
                                                            display: flex;
                                                            align-items: center;
                                                            justify-content: center;
                                                            color: white;
                                                            font-weight: bold;
                                                            font-size: 13px;
                                                            font-family: sans-serif;
                                                            box-shadow: 0 4px 6px rgba(0,0,0,0.3);
                                                            border: 2px solid white;
                                                        }
                                                        .pickup-bg { background: #10B981; }
                                                        .delivery-bg { background: #EF4444; }
                                                    </style>
                                                </head>
                                                <body>
                                                    <div id="map"></div>
                                                    <script>
                                                        var pLat = ${pLat};
                                                        var pLon = ${pLon};
                                                        var dLat = ${dLat};
                                                        var dLon = ${dLon};

                                                        var map = L.map('map', {
                                                            zoomControl: true,
                                                            scrollWheelZoom: true,
                                                            touchZoom: true
                                                        });

                                                        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                                                            maxZoom: 19,
                                                            attribution: 'OpenStreetMap'
                                                        }).addTo(map);

                                                        var pickupIcon = L.divIcon({
                                                            className: 'marker-pin pickup-bg',
                                                            html: 'P',
                                                            iconSize: [30, 30],
                                                            iconAnchor: [15, 15]
                                                        });

                                                        var deliveryIcon = L.divIcon({
                                                            className: 'marker-pin delivery-bg',
                                                            html: 'D',
                                                            iconSize: [30, 30],
                                                            iconAnchor: [15, 15]
                                                        });

                                                        var pMarker = L.marker([pLat, pLon], { icon: pickupIcon }).addTo(map).bindPopup('<b>Pickup Location</b>');
                                                        var dMarker = L.marker([dLat, dLon], { icon: deliveryIcon }).addTo(map).bindPopup('<b>Delivery Location</b>');

                                                        if (pLat === dLat && pLon === dLon) {
                                                            map.setView([pLat, pLon], 14);
                                                        } else {
                                                            var group = new L.featureGroup([pMarker, dMarker]);
                                                            map.fitBounds(group.getBounds().pad(0.3));
                                                        }
                                                    </script>
                                                </body>
                                                </html>
                                            `
                                        }}
                                        style={{ flex: 1 }}
                                        nestedScrollEnabled={true}
                                    />
                                </View>

                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, paddingHorizontal: 4 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#10B981' }} />
                                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600 }}>Pickup</Text>
                                        </View>

                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#EF4444' }} />
                                            <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_600 }}>Delivery</Text>
                                        </View>
                                    </View>

                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_500 }}>
                                        {getDistanceText(pLat, pLon, dLat, dLon)}
                                    </Text>
                                </View>
                            </View>
                        );
                    })()}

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

                        if (!hasPickupRider && !hasDeliveryRider) return null;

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
                                                    {(order.pickupRider!.status || 'Assigned').toUpperCase()}
                                                </Text>
                                            </View>
                                        </View>

                                        {typeof order.pickupRider!.riderId === 'object' && (order.pickupRider!.riderId as any)?.name ? (
                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.WHITE, padding: 10, borderRadius: 10, marginBottom: 10 }}>
                                                <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_800 }}>
                                                    {(order.pickupRider!.riderId as any).name}
                                                </Text>
                                                {(order.pickupRider!.riderId as any)?.mobile ? (
                                                    <TouchableOpacity
                                                        style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3E8FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}
                                                        onPress={() => Linking.openURL(`tel:${(order.pickupRider!.riderId as any).mobile}`)}
                                                    >
                                                        <SvgXml xml={SVG_ICON.Call_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                                                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600, marginLeft: 4 }}>Call Rider</Text>
                                                    </TouchableOpacity>
                                                ) : null}
                                            </View>
                                        ) : null}

                                        <View style={{ gap: 8, paddingLeft: 4 }}>
                                            {order.pickupRider!.assignedAt ? (
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.PURPLE_600, marginRight: 8 }} />
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_600, width: 110 }}>Assigned</Text>
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_900 }}>{moment(order.pickupRider!.assignedAt).format('DD MMM YYYY, hh:mm A')}</Text>
                                                </View>
                                            ) : null}

                                            {order.pickupRider!.pickedUpAt ? (
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.PURPLE_600, marginRight: 8 }} />
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_600, width: 110 }}>Picked Up</Text>
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_900 }}>{moment(order.pickupRider!.pickedUpAt).format('DD MMM YYYY, hh:mm A')}</Text>
                                                </View>
                                            ) : null}

                                            {order.pickupRider!.droppedAt ? (
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.PURPLE_600, marginRight: 8 }} />
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_600, width: 110 }}>Dropped at Dhobi</Text>
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_900 }}>{moment(order.pickupRider!.droppedAt).format('DD MMM YYYY, hh:mm A')}</Text>
                                                </View>
                                            ) : null}
                                        </View>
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
                                                    {(order.deliveryRider!.status || 'Assigned').toUpperCase()}
                                                </Text>
                                            </View>
                                        </View>

                                        {typeof order.deliveryRider!.riderId === 'object' && (order.deliveryRider!.riderId as any)?.name ? (
                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.WHITE, padding: 10, borderRadius: 10, marginBottom: 10 }}>
                                                <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_800 }}>
                                                    {(order.deliveryRider!.riderId as any).name}
                                                </Text>
                                                {(order.deliveryRider!.riderId as any)?.mobile ? (
                                                    <TouchableOpacity
                                                        style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}
                                                        onPress={() => Linking.openURL(`tel:${(order.deliveryRider!.riderId as any).mobile}`)}
                                                    >
                                                        <SvgXml xml={SVG_ICON.Call_Icon(COLORS.GREEN_600)} width={12} height={12} />
                                                        <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GREEN_700, marginLeft: 4 }}>Call Rider</Text>
                                                    </TouchableOpacity>
                                                ) : null}
                                            </View>
                                        ) : null}

                                        {order.deliveryRider!.response ? (
                                            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, paddingLeft: 4 }}>
                                                <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GREEN_700, backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                                                    Response: {order.deliveryRider!.response.toUpperCase()}
                                                </Text>
                                            </View>
                                        ) : null}

                                        <View style={{ gap: 8, paddingLeft: 4 }}>
                                            {order.deliveryRider!.assignedAt ? (
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.GREEN_600, marginRight: 8 }} />
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_600, width: 110 }}>Assigned</Text>
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_900 }}>{moment(order.deliveryRider!.assignedAt).format('DD MMM YYYY, hh:mm A')}</Text>
                                                </View>
                                            ) : null}

                                            {order.deliveryRider!.respondedAt ? (
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.GREEN_600, marginRight: 8 }} />
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_600, width: 110 }}>Responded</Text>
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_900 }}>{moment(order.deliveryRider!.respondedAt).format('DD MMM YYYY, hh:mm A')}</Text>
                                                </View>
                                            ) : null}

                                            {order.deliveryRider!.pickedUpAt ? (
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.GREEN_600, marginRight: 8 }} />
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_600, width: 110 }}>Picked Up</Text>
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_900 }}>{moment(order.deliveryRider!.pickedUpAt).format('DD MMM YYYY, hh:mm A')}</Text>
                                                </View>
                                            ) : null}

                                            {order.deliveryRider!.deliveredAt ? (
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.GREEN_600, marginRight: 8 }} />
                                                    <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GREEN_700, width: 110 }}>Delivered</Text>
                                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.GREEN_700 }}>{moment(order.deliveryRider!.deliveredAt).format('DD MMM YYYY, hh:mm A')}</Text>
                                                </View>
                                            ) : null}
                                        </View>
                                    </View>
                                ) : null}
                            </View>
                        );
                    })()}

                    {timeline && timeline.length > 0 ? (
                        <View style={styles.premiumCard}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                <Text style={styles.cardTitlePremium}>Order Activity Timeline</Text>
                                <View style={{ backgroundColor: COLORS.PURPLE_50, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                                    <Text style={{ fontSize: 11, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600 }}>
                                        {timeline.length} Updates
                                    </Text>
                                </View>
                            </View>

                            <View style={{ paddingLeft: 4 }}>
                                {[...timeline].reverse().map((item: any, index: number, arr: any[]) => {
                                    const isLast = index === arr.length - 1;

                                    const roleColor =
                                        item.role === 'user' ? COLORS.BLUE_600 :
                                            item.role === 'dhobi' ? COLORS.PURPLE_600 :
                                                item.role === 'rider' ? COLORS.AMBER_600 :
                                                    COLORS.GREEN_600;

                                    const roleBg =
                                        item.role === 'user' ? '#EFF6FF' :
                                            item.role === 'dhobi' ? '#FAF5FF' :
                                                item.role === 'rider' ? '#FFFBEB' :
                                                    '#F0FDF4';

                                    const roleLabel =
                                        item.role === 'user' ? 'Customer' :
                                            item.role === 'dhobi' ? 'Dhobi' :
                                                item.role === 'rider' ? 'Rider' :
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
                            </View>
                        </View>
                    ) : null}

                    {isDhobi && (
                        <View style={styles.actionSectionPremium}>
                            {currentStatus === 'pending' && (
                                <>
                                    <Text style={styles.cardTitlePremium}>Order Action</Text>
                                    <View style={styles.actionButtons}>
                                        <TouchableOpacity
                                            style={[styles.primaryActionBtn, { backgroundColor: COLORS.BLUE_600 }]}
                                            onPress={() => handleUpdateStatus('accepted')}
                                            disabled={updatingStatus}
                                        >
                                            <LinearGradient
                                                colors={['#3B82F6', '#2563EB']}
                                                style={styles.actionGradient}
                                            >
                                                {updatingStatus ? <ActivityIndicator color={COLORS.WHITE} /> : <Text style={styles.actionButtonText}>Accept Order</Text>}
                                            </LinearGradient>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={styles.cancelActionBtn}
                                            onPress={() => handleUpdateStatus('cancelled')}
                                            disabled={updatingStatus}
                                        >
                                            <Text style={styles.cancelActionText}>Cancel Order</Text>
                                        </TouchableOpacity>
                                    </View>
                                </>
                            )}

                            {currentStatus === 'accepted' && (
                                <View style={[styles.successBannerPremium, { backgroundColor: '#EFF6FF' }]}>
                                    <SvgXml xml={SVG_ICON.Check_Circle(COLORS.BLUE_600)} width={24} height={24} />
                                    <Text style={[styles.successBannerText, { color: COLORS.BLUE_700 }]}>
                                        Order Accepted. Waiting for pickup rider to collect items and drop at your shop.
                                    </Text>
                                </View>
                            )}

                            {currentStatus === 'in_progress' && (
                                <>
                                    <Text style={styles.cardTitlePremium}>Order Action</Text>
                                    <View style={styles.actionButtons}>
                                        <TouchableOpacity
                                            style={styles.primaryActionBtn}
                                            onPress={() => handleUpdateStatus('ready')}
                                            disabled={updatingStatus}
                                        >
                                            <LinearGradient
                                                colors={['#A855F7', '#9333EA']}
                                                style={styles.actionGradient}
                                            >
                                                {updatingStatus ? <ActivityIndicator color={COLORS.WHITE} /> : <Text style={styles.actionButtonText}>Mark as Ready for Delivery</Text>}
                                            </LinearGradient>
                                        </TouchableOpacity>
                                    </View>
                                </>
                            )}

                            {currentStatus === 'ready' && (
                                <View style={[styles.successBannerPremium, { backgroundColor: '#F3E8FF' }]}>
                                    <SvgXml xml={SVG_ICON.Check_Circle(COLORS.PURPLE_600)} width={24} height={24} />
                                    <Text style={[styles.successBannerText, { color: COLORS.PURPLE_700 }]}>
                                        Order Marked as Ready. Waiting for delivery rider to pick up from your shop.
                                    </Text>
                                </View>
                            )}

                            {['completed', 'delivered'].includes(currentStatus) && (
                                <View style={styles.successBannerPremium}>
                                    <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)} width={24} height={24} />
                                    <Text style={styles.successBannerText}>Order Completed Successfully</Text>
                                </View>
                            )}

                            {currentStatus === 'cancelled' && (
                                <View style={styles.errorBannerPremium}>
                                    <SvgXml xml={SVG_ICON.Cancel_Icon(COLORS.RED_600)} width={24} height={24} />
                                    <Text style={styles.errorBannerText}>Order has been Cancelled</Text>
                                </View>
                            )}
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 10,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_600,
    },
    detailLabel: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_600,
    },
    premiumHeader: {
        height: 120,
        paddingHorizontal: 20,
        justifyContent: 'center',
        borderBottomLeftRadius: 40,
        borderBottomRightRadius: 40,
    },
    headerContent: {
        marginTop: 10,
    },
    statusBadgeUltra: {
        alignSelf: 'flex-start',
        paddingHorizontal: 16,
        paddingVertical: 6,
        borderRadius: 20,
        marginBottom: 10,
    },
    statusTextUltra: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        fontSize: 11,
        letterSpacing: 0.5,
    },
    orderIdHeader: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
        marginBottom: 5,
    },
    orderMetaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
    },
    orderMetaText: {
        color: COLORS.PURPLE_100,
        fontSize: 13,
        marginLeft: 6,
        fontFamily: FONT_FAMILY_MEDIUM,
    },
    contentOverlay: {
        marginTop: -40,
        paddingHorizontal: 16,
    },
    premiumCard: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 24,
        padding: 20,
        marginBottom: 16,
        elevation: 8,
        shadowColor: COLORS.PURPLE_300,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.08,
        shadowRadius: 20,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    cardTitlePremium: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    iconCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: COLORS.PURPLE_50,
        justifyContent: 'center',
        alignItems: 'center',
    },
    userSection: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    userDetails: {
        flex: 1,
    },
    avatarLarge: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    avatarTextLarge: {
        fontSize: 24,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
    },
    nameHeader: {
        fontSize: 17,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    phoneHeader: {
        fontSize: 14,
        color: COLORS.GRAY_500,
        marginTop: 2,
    },
    itemCountBadge: {
        backgroundColor: COLORS.PURPLE_50,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    itemCountText: {
        fontSize: 12,
        color: COLORS.PURPLE_600,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    premiumItemRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#F1F5F9',
    },
    itemInfo: {
        flex: 1,
    },
    premiumItemName: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
    },
    premiumItemQty: {
        fontSize: 12,
        color: COLORS.GRAY_400,
        marginTop: 2,
    },
    premiumItemPrice: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    totalSectionPremium: {
        marginTop: 15,
        backgroundColor: COLORS.PURPLE_50,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 16,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    totalLabelPremium: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_600,
    },
    totalValuePremium: {
        fontSize: 22,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
    },
    trackingContainer: {
        paddingLeft: 10,
        marginTop: 10,
    },
    trackingLine: {
        position: 'absolute',
        left: 14,
        top: 10,
        bottom: 10,
        width: 2,
        backgroundColor: '#F1F5F9',
    },
    trackingPoint: {
        flexDirection: 'row',
    },
    dotLarge: {
        width: 12,
        height: 12,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: COLORS.WHITE,
        elevation: 2,
        marginTop: 4,
    },
    trackingText: {
        marginLeft: 20,
        flex: 1,
    },
    trackingLabel: {
        fontSize: 12,
        color: COLORS.GRAY_400,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        textTransform: 'uppercase',
        letterSpacing: 1,
    },
    trackingValue: {
        fontSize: 15,
        color: COLORS.BLACK,
        fontFamily: FONT_FAMILY_MEDIUM,
        marginTop: 4,
        lineHeight: 22,
    },
    timeBadge: {
        backgroundColor: COLORS.PURPLE_50,
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
        marginTop: 8,
    },
    timeBadgeText: {
        fontSize: 12,
        color: COLORS.PURPLE_600,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    actionSectionPremium: {
        marginTop: 10,
        marginBottom: 40,
    },
    actionButtons: {
        marginTop: 10,
    },
    primaryActionBtn: {
        borderRadius: 16,
        overflow: 'hidden',
        marginTop: 15,
        elevation: 6,
        shadowColor: COLORS.PURPLE_600,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
    },
    actionGradient: {
        height: 54,
        alignItems: 'center',
        justifyContent: 'center',
    },
    actionButtonText: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        fontSize: 16,
    },
    cancelActionBtn: {
        paddingVertical: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 15,
        borderWidth: 1.5,
        borderColor: '#FEE2E2',
        borderRadius: 16,
        backgroundColor: '#FFF1F2',
    },
    cancelActionText: {
        color: COLORS.RED_600,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        fontSize: 15,
    },
    successBannerPremium: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F0FDF4',
        padding: 20,
        borderRadius: 20,
        marginTop: 20,
        borderWidth: 1,
        borderColor: '#DCFCE7',
    },
    successBannerText: {
        marginLeft: 12,
        fontSize: 15,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#166534',
    },
    errorBannerPremium: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFF1F2',
        padding: 20,
        borderRadius: 20,
        marginTop: 20,
        borderWidth: 1,
        borderColor: '#FEE2E2',
    },
    errorBannerText: {
        marginLeft: 12,
        fontSize: 15,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#991B1B',
    },
});

export default OrderDetailsScreen;
