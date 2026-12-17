import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    Alert,
    StatusBar,
    ActivityIndicator,
    Platform,
    TextInput,
    Modal,
} from 'react-native';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../../navigations/types';
import COLORS from '../../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { orderService } from '../../../../services/orderService';
import { useSelector } from 'react-redux';
import { RootState } from '../../../../redux/store';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import Header from '../../../../components/Header';
import LinearGradient from 'react-native-linear-gradient';
import { getDetailedAddressFromCoordinates, requestAndFetchLocation } from '../../../../utils/locationHelper';
import { addressService } from '../../../../services/addressService';
import { SavedAddress } from '../../../../types';
import { useUIStore } from '../../../../store/useUIStore';
import RazorpayCheckout from 'react-native-razorpay';
import InputField from '../../../../components/InputField';
import moment from 'moment';
import { showMessage } from 'react-native-flash-message';
import styles from './styles';

type CheckoutRouteProp = RouteProp<RootStackParamList, 'Checkout'>;

const TIME_SLOTS = [
    { id: 'Morning', label: 'Morning', time: '7 – 9 AM' },
    { id: 'Noon', label: 'Noon', time: '12 – 2 PM' },
    { id: 'Evening', label: 'Evening', time: '5 – 7 PM' },
];

const DELIVERY_NOTE_PRESETS = [
    'Call before arriving',
    'Leave at security desk',
    'Leave at door',
    'Don’t ring bell',
    'Handle delicate items carefully',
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
    const [pickupAddress, setPickupAddress] = useState('');
    const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
    const [pickupCoords, setPickupCoords] = useState<number[] | null>(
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
    const [loadingLocation, setLoadingLocation] = useState<boolean>(false);
    const mapPickerResult = useUIStore((state) => state.mapPickerResult);
    const clearMapPickerResult = useUIStore((state) => state.clearMapPickerResult);

    useEffect(() => {
        if (mapPickerResult?.targetKey === 'checkout') {
            setSelectedAddressId(null);
            setPickupCoords([mapPickerResult.longitude, mapPickerResult.latitude]);
            setPickupAddress(cleanAddressText(mapPickerResult.address));
            clearMapPickerResult();
        }
    }, [mapPickerResult, clearMapPickerResult]);
    const [pendingDraftOrderCode, setPendingDraftOrderCode] = useState<string | null>(null);
    const [pendingVerifyPayload, setPendingVerifyPayload] = useState<{
        orderId: string;
        razorpayOrderId: string;
        razorpayPaymentId: string;
        razorpaySignature: string;
    } | null>(null);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState<'online' | 'cod'>('online');
    const [deliveryNotes, setDeliveryNotes] = useState('');
    const [isNotesFocused, setIsNotesFocused] = useState(false);

    const handleTogglePresetNote = (preset: string) => {
        if (deliveryNotes.includes(preset)) {
            const cleaned = deliveryNotes
                .replace(preset, '')
                .replace(/^[\s,.;\n]+|[\s,.;\n]+$/g, '')
                .replace(/([,.;\n])\s*([,.;\n])/g, '$1 ')
                .trim();
            setDeliveryNotes(cleaned);
        } else {
            const current = deliveryNotes.trim();
            const separator = current.length > 0 ? (current.endsWith('.') || current.endsWith('!') ? ' ' : '. ') : '';
            const nextText = `${current}${separator}${preset}`.slice(0, 1000);
            setDeliveryNotes(nextText);
        }
    };

    useEffect(() => {
        const loadSavedAddresses = async () => {
            try {
                const res = await addressService.getAll();
                const list = res.data || [];
                setSavedAddresses(list);

                const defaultAddr = list.find(a => a.isDefault);
                if (defaultAddr) {
                    setSelectedAddressId(defaultAddr._id);
                    setPickupAddress(cleanAddressText(defaultAddr.fullAddress));
                    if (defaultAddr.location?.coordinates && Array.isArray(defaultAddr.location.coordinates) && defaultAddr.location.coordinates.length === 2) {
                        setPickupCoords(defaultAddr.location.coordinates);
                    }
                }
            } catch (err) {
                console.log("[CHECKOUT] Saved addresses fetch error:", err);
            }
        };
        loadSavedAddresses();
    }, []);

    useEffect(() => {
        if (route.params?.selectedSavedAddress) {
            const saved = route.params.selectedSavedAddress as SavedAddress;
            setSelectedAddressId(saved._id || null);
            if (saved.fullAddress) {
                setPickupAddress(cleanAddressText(saved.fullAddress));
            }
            if (saved.location?.coordinates && Array.isArray(saved.location.coordinates) && saved.location.coordinates.length === 2) {
                setPickupCoords(saved.location.coordinates);
            }
        }
    }, [route.params?.selectedSavedAddress]);

    useEffect(() => {
        const initCoordinates = async () => {
            const userCoords = user?.location?.coordinates;
            const validUserCoords = userCoords && Array.isArray(userCoords) && userCoords.length === 2
                ? userCoords
                : null;

            if (validUserCoords) {
                setPickupCoords(prev => prev || validUserCoords);
            } else {
                try {
                    const result = await requestAndFetchLocation();
                    if (result.coords) {
                        const fetchedCoords = [result.coords.longitude, result.coords.latitude];
                        setPickupCoords(prev => prev || fetchedCoords);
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

    const handleUseCurrent = async () => {
        try {
            setSelectedAddressId(null);
            setLoadingLocation(true);
            const result = await requestAndFetchLocation();
            if (result.coords) {
                const { latitude, longitude } = result.coords;
                const detailed = await getDetailedAddressFromCoordinates(latitude, longitude);
                const fullAddressWithCity = detailed.city && !detailed.displayName.toLowerCase().startsWith(detailed.city.toLowerCase())
                    ? `${detailed.city}, ${detailed.displayName}`
                    : detailed.displayName;

                setPickupAddress(fullAddressWithCity);
                setPickupCoords([longitude, latitude]);
            } else if (result.error) {
                Alert.alert('Error', 'Could not fetch location. Please enter address manually.');
            }
        } catch (error) {
            console.error("Location error:", error);
        } finally {
            setLoadingLocation(false);
        }
    };

    const handlePlaceOrder = async () => {
        const cleanedPickup = pickupAddress.trim();

        if (!cleanedPickup) {
            showMessage({
                message: "Address Required",
                description: "Please provide your pickup address.",
                type: "warning",
                icon: "warning"
            });
            return;
        }

        if (cleanedPickup.length < 5) {
            showMessage({
                message: "Address Too Short",
                description: "Pickup address must be at least 5 characters long.",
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

        const isValidCoords = (coords: any) => {
            return Array.isArray(coords) &&
                coords.length === 2 &&
                typeof coords[0] === 'number' && !isNaN(coords[0]) &&
                typeof coords[1] === 'number' && !isNaN(coords[1]);
        };

        const userLocCoords = user?.location?.coordinates;
        const validUserCoords = isValidCoords(userLocCoords) ? (userLocCoords as number[]) : null;

        let finalPickupCoords = isValidCoords(pickupCoords) ? pickupCoords : validUserCoords;

        if (!finalPickupCoords) {
            try {
                const locResult = await requestAndFetchLocation();
                if (locResult.coords) {
                    finalPickupCoords = [locResult.coords.longitude, locResult.coords.latitude];
                }
            } catch (locErr) {
            }
        }

        if (!isValidCoords(finalPickupCoords)) {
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

            const formattedServices = items.map((i: any) => ({
                name: String(i.name || '').trim(),
                quantity: Number(i.quantity) || 1,
                price: Number(i.price) || 0
            }));

            // Guide Section 4.5: Backend computes immutable price snapshots & supplies Dhobi delivery address.
            const orderPayload = {
                providerId,
                services: formattedServices,
                pickupAddress: cleanedPickup,
                pickupLocation: {
                    type: 'Point',
                    coordinates: finalPickupCoords
                },
                pickupTime: pickupTimeISO,
                deliveryTime: deliveryTimeISO,
                amount: total,
                paymentMethod,
                ...(deliveryNotes.trim() ? { deliveryNotes: deliveryNotes.trim().slice(0, 1000) } : {}),
            };

            console.log("[CHECKOUT] Order Payload:", JSON.stringify(orderPayload, null, 2));

            // If we already have a pending verification payload from an interrupted verify call, retry with exact 4 fields first (Guide Section 12.1)
            if (paymentMethod === 'online' && pendingVerifyPayload) {
                try {
                    const retryVerify = await orderService.verifyPayment(pendingVerifyPayload);
                    if (retryVerify?.success) {
                        setPendingVerifyPayload(null);
                        setPendingDraftOrderCode(null);
                        setShowSuccessModal(true);
                        return;
                    }
                } catch {}
            }

            let platformOrderId = paymentMethod === 'online' ? pendingDraftOrderCode : null;

            if (!platformOrderId) {
                const createResponse = await orderService.create(orderPayload);
                if (!createResponse.success) throw new Error(createResponse.message || "Failed to create order");

                platformOrderId = createResponse.data?.orderId || (createResponse as any)?.orderId || null;

                if (paymentMethod === 'cod') {
                    setShowSuccessModal(true);
                    return;
                }

                if (platformOrderId) {
                    setPendingDraftOrderCode(platformOrderId);
                }
            }

            if (!platformOrderId) {
                throw new Error("Missing order code for payment initiation");
            }

            showMessage({
                message: "Order Initialized",
                description: "Opening payment gateway...",
                type: "info",
                icon: "info"
            });

            const initiateResponse = await orderService.initiatePayment({ orderId: platformOrderId });
            if (!initiateResponse.success) throw new Error(initiateResponse.message || "Failed to initiate online payment");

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
                const verifyPayload = {
                    orderId: platformOrderId!,
                    razorpayOrderId: data.razorpay_order_id,
                    razorpayPaymentId: data.razorpay_payment_id,
                    razorpaySignature: data.razorpay_signature
                };
                setPendingVerifyPayload(verifyPayload);

                try {
                    const verifyResponse = await orderService.verifyPayment(verifyPayload);

                    if (verifyResponse.success) {
                        setPendingVerifyPayload(null);
                        setPendingDraftOrderCode(null);
                        setShowSuccessModal(true);
                    } else {
                        Alert.alert(
                            "Payment Verification Pending",
                            "Payment verification could not be confirmed yet. Tap Pay Online again to retry verification without creating a duplicate order."
                        );
                    }
                } catch (err: any) {
                    console.error("Payment verification error:", err);
                    Alert.alert(
                        "Payment Verification Error",
                        `${err?.response?.data?.message || err?.message || "Failed to verify payment with server."}\n\nYou can tap Pay Online again to safely retry verification.`
                    );
                }
            }).catch((error: any) => {
                console.log("[RAZORPAY CANCELLED/FAILED]", error);
                // Guide Sections 4.5 & 12.1: Online draft is NOT in Order collection yet; do not call cancelOrder.
                Alert.alert("Payment Cancelled", error?.description || "Payment process was cancelled. Your checkout draft is preserved if you wish to retry.");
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

    const isContinueDisabled = !pickupAddress || !selectedPickupSlot || !selectedDeliverySlot || isPlacingOrder;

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
                <View style={styles.cardContainer}>
                    <View style={styles.cardHeaderRow}>
                        <View style={styles.cardHeaderTitleGroup}>
                            <View style={styles.iconCircle}>
                                <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                            </View>
                            <Text style={styles.cardTitle}>Pickup Address</Text>
                        </View>

                        <TouchableOpacity
                            style={styles.headerSavedBtn}
                            onPress={() => navigation.navigate('AddressList', { fromCheckout: true, providerId, items })}
                            activeOpacity={0.7}
                        >
                            <Text style={styles.headerSavedBtnText}>Saved Addresses</Text>
                        </TouchableOpacity>
                    </View>

                    {savedAddresses.length > 0 && (
                        <View style={{ marginBottom: 14 }}>
                            <Text style={styles.subHeaderLabel}>QUICK SELECT SAVED ADDRESS</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                                {savedAddresses.map((addr) => {
                                    const isSelected = selectedAddressId === addr._id || cleanAddressText(pickupAddress) === cleanAddressText(addr.fullAddress);
                                    return (
                                        <TouchableOpacity
                                            key={addr._id}
                                            style={[styles.quickAddressPill, isSelected && styles.quickAddressPillActive]}
                                            onPress={() => {
                                                if (isSelected) {
                                                    setSelectedAddressId(null);
                                                    setPickupAddress('');
                                                } else {
                                                    setSelectedAddressId(addr._id);
                                                    const cleaned = cleanAddressText(addr.fullAddress);
                                                    setPickupAddress(cleaned);
                                                    if (addr.location?.coordinates && Array.isArray(addr.location.coordinates) && addr.location.coordinates.length === 2) {
                                                        setPickupCoords(addr.location.coordinates);
                                                    }
                                                }
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                {isSelected && (
                                                    <SvgXml xml={SVG_ICON.Check_Mark(COLORS.PURPLE_600)} width={12} height={12} style={{ marginRight: 4 }} />
                                                )}
                                                <Text style={[styles.quickAddressText, isSelected && styles.quickAddressTextActive]}>
                                                    {addr.label.toUpperCase()}
                                                </Text>
                                            </View>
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

                    <View style={styles.addressInputContainer}>
                        <View style={styles.labelRow}>
                            <Text style={styles.inputLabel}>Pickup Address <Text style={{ color: COLORS.RED_600 }}>*</Text></Text>
                            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                                {pickupAddress.length > 0 && (
                                    <TouchableOpacity
                                        onPress={() => {
                                            setPickupAddress('');
                                            setSelectedAddressId(null);
                                        }}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={styles.clearNotesText}>Clear</Text>
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity
                                    onPress={() =>
                                        navigation.navigate('MapAddressPicker', {
                                            targetKey: 'checkout',
                                            title: 'Pick Pickup Location',
                                            initialCoordinate:
                                                pickupCoords && pickupCoords.length === 2
                                                    ? { latitude: pickupCoords[1], longitude: pickupCoords[0] }
                                                    : null,
                                            initialAddress: pickupAddress,
                                        })
                                    }
                                    style={styles.useCurrentBtn}
                                    activeOpacity={0.7}
                                >
                                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.INDIGO_600)} width={12} height={12} />
                                    <Text style={[styles.useCurrentText, { color: COLORS.INDIGO_600 }]}>Map</Text>
                                </TouchableOpacity>
                                <TouchableOpacity onPress={handleUseCurrent} style={styles.useCurrentBtn} activeOpacity={0.7}>
                                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                                    <Text style={styles.useCurrentText}>GPS</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                        <InputField
                            label=""
                            placeholder="Enter full pickup address with landmark..."
                            value={cleanAddressText(pickupAddress)}
                            onChangeText={(text) => {
                                setSelectedAddressId(null);
                                setPickupAddress(text.replace(/[^a-zA-Z0-9\s,\-]/g, '').replace(/^\s+/, ''));
                            }}
                            multiline
                            maxLength={150}
                            loading={loadingLocation}
                            iconSource={SVG_ICON.Location_Icon(COLORS.PURPLE_600)}
                        />
                    </View>
                </View>

                <View style={styles.cardContainer}>
                    <View style={styles.cardHeaderRow}>
                        <View style={styles.cardHeaderTitleGroup}>
                            <View style={styles.iconCircle}>
                                <SvgXml xml={SVG_ICON.Document_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                            </View>
                            <Text style={styles.cardTitle}>Delivery Instructions</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View style={styles.optionalBadgeContainer}>
                                <Text style={styles.optionalBadgeText}>Optional</Text>
                            </View>
                            {deliveryNotes.length > 0 && (
                                <TouchableOpacity
                                    onPress={() => setDeliveryNotes('')}
                                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                    activeOpacity={0.7}
                                >
                                    <Text style={styles.clearNotesText}>Clear</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    <Text style={styles.notesHelperText}>
                        Add any specific pickup, delivery, gate pass, or laundry care instructions (max 1,000 characters).
                    </Text>

                    <View style={styles.presetsRow}>
                        {DELIVERY_NOTE_PRESETS.map((preset, index) => {
                            const isSelected = deliveryNotes.includes(preset);
                            return (
                                <TouchableOpacity
                                    key={index}
                                    style={[
                                        styles.presetChip,
                                        isSelected && styles.presetChipActive
                                    ]}
                                    onPress={() => handleTogglePresetNote(preset)}
                                    activeOpacity={0.7}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        {isSelected ? (
                                            <SvgXml xml={SVG_ICON.Check_Mark(COLORS.PURPLE_600)} width={12} height={12} style={{ marginRight: 4 }} />
                                        ) : (
                                            <Text style={[styles.presetChipText, { marginRight: 2 }]}>+ </Text>
                                        )}
                                        <Text style={[
                                            styles.presetChipText,
                                            isSelected && styles.presetChipTextActive
                                        ]}>
                                            {preset}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <View style={[
                        styles.notesInputContainer,
                        isNotesFocused && styles.notesInputContainerFocused
                    ]}>
                        <TextInput
                            style={styles.notesTextInput}
                            placeholder="e.g. Please call before arriving. Leave completed order with security desk."
                            placeholderTextColor={COLORS.GRAY_400}
                            value={deliveryNotes}
                            onChangeText={(text) => {
                                if (text.length <= 1000) {
                                    setDeliveryNotes(text);
                                }
                            }}
                            multiline
                            numberOfLines={3}
                            maxLength={1000}
                            textAlignVertical="top"
                            onFocus={() => setIsNotesFocused(true)}
                            onBlur={() => setIsNotesFocused(false)}
                        />
                        <View style={styles.notesCharCounterRow}>
                            <Text style={styles.notesCharLimitHint}>Max 1,000 characters</Text>
                            <Text style={[
                                styles.notesCharCountText,
                                deliveryNotes.length > 900 && styles.notesCharCountTextWarning
                            ]}>
                                {deliveryNotes.length}/1000
                            </Text>
                        </View>
                    </View>
                </View>

                <View style={styles.cardContainer}>
                    <View style={styles.cardHeaderRow}>
                        <View style={styles.cardHeaderTitleGroup}>
                            <View style={styles.iconCircle}>
                                <SvgXml xml={SVG_ICON.clock_Icon(COLORS.PURPLE_600)} width={16} height={16} />
                            </View>
                            <Text style={styles.cardTitle}>Schedule Slot</Text>
                        </View>
                    </View>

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

                    <View style={{ marginTop: 14 }}>
                        <Text style={styles.subHeaderLabel}>PREFERRED PICKUP TIME</Text>
                        {renderTimeSlots(selectedPickupSlot, setSelectedPickupSlot)}
                    </View>

                    <View style={{ marginTop: 14 }}>
                        <Text style={styles.subHeaderLabel}>PREFERRED DELIVERY TIME</Text>
                        {renderTimeSlots(selectedDeliverySlot, setSelectedDeliverySlot)}
                    </View>
                </View>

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
                                {!pickupAddress
                                    ? 'Enter Pickup Address'
                                    : paymentMethod === 'cod'
                                        ? 'Place COD Order'
                                        : 'Pay Online'
                                }
                            </Text>
                        )}
                    </View>
                </TouchableOpacity>
            </View>

            <Modal visible={!!datePickerTarget} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.calendarModalContent}>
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

                        <View style={styles.weekdayRow}>
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((name) => (
                                <Text key={name} style={styles.weekdayText}>{name}</Text>
                            ))}
                        </View>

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


export default CheckoutScreen;
