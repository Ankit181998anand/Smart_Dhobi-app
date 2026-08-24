import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    Alert,
    StatusBar,
    ActivityIndicator,
    Platform,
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
import LinearGradient from 'react-native-linear-gradient';
import { getDetailedAddressFromCoordinates, requestAndFetchLocation } from '../../../utils/locationHelper';
import { addressService } from '../../../services/addressService';
import { SavedAddress } from '../../../types';
// @ts-ignore
import RazorpayCheckout from 'react-native-razorpay';
import InputField from '../../../components/InputField';
import { Modal } from 'react-native';
import moment from 'moment';
import { showMessage } from 'react-native-flash-message';

type CheckoutRouteProp = RouteProp<RootStackParamList, 'Checkout'>;

const TIME_SLOTS = [
    { id: 'Morning', label: 'Morning', time: '7 – 9 AM' },
    { id: 'Noon', label: 'Noon', time: '12 – 2 PM' },
    { id: 'Evening', label: 'Evening', time: '5 – 7 PM' },
];

const cleanAddressText = (text: string): string => {
    if (!text) return '';
    return text.replace(/\s+Indore$/i, '').trim();
};

const CheckoutScreen = () => {
    const route = useRoute<CheckoutRouteProp>();
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const { providerId, items } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);

    const [isPlacingOrder, setIsPlacingOrder] = useState(false);
    const [pickupAddress, setPickupAddress] = useState(user?.serviceAreas || '');
    const [deliveryAddress, setDeliveryAddress] = useState(user?.serviceAreas || '');
    const [pickupCoords, setPickupCoords] = useState<number[] | null>(
        user?.location?.coordinates && Array.isArray(user.location.coordinates) && user.location.coordinates.length === 2
            ? user.location.coordinates
            : null
    );
    const [deliveryCoords, setDeliveryCoords] = useState<number[] | null>(
        user?.location?.coordinates && Array.isArray(user.location.coordinates) && user.location.coordinates.length === 2
            ? user.location.coordinates
            : null
    );
    const [selectedPickupDate, setSelectedPickupDate] = useState<string>(moment().format('YYYY-MM-DD'));
    const [selectedDeliveryDate, setSelectedDeliveryDate] = useState<string>(moment().add(1, 'day').format('YYYY-MM-DD'));
    const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
    const [selectedPickupSlot, setSelectedPickupSlot] = useState<string | null>('Morning');
    const [selectedDeliverySlot, setSelectedDeliverySlot] = useState<string | null>('Noon');
    const [datePickerTarget, setDatePickerTarget] = useState<'pickup' | 'delivery' | null>(null);
    const [currentMonth, setCurrentMonth] = useState<moment.Moment>(moment());
    const [loadingLocation, setLoadingLocation] = useState<'pickup' | 'delivery' | null>(null);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState<'online' | 'cod'>('online');

    // Fetch saved addresses from addressService GET /api/addresses
    useEffect(() => {
        const loadSavedAddresses = async () => {
            try {
                const res = await addressService.getAll();
                const list = res.data || [];
                setSavedAddresses(list);

                // Auto-set default address if available and not yet set
                const defaultAddr = list.find(a => a.isDefault) || list[0];
                if (defaultAddr) {
                    setPickupAddress(prev => prev || defaultAddr.fullAddress);
                    setDeliveryAddress(prev => prev || defaultAddr.fullAddress);
                    if (defaultAddr.location?.coordinates && Array.isArray(defaultAddr.location.coordinates) && defaultAddr.location.coordinates.length === 2) {
                        setPickupCoords(prev => prev || defaultAddr.location.coordinates);
                        setDeliveryCoords(prev => prev || defaultAddr.location.coordinates);
                    }
                }
            } catch (err) {
                console.log("[CHECKOUT] Saved addresses fetch error:", err);
            }
        };
        loadSavedAddresses();
    }, []);

    // Handle address passed back from AddressList screen
    useEffect(() => {
        if (route.params?.selectedSavedAddress) {
            const saved = route.params.selectedSavedAddress as SavedAddress;
            if (saved.fullAddress) {
                setPickupAddress(saved.fullAddress);
                setDeliveryAddress(saved.fullAddress);
            }
            if (saved.location?.coordinates && Array.isArray(saved.location.coordinates) && saved.location.coordinates.length === 2) {
                setPickupCoords(saved.location.coordinates);
                setDeliveryCoords(saved.location.coordinates);
            }
        }
    }, [route.params?.selectedSavedAddress]);

    // Ensure coordinates are initialized on mount if pre-fetched address exists or location is available
    useEffect(() => {
        const initCoordinates = async () => {
            const userCoords = user?.location?.coordinates;
            const validUserCoords = userCoords && Array.isArray(userCoords) && userCoords.length === 2
                ? userCoords
                : null;

            if (validUserCoords) {
                setPickupCoords(prev => prev || validUserCoords);
                setDeliveryCoords(prev => prev || validUserCoords);
            } else {
                try {
                    const result = await requestAndFetchLocation();
                    if (result.coords) {
                        const fetchedCoords = [result.coords.longitude, result.coords.latitude];
                        setPickupCoords(prev => prev || fetchedCoords);
                        setDeliveryCoords(prev => prev || fetchedCoords);
                    }
                } catch (error) {
                    console.log("[CHECKOUT] Mount location fetch error:", error);
                }
            }
        };
        initCoordinates();
    }, [user?.location?.coordinates]);

    const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const total = subtotal;

    const handleUseCurrent = async (type: 'pickup' | 'delivery') => {
        try {
            setLoadingLocation(type);
            const result = await requestAndFetchLocation();
            if (result.coords) {
                const { latitude, longitude } = result.coords;
                const detailed = await getDetailedAddressFromCoordinates(latitude, longitude);
                const fullAddressWithCity = detailed.city && !detailed.displayName.toLowerCase().startsWith(detailed.city.toLowerCase())
                    ? `${detailed.city}, ${detailed.displayName}`
                    : detailed.displayName;

                if (type === 'pickup') {
                    setPickupAddress(fullAddressWithCity);
                    setPickupCoords([longitude, latitude]);
                } else {
                    setDeliveryAddress(fullAddressWithCity);
                    setDeliveryCoords([longitude, latitude]);
                }
            } else if (result.error) {
                Alert.alert('Error', 'Could not fetch location. Please enter address manually.');
            }
        } catch (error) {
            console.error("Location error:", error);
        } finally {
            setLoadingLocation(null);
        }
    };

    const handlePlaceOrder = async () => {
        const cleanedPickup = pickupAddress.trim();
        const cleanedDelivery = deliveryAddress.trim();

        if (!cleanedPickup || !cleanedDelivery) {
            showMessage({
                message: "Address Required",
                description: "Please provide both pickup and delivery addresses.",
                type: "warning",
                icon: "warning"
            });
            return;
        }

        if (cleanedPickup.length < 5 || cleanedDelivery.length < 5) {
            showMessage({
                message: "Address Too Short",
                description: "Pickup and delivery addresses must be at least 5 characters long.",
                type: "warning",
                icon: "warning"
            });
            return;
        }

        if (!selectedPickupSlot || !selectedDeliverySlot) {
            showMessage({
                message: "Time Slot Required",
                description: "Please select preferred pickup and delivery time slots.",
                type: "warning",
                icon: "warning"
            });
            return;
        }

        // Helper to validate [lon, lat] numeric array
        const isValidCoords = (coords: any) => {
            return Array.isArray(coords) &&
                coords.length === 2 &&
                typeof coords[0] === 'number' && !isNaN(coords[0]) &&
                typeof coords[1] === 'number' && !isNaN(coords[1]);
        };

        // Resolve effective coordinates (pickup & delivery)
        const userLocCoords = user?.location?.coordinates;
        const validUserCoords = isValidCoords(userLocCoords) ? (userLocCoords as number[]) : null;

        let finalPickupCoords = isValidCoords(pickupCoords) ? pickupCoords : validUserCoords;
        let finalDeliveryCoords = isValidCoords(deliveryCoords) ? deliveryCoords : validUserCoords;

        // Attempt silent location fallback if coordinates missing
        if (!finalPickupCoords || !finalDeliveryCoords) {
            try {
                const locResult = await requestAndFetchLocation();
                if (locResult.coords) {
                    const fallback = [locResult.coords.longitude, locResult.coords.latitude];
                    if (!finalPickupCoords) finalPickupCoords = fallback;
                    if (!finalDeliveryCoords) finalDeliveryCoords = fallback;
                }
            } catch (locErr) {
                console.log("[CHECKOUT] GPS fallback fetch error:", locErr);
            }
        }

        // Strict Check: Block order placement if coordinates are missing and trigger clear warning toast
        if (!isValidCoords(finalPickupCoords) || !isValidCoords(finalDeliveryCoords)) {
            showMessage({
                message: "Location Coordinates Required",
                description: "Please tap 'GPS' next to address to detect your coordinates before placing the order.",
                type: "warning",
                icon: "warning",
                duration: 4500,
            });
            return;
        }

        try {
            setIsPlacingOrder(true);

            const buildISOString = (dateStr: string, slotId: string) => {
                const hour = slotId === 'Morning' ? 9 : slotId === 'Noon' ? 13 : 18;
                return moment(dateStr).set({ hour, minute: 0, second: 0, millisecond: 0 }).toISOString();
            };

            const pickupTimeISO = buildISOString(selectedPickupDate, selectedPickupSlot || 'Morning');
            const deliveryTimeISO = buildISOString(selectedDeliveryDate, selectedDeliverySlot || 'Noon');

            // Format items/services with fallback IDs & clean properties
            const formattedServices = items.map((i: any) => ({
                serviceId: i.serviceId || i._id || i.id || '',
                _id: i._id || i.serviceId || i.id || '',
                name: String(i.name || '').trim(),
                quantity: Number(i.quantity) || 1,
                price: Number(i.price) || 0
            }));

            // Fully comprehensive Order Payload to satisfy all backend schema requirements
            const effectiveUserId = (user as any)?._id || (user as any)?.id || '';
            const orderPayload = {
                userId: effectiveUserId,
                customerId: effectiveUserId,
                providerId: providerId,
                dhobiId: providerId,
                items: formattedServices,
                services: formattedServices,
                pickupAddress: cleanedPickup,
                pickupLocation: {
                    type: 'Point',
                    coordinates: finalPickupCoords
                },
                deliveryAddress: cleanedDelivery,
                deliveryLocation: {
                    type: 'Point',
                    coordinates: finalDeliveryCoords
                },
                pickupDate: selectedPickupDate,
                pickupSlot: selectedPickupSlot || 'Morning',
                deliveryDate: selectedDeliveryDate,
                deliverySlot: selectedDeliverySlot || 'Noon',
                pickupTime: pickupTimeISO,
                deliveryTime: deliveryTimeISO,
                totalAmount: total,
                amount: total,
                totalPrice: total,
                subtotal: subtotal,
                paymentMethod: paymentMethod, // 'online' or 'cod'
                paymentType: paymentMethod,
                isPartialPayment: false,
                status: 'pending',
                paymentStatus: 'pending',
            };

            console.log("[CHECKOUT] Complete Exhaustive Order Payload:", JSON.stringify(orderPayload, null, 2));

            const createResponse = await orderService.create(orderPayload);
            if (!createResponse.success) throw new Error(createResponse.message || "Failed to create order");

            const platformOrderId = createResponse.data?.orderId || (createResponse.data as any)?._id || (createResponse as any)?.orderId;

            // Handle COD Order (Direct Placement)
            if (paymentMethod === 'cod') {
                setShowSuccessModal(true);
                return;
            }

            // Handle Online Payment (Razorpay Payment Gateway & Verification)
            showMessage({
                message: "Order Initialized",
                description: "Opening payment gateway...",
                type: "info",
                icon: "info"
            });

            // 2. Initiate Payment
            const initiateResponse = await orderService.initiatePayment({ orderId: platformOrderId });
            if (!initiateResponse.success) throw new Error(initiateResponse.message || "Failed to initiate online payment");

            const { razorpayOrderId, key, amount, currency } = initiateResponse.data;

            // 3. Razorpay Checkout Modal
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
                // 4. Verify Payment after Razorpay Gateway success
                try {
                    const verifyResponse = await orderService.verifyPayment({
                        orderId: platformOrderId,
                        razorpayOrderId: data.razorpay_order_id,
                        razorpayPaymentId: data.razorpay_payment_id,
                        razorpaySignature: data.razorpay_signature
                    });

                    if (verifyResponse.success) {
                        setShowSuccessModal(true);
                    } else {
                        Alert.alert("Payment Verification Failed", "Payment verification could not be completed. Please contact support.");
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
            console.error("Place order error:", error);
            const serverResponse = error.response?.data;
            const detailedError =
                serverResponse?.message ||
                serverResponse?.error ||
                (Array.isArray(serverResponse?.errors) ? serverResponse.errors.join(', ') : null) ||
                error.message ||
                "Failed to place order. Please try again.";

            showMessage({
                message: "Order Creation Failed",
                description: String(detailedError),
                type: "danger",
                icon: "danger",
                duration: 5000,
            });
        } finally {
            setIsPlacingOrder(false);
        }
    };

    const handlePickupDateSelect = (dateStr: string) => {
        setSelectedPickupDate(dateStr);
        const nextDay = moment(dateStr).add(1, 'day').format('YYYY-MM-DD');
        if (moment(selectedDeliveryDate).isSameOrBefore(moment(dateStr), 'day')) {
            setSelectedDeliveryDate(nextDay);
        }
    };

    const handlePrevMonth = () => {
        const prev = currentMonth.clone().subtract(1, 'month');
        if (prev.isSameOrAfter(moment().startOf('month'))) {
            setCurrentMonth(prev);
        }
    };

    const handleNextMonth = () => {
        setCurrentMonth(prev => prev.clone().add(1, 'month'));
    };

    const getCalendarGridDays = (monthMoment: moment.Moment) => {
        const startOfMonth = monthMoment.clone().startOf('month');
        const daysInMonth = monthMoment.daysInMonth();
        const startDayOfWeek = startOfMonth.day();

        const days: ({ day: number; dateStr: string } | null)[] = [];

        for (let i = 0; i < startDayOfWeek; i++) {
            days.push(null);
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const d = monthMoment.clone().date(day);
            days.push({
                day,
                dateStr: d.format('YYYY-MM-DD')
            });
        }

        return days;
    };

    const renderTimeSlots = (selected: string | null, onSelect: (id: string) => void) => (
        <View style={styles.timeSlotGrid}>
            {TIME_SLOTS.map((slot) => {
                const isSelected = selected === slot.id;
                return (
                    <TouchableOpacity
                        key={slot.id}
                        style={[
                            styles.timeSlotCard,
                            isSelected && styles.activeTimeSlot
                        ]}
                        onPress={() => onSelect(slot.id)}
                        activeOpacity={0.7}
                    >
                        <Text style={[styles.slotLabel, isSelected && styles.activeText]}>{slot.label}</Text>
                        <Text style={[styles.slotTime, isSelected && styles.activeSubText]}>{slot.time}</Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );

    const isContinueDisabled = !pickupAddress || !deliveryAddress || !selectedPickupSlot || !selectedDeliverySlot || isPlacingOrder;

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 50 : 20) }]}>
            <StatusBar barStyle="dark-content" />
            <Header
                title="Checkout"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 140 }}>
                {/* Pickup & Delivery Section */}
                <View style={styles.cardContainer}>
                    <View style={styles.cardHeaderRow}>
                        <View style={styles.cardHeaderTitleGroup}>
                            <View style={styles.iconCircle}>
                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                            </View>
                            <Text style={styles.cardTitle}>Pickup & Delivery</Text>
                        </View>

                        <TouchableOpacity
                            style={styles.headerSavedBtn}
                            onPress={() => navigation.navigate('AddressList', { fromCheckout: true, providerId, items })}
                            activeOpacity={0.7}
                        >
                            <Text style={styles.headerSavedBtnText}>Saved Addresses</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Quick Saved Address Selector Pills */}
                    {savedAddresses.length > 0 && (
                        <View style={{ marginBottom: 14 }}>
                            <Text style={styles.subHeaderLabel}>QUICK SELECT SAVED ADDRESS</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                                {savedAddresses.map((addr) => {
                                    const isSelected = pickupAddress === addr.fullAddress;
                                    return (
                                        <TouchableOpacity
                                            key={addr._id}
                                            style={[styles.quickAddressPill, isSelected && styles.quickAddressPillActive]}
                                            onPress={() => {
                                                const cleaned = cleanAddressText(addr.fullAddress);
                                                setPickupAddress(cleaned);
                                                setDeliveryAddress(cleaned);
                                                if (addr.location?.coordinates && Array.isArray(addr.location.coordinates) && addr.location.coordinates.length === 2) {
                                                    setPickupCoords(addr.location.coordinates);
                                                    setDeliveryCoords(addr.location.coordinates);
                                                }
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[styles.quickAddressText, isSelected && styles.quickAddressTextActive]}>
                                                {addr.label.toUpperCase()}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}

                                <TouchableOpacity
                                    style={styles.quickAddressPillAdd}
                                    onPress={() => navigation.navigate('AddressList', { fromCheckout: true, providerId, items })}
                                    activeOpacity={0.7}
                                >
                                    <Text style={styles.quickAddressAddText}>+ Add New</Text>
                                </TouchableOpacity>
                            </ScrollView>
                        </View>
                    )}

                    {/* Pickup Address Field */}
                    <View style={styles.addressInputContainer}>
                        <View style={styles.labelRow}>
                            <Text style={styles.inputLabel}>Pickup Address <Text style={{ color: COLORS.RED_600 }}>*</Text></Text>
                            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                                <TouchableOpacity onPress={() => handleUseCurrent('pickup')} style={styles.useCurrentBtn} activeOpacity={0.7}>
                                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                                    <Text style={styles.useCurrentText}>GPS</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                        <InputField
                            label=""
                            placeholder="Enter full pickup address with landmark..."
                            value={cleanAddressText(pickupAddress)}
                            onChangeText={(text) => setPickupAddress(text.replace(/[^a-zA-Z0-9\s,\-]/g, '').replace(/^\s+/, ''))}
                            multiline
                            maxLength={150}
                            loading={loadingLocation === 'pickup'}
                            iconSource={SVG_ICON.Location_Icon(COLORS.PURPLE_600)}
                        />
                    </View>

                    {/* Delivery Address Field */}
                    <View style={[styles.addressInputContainer, { marginTop: 10 }]}>
                        <View style={styles.labelRow}>
                            <Text style={styles.inputLabel}>Delivery Address <Text style={{ color: COLORS.RED_600 }}>*</Text></Text>
                            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                                <TouchableOpacity onPress={() => handleUseCurrent('delivery')} style={styles.useCurrentBtn} activeOpacity={0.7}>
                                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                                    <Text style={styles.useCurrentText}>GPS</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                        <InputField
                            label=""
                            placeholder="Enter full delivery address with landmark..."
                            value={cleanAddressText(deliveryAddress)}
                            onChangeText={(text) => setDeliveryAddress(text.replace(/[^a-zA-Z0-9\s,\-]/g, '').replace(/^\s+/, ''))}
                            multiline
                            maxLength={150}
                            loading={loadingLocation === 'delivery'}
                            iconSource={SVG_ICON.Location_Icon(COLORS.PURPLE_600)}
                        />
                    </View>
                </View>

                {/* Schedule Pickup & Delivery Card */}
                <View style={styles.cardContainer}>
                    <View style={styles.cardHeaderRow}>
                        <View style={styles.cardHeaderTitleGroup}>
                            <View style={styles.iconCircle}>
                                <SvgXml xml={SVG_ICON.clock_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                            </View>
                            <Text style={styles.cardTitle}>Schedule Slot</Text>
                        </View>
                    </View>

                    {/* Date Selection Row */}
                    <View style={styles.dateGridRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.subHeaderLabel}>PICKUP DATE</Text>
                            <TouchableOpacity
                                style={styles.dateInputField}
                                onPress={() => setDatePickerTarget('pickup')}
                                activeOpacity={0.7}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Text style={styles.dateInputText}>{moment(selectedPickupDate).format('D MMM YYYY')}</Text>
                                </View>
                                <Text style={styles.dateSelectChip}>Select</Text>
                            </TouchableOpacity>
                        </View>

                        <View style={{ flex: 1 }}>
                            <Text style={styles.subHeaderLabel}>DELIVERY DATE</Text>
                            <TouchableOpacity
                                style={styles.dateInputField}
                                onPress={() => setDatePickerTarget('delivery')}
                                activeOpacity={0.7}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Text style={styles.dateInputText}>{moment(selectedDeliveryDate).format('D MMM YYYY')}</Text>
                                </View>
                                <Text style={styles.dateSelectChip}>Select</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Preferred Pickup Time */}
                    <View style={{ marginTop: 14 }}>
                        <Text style={styles.subHeaderLabel}>PREFERRED PICKUP TIME</Text>
                        {renderTimeSlots(selectedPickupSlot, setSelectedPickupSlot)}
                    </View>

                    {/* Preferred Delivery Time */}
                    <View style={{ marginTop: 14 }}>
                        <Text style={styles.subHeaderLabel}>PREFERRED DELIVERY TIME</Text>
                        {renderTimeSlots(selectedDeliverySlot, setSelectedDeliverySlot)}
                    </View>
                </View>

                {/* Payment Method Section */}
                <View style={styles.cardContainer}>
                    <View style={styles.cardHeaderRow}>
                        <View style={styles.cardHeaderTitleGroup}>
                            <View style={styles.iconCircle}>
                                <SvgXml xml={SVG_ICON.Doller_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                            </View>
                            <Text style={styles.cardTitle}>Payment Method</Text>
                        </View>
                    </View>

                    <TouchableOpacity
                        style={[
                            styles.paymentOptionCard,
                            paymentMethod === 'online' && styles.paymentOptionActive
                        ]}
                        onPress={() => setPaymentMethod('online')}
                        activeOpacity={0.7}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                            <View style={[styles.radioCircle, paymentMethod === 'online' && styles.radioCircleActive]}>
                                {paymentMethod === 'online' && <View style={styles.radioDot} />}
                            </View>
                            <View style={{ marginLeft: 12, flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <Text style={styles.paymentOptionTitle}>Online Payment (Razorpay)</Text>
                                    <Text style={styles.fastPayChip}>Fast & Safe</Text>
                                </View>
                                <Text style={styles.paymentOptionSub}>Pay via UPI (GPay, PhonePe), Cards & NetBanking</Text>
                            </View>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            styles.paymentOptionCard,
                            paymentMethod === 'cod' && styles.paymentOptionActive,
                            { marginTop: 10 }
                        ]}
                        onPress={() => setPaymentMethod('cod')}
                        activeOpacity={0.7}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                            <View style={[styles.radioCircle, paymentMethod === 'cod' && styles.radioCircleActive]}>
                                {paymentMethod === 'cod' && <View style={styles.radioDot} />}
                            </View>
                            <View style={{ marginLeft: 12, flex: 1 }}>
                                <Text style={styles.paymentOptionTitle}>Cash on Delivery (COD)</Text>
                                <Text style={styles.paymentOptionSub}>Pay cash when clothes are delivered</Text>
                            </View>
                        </View>
                    </TouchableOpacity>
                </View>

                {/* Order Summary Receipt */}
                <View style={styles.cardContainer}>
                    <View style={styles.cardHeaderRow}>
                        <View style={styles.cardHeaderTitleGroup}>
                            <View style={styles.iconCircle}>
                                <SvgXml xml={SVG_ICON.Bag_Timer(COLORS.PURPLE_600)} width={16} height={16} />
                            </View>
                            <Text style={styles.cardTitle}>Order Summary</Text>
                        </View>
                        <Text style={styles.itemsCountBadge}>{items.length} {items.length === 1 ? 'Item' : 'Items'}</Text>
                    </View>

                    {items.map((item, index) => (
                        <View key={index} style={styles.itemRow}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <View style={styles.itemQtyBadge}>
                                    <Text style={styles.itemQtyBadgeText}>{item.quantity}x</Text>
                                </View>
                                <View>
                                    <Text style={styles.itemName}>{item.name}</Text>
                                    <Text style={styles.itemQtyDetail}>₹{item.price} per piece</Text>
                                </View>
                            </View>
                            <Text style={styles.itemPrice}>₹{item.price * item.quantity}</Text>
                        </View>
                    ))}

                    <View style={styles.receiptDivider} />

                    <View style={styles.priceRow}>
                        <Text style={styles.priceLabel}>Item Subtotal</Text>
                        <Text style={styles.priceValue}>₹{total}</Text>
                    </View>

                    <View style={styles.priceRow}>
                        <Text style={styles.priceLabel}>Delivery & Pickup</Text>
                        <Text style={styles.freeBadge}>FREE</Text>
                    </View>

                    <View style={[styles.priceRow, styles.totalRow]}>
                        <Text style={styles.totalLabel}>Grand Total</Text>
                        <Text style={styles.totalValue}>₹{total}</Text>
                    </View>
                </View>

            </ScrollView>

            {/* Fixed Sticky Bottom Checkout Bar */}
            <View style={[styles.stickyBottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
                <View style={styles.bottomPriceCol}>
                    <Text style={styles.stickyPriceLabel}>TOTAL AMOUNT</Text>
                    <Text style={styles.stickyPriceValue}>₹{total}</Text>
                </View>

                <TouchableOpacity
                    style={[styles.stickyOrderBtn, isContinueDisabled && { opacity: 0.5 }]}
                    onPress={handlePlaceOrder}
                    disabled={isContinueDisabled}
                    activeOpacity={0.8}
                >
                    <View style={styles.stickyOrderGradient}>
                        {isPlacingOrder ? (
                            <ActivityIndicator color={COLORS.WHITE} />
                        ) : (
                            <Text style={styles.stickyOrderText}>
                                {!pickupAddress || !deliveryAddress
                                    ? 'Select Address'
                                    : paymentMethod === 'cod'
                                        ? 'Place COD Order'
                                        : 'Pay Online'
                                }
                            </Text>
                        )}
                    </View>
                </TouchableOpacity>
            </View>

            {/* Visual Calendar Month Grid Modal */}
            <Modal visible={!!datePickerTarget} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.calendarModalContent}>
                        {/* Modal Month Header Navigation */}
                        <View style={styles.calendarHeaderRow}>
                            <TouchableOpacity
                                onPress={handlePrevMonth}
                                disabled={currentMonth.isSameOrBefore(moment(), 'month')}
                                style={[styles.monthNavBtn, currentMonth.isSameOrBefore(moment(), 'month') && { opacity: 0.3 }]}
                            >
                                <Text style={styles.monthNavText}>‹</Text>
                            </TouchableOpacity>

                            <Text style={styles.calendarTitleText}>
                                {datePickerTarget === 'pickup' ? 'Pickup — ' : 'Delivery — '}
                                {currentMonth.format('MMMM YYYY')}
                            </Text>

                            <TouchableOpacity onPress={handleNextMonth} style={styles.monthNavBtn}>
                                <Text style={styles.monthNavText}>›</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Weekday Header Bar */}
                        <View style={styles.weekdayRow}>
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((name) => (
                                <Text key={name} style={styles.weekdayText}>{name}</Text>
                            ))}
                        </View>

                        {/* Calendar Month Grid */}
                        <View style={styles.daysGridContainer}>
                            {getCalendarGridDays(currentMonth).map((item, idx) => {
                                if (!item) {
                                    return <View key={`empty-${idx}`} style={styles.dayCellContainer} />;
                                }

                                const isToday = item.dateStr === moment().format('YYYY-MM-DD');
                                const isSelected = datePickerTarget === 'pickup'
                                    ? selectedPickupDate === item.dateStr
                                    : selectedDeliveryDate === item.dateStr;

                                const minAllowedDate = datePickerTarget === 'delivery'
                                    ? moment(selectedPickupDate).add(1, 'day')
                                    : moment();

                                const isDisabled = moment(item.dateStr).isBefore(minAllowedDate, 'day');

                                return (
                                    <TouchableOpacity
                                        key={item.dateStr}
                                        disabled={isDisabled}
                                        style={styles.dayCellContainer}
                                        onPress={() => {
                                            if (datePickerTarget === 'pickup') {
                                                handlePickupDateSelect(item.dateStr);
                                            } else {
                                                setSelectedDeliveryDate(item.dateStr);
                                            }
                                            setDatePickerTarget(null);
                                        }}
                                    >
                                        <View style={[
                                            styles.dayCellCircle,
                                            isSelected && styles.dayCellSelected,
                                            isToday && !isSelected && styles.dayCellToday,
                                            isDisabled && styles.dayCellDisabled
                                        ]}>
                                            <Text style={[
                                                styles.dayCellText,
                                                isSelected && styles.dayCellTextSelected,
                                                isDisabled && styles.dayCellTextDisabled
                                            ]}>
                                                {item.day}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <View style={{ flexDirection: 'row', gap: 10, marginTop: 15, width: '100%' }}>
                            <TouchableOpacity
                                style={[styles.modalBtn, { flex: 1 }]}
                                onPress={() => setDatePickerTarget(null)}
                            >
                                <View style={[styles.modalBtnGradient, { backgroundColor: COLORS.GRAY_200 }]}>
                                    <Text style={[styles.modalBtnText, { color: COLORS.BLACK, fontSize: 14 }]}>Cancel</Text>
                                </View>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>


            {/* Success Modal */}
            <Modal visible={showSuccessModal} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.successIconWrapper}>
                            <LinearGradient
                                colors={['#10B981', '#059669']}
                                style={styles.successGradient}
                            >
                                <SvgXml xml={SVG_ICON.Check_Circle(COLORS.WHITE)} width={40} height={40} />
                            </LinearGradient>
                        </View>
                        <Text style={styles.modalTitle}>Order Placed Successfully!</Text>
                        <Text style={styles.modalSubtitle}>Your laundry order has been scheduled. You can track its status in the Orders tab.</Text>

                        <TouchableOpacity
                            style={styles.modalBtn}
                            onPress={() => {
                                setShowSuccessModal(false);
                                navigation.navigate('MainTabs', {
                                    type: 'customer',
                                    screen: 'Orders',
                                    params: { type: 'customer' }
                                } as any);
                            }}
                        >
                            <LinearGradient
                                colors={['#4F46E5', '#7C3AED']}
                                style={styles.modalBtnGradient}
                            >
                                <Text style={styles.modalBtnText}>View My Orders</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    cardContainer: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 18,
        padding: 16,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        shadowColor: '#64748B',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 3,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    cardHeaderTitleGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    iconCircle: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: '#FAF5FF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardTitle: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#1E293B',
    },
    headerSavedBtn: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
        backgroundColor: '#FAF5FF',
        borderWidth: 1,
        borderColor: '#E9D5FF',
    },
    headerSavedBtnText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_700,
    },
    subHeaderLabel: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#64748B',
        letterSpacing: 0.6,
        marginBottom: 6,
        textTransform: 'uppercase',
    },
    quickAddressPill: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 20,
        backgroundColor: '#F8FAFC',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    quickAddressPillActive: {
        backgroundColor: '#FAF5FF',
        borderColor: COLORS.PURPLE_600,
    },
    quickAddressText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#475569',
    },
    quickAddressTextActive: {
        color: COLORS.PURPLE_700,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    quickAddressPillAdd: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 20,
        backgroundColor: '#FAF5FF',
        borderWidth: 1,
        borderColor: '#E9D5FF',
    },
    quickAddressAddText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
    },
    addressInputContainer: {
        marginBottom: 4,
    },
    labelRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 6,
    },
    inputLabel: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#334155',
    },
    useCurrentBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FAF5FF',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#F3E8FF',
    },
    useCurrentText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
        marginLeft: 3,
    },
    dateGridRow: {
        flexDirection: 'row',
        gap: 10,
    },
    dateInputField: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: '#F8FAFC',
    },
    dateInputText: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#0F172A',
    },
    dateSelectChip: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
        backgroundColor: '#FAF5FF',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    timeSlotGrid: {
        flexDirection: 'row',
        gap: 8,
    },
    timeSlotCard: {
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 4,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        alignItems: 'center',
        backgroundColor: '#F8FAFC',
    },
    activeTimeSlot: {
        borderColor: COLORS.PURPLE_600,
        backgroundColor: '#FAF5FF',
    },
    slotIcon: {
        fontSize: 16,
        marginBottom: 2,
    },
    slotLabel: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#334155',
    },
    slotTime: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: '#64748B',
        marginTop: 2,
    },
    activeText: {
        color: COLORS.PURPLE_700,
    },
    activeSubText: {
        color: COLORS.PURPLE_600,
    },
    paymentOptionCard: {
        padding: 14,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#F8FAFC',
    },
    paymentOptionActive: {
        borderColor: COLORS.PURPLE_600,
        backgroundColor: '#FAF5FF',
    },
    radioCircle: {
        width: 18,
        height: 18,
        borderRadius: 9,
        borderWidth: 2,
        borderColor: '#94A3B8',
        alignItems: 'center',
        justifyContent: 'center',
    },
    radioCircleActive: {
        borderColor: COLORS.PURPLE_600,
    },
    radioDot: {
        width: 9,
        height: 9,
        borderRadius: 4.5,
        backgroundColor: COLORS.PURPLE_600,
    },
    paymentOptionTitle: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#0F172A',
    },
    paymentOptionSub: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: '#64748B',
        marginTop: 2,
    },
    fastPayChip: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#16A34A',
        backgroundColor: '#DCFCE7',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    itemsCountBadge: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_700,
        backgroundColor: '#FAF5FF',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 10,
    },
    itemRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    itemQtyBadge: {
        width: 24,
        height: 24,
        borderRadius: 6,
        backgroundColor: '#F1F5F9',
        justifyContent: 'center',
        alignItems: 'center',
    },
    itemQtyBadgeText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#334155',
    },
    itemName: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#0F172A',
    },
    itemQtyDetail: {
        fontSize: 11,
        color: '#64748B',
        fontFamily: FONT_FAMILY_MEDIUM,
    },
    itemPrice: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#0F172A',
    },
    receiptDivider: {
        height: 1,
        backgroundColor: '#E2E8F0',
        marginVertical: 10,
    },
    priceRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    priceLabel: {
        fontSize: 13,
        color: '#64748B',
        fontFamily: FONT_FAMILY_MEDIUM,
    },
    priceValue: {
        fontSize: 13,
        color: '#0F172A',
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    freeBadge: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#16A34A',
    },
    totalRow: {
        marginTop: 4,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
    },
    totalLabel: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#0F172A',
    },
    totalValue: {
        fontSize: 17,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_700,
    },
    stickyBottomBar: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: COLORS.WHITE,
        paddingHorizontal: 20,
        paddingTop: 12,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.08,
        shadowRadius: 10,
        elevation: 20,
    },
    bottomPriceCol: {
        justifyContent: 'center',
    },
    stickyPriceLabel: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#64748B',
        letterSpacing: 0.5,
    },
    stickyPriceValue: {
        fontSize: 20,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_700,
    },
    stickyOrderBtn: {
        flex: 1,
        marginLeft: 20,
        maxWidth: 210,
    },
    stickyOrderGradient: {
        paddingVertical: 14,
        borderRadius: 14,
        backgroundColor: '#4F46E5',
        justifyContent: 'center',
        alignItems: 'center',
    },
    stickyOrderText: {
        color: COLORS.WHITE,
        fontSize: 14,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    calendarModalContent: {
        width: '92%',
        backgroundColor: COLORS.WHITE,
        borderRadius: 20,
        padding: 18,
        alignItems: 'center',
    },
    calendarHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
        marginBottom: 14,
    },
    calendarTitleText: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    monthNavBtn: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 8,
        backgroundColor: COLORS.GRAY_100,
    },
    monthNavText: {
        fontSize: 22,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
        lineHeight: 24,
    },
    weekdayRow: {
        flexDirection: 'row',
        width: '100%',
        marginBottom: 8,
    },
    weekdayText: {
        flex: 1,
        textAlign: 'center',
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.GRAY_400,
    },
    daysGridContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        width: '100%',
    },
    dayCellContainer: {
        width: '14.28%',
        aspectRatio: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 2,
    },
    dayCellCircle: {
        width: 34,
        height: 34,
        borderRadius: 17,
        justifyContent: 'center',
        alignItems: 'center',
    },
    dayCellSelected: {
        backgroundColor: COLORS.PURPLE_600,
    },
    dayCellToday: {
        borderWidth: 1.5,
        borderColor: COLORS.PURPLE_600,
    },
    dayCellDisabled: {
        backgroundColor: 'transparent',
    },
    dayCellText: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
    },
    dayCellTextSelected: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    dayCellTextDisabled: {
        color: COLORS.GRAY_300,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        width: '100%',
        backgroundColor: COLORS.WHITE,
        borderRadius: 25,
        padding: 30,
        alignItems: 'center',
    },
    successIconWrapper: {
        width: 80,
        height: 80,
        marginBottom: 20,
    },
    successGradient: {
        width: '100%',
        height: '100%',
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalTitle: {
        fontSize: 20,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        textAlign: 'center',
        marginBottom: 10,
    },
    modalSubtitle: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        textAlign: 'center',
        marginBottom: 30,
        lineHeight: 20,
    },
    modalBtn: {
        width: '100%',
    },
    modalBtnGradient: {
        height: 52,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalBtnText: {
        color: COLORS.WHITE,
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
});

export default CheckoutScreen;
