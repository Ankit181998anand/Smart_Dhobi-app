import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    StatusBar,
    Alert,
    Modal,
    ActivityIndicator,
    TouchableWithoutFeedback,
    Platform,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import Header from '../../../components/Header';
import InputField from '../../../components/InputField';
import { showMessage } from 'react-native-flash-message';
import { addressService } from '../../../services/addressService';
import { SavedAddress } from '../../../types';
import { requestAndFetchLocation, getDetailedAddressFromCoordinates } from '../../../utils/locationHelper';
import { useSelector } from 'react-redux';
import { RootState } from '../../../redux/store';

type AddressListRouteProp = RouteProp<RootStackParamList, 'AddressList'>;

const cleanAddressText = (rawStr: string): string => {
    if (!rawStr) return '';
    let cleaned = rawStr.trim();
    // Fix trailing city appended after India like "India Indore" -> "India"
    cleaned = cleaned.replace(/,\s*India\s+[A-Za-z\s]+$/i, ', India');
    cleaned = cleaned.replace(/India\s+[A-Za-z\s]+$/i, 'India');
    return cleaned;
};

const AddressListScreen = () => {
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const route = useRoute<AddressListRouteProp>();
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);

    const fromCheckout = route.params?.fromCheckout;

    const [addresses, setAddresses] = useState<SavedAddress[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isFetchingLocation, setIsFetchingLocation] = useState(false);

    const [label, setLabel] = useState<'home' | 'work' | 'other' | string>('home');
    const [fullAddress, setFullAddress] = useState('');
    const [contactName, setContactName] = useState(user?.name || '');
    const [contactMobile, setContactMobile] = useState(user?.mobile || '');
    const [coords, setCoords] = useState<[number, number] | null>(null);
    const [isDefault, setIsDefault] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    const fetchAddresses = useCallback(async () => {
        try {
            setIsLoading(true);
            const response = await addressService.getAll();
            const list = response.data || [];
            setAddresses(list);
        } catch (error) {
            console.error("Fetch addresses error:", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAddresses();
    }, [fetchAddresses]);

    const handleDetectLocationForAddress = async () => {
        try {
            setIsFetchingLocation(true);
            const result = await requestAndFetchLocation();
            if (result.coords) {
                const { latitude, longitude } = result.coords;
                setCoords([longitude, latitude]);
                const detailed = await getDetailedAddressFromCoordinates(latitude, longitude);
                const addressStr = detailed.city && !detailed.displayName.toLowerCase().startsWith(detailed.city.toLowerCase())
                    ? `${detailed.city}, ${detailed.displayName}`
                    : detailed.displayName;
                setFullAddress(cleanAddressText(addressStr));
            } else {
                Alert.alert("Error", "Unable to fetch current location.");
            }
        } catch (err) {
            console.error("Location detect error:", err);
        } finally {
            setIsFetchingLocation(false);
        }
    };

    const handleSaveAddress = async () => {
        const cleanedLabel = label.trim().toLowerCase() || 'home';
        const cleanedAddress = cleanAddressText(fullAddress);

        if (!cleanedAddress) {
            showMessage({ message: "Error", description: "Please enter full address", type: "danger" });
            return;
        }

        if (cleanedAddress.length < 5) {
            showMessage({ message: "Error", description: "Address must be at least 5 characters long", type: "danger" });
            return;
        }

        let finalCoords = coords;
        if (!finalCoords) {
            const userCoords = user?.location?.coordinates;
            if (userCoords && Array.isArray(userCoords) && userCoords.length === 2) {
                finalCoords = [userCoords[0], userCoords[1]];
            } else {
                finalCoords = [75.8577, 22.7196];
            }
        }

        try {
            setIsSaving(true);
            const payload = {
                label: cleanedLabel,
                fullAddress: cleanedAddress,
                contactName: contactName.trim() || user?.name || '',
                contactMobile: contactMobile.trim() || user?.mobile || '',
                location: {
                    coordinates: finalCoords as [number, number]
                },
                isDefault: isDefault
            };

            if (editingId) {
                await addressService.update(editingId, payload);
                showMessage({ message: "Success", description: "Address updated successfully", type: "success" });
            } else {
                await addressService.create(payload);
                showMessage({ message: "Success", description: "Address saved successfully", type: "success" });
            }

            setShowModal(false);
            resetForm();
            fetchAddresses();
        } catch (error: any) {
            console.error("Save address error:", error);
            Alert.alert("Error", error?.response?.data?.message || "Failed to save address.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleSetDefault = async (id: string) => {
        try {
            await addressService.setDefault(id);
            showMessage({ message: "Success", description: "Default address updated", type: "success" });
            fetchAddresses();
        } catch (error) {
            Alert.alert("Error", "Failed to update default address");
        }
    };

    const handleDelete = (id: string) => {
        Alert.alert("Delete Address", "Are you sure you want to remove this address?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await addressService.delete(id);
                        showMessage({ message: "Deleted", description: "Address removed", type: "info" });
                        fetchAddresses();
                    } catch (error) {
                        Alert.alert("Error", "Failed to delete address");
                    }
                }
            }
        ]);
    };

    const openEditModal = (item: SavedAddress) => {
        setEditingId(item._id);
        setLabel(item.label || 'home');
        setFullAddress(cleanAddressText(item.fullAddress || ''));
        setContactName(item.contactName || user?.name || '');
        setContactMobile(item.contactMobile || user?.mobile || '');
        setCoords(item.location?.coordinates || null);
        setIsDefault(item.isDefault || false);
        setShowModal(true);
    };

    const resetForm = () => {
        setEditingId(null);
        setLabel('home');
        setFullAddress('');
        setContactName(user?.name || '');
        setContactMobile(user?.mobile || '');
        setCoords(null);
        setIsDefault(false);
    };

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Platform.OS === 'android' ? insets.top : 0 }]}>
            <StatusBar barStyle="dark-content" />
            <Header
                title="My Addresses"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            {isLoading ? (
                <View style={styles.loaderContainer}>
                    <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
                </View>
            ) : (
                <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 110 }}>
                    {addresses.map((item) => {
                        const displayAddr = cleanAddressText(item.fullAddress);

                        return (
                            <TouchableOpacity
                                key={item._id}
                                style={[
                                    styles.addressCard,
                                    item.isDefault && styles.addressCardDefault
                                ]}
                                onPress={() => {
                                    if (fromCheckout) {
                                        navigation.navigate('Checkout', {
                                            providerId: route.params?.providerId || '',
                                            items: route.params?.items || [],
                                            selectedSavedAddress: { ...item, fullAddress: displayAddr }
                                        } as any);
                                    }
                                }}
                                activeOpacity={fromCheckout ? 0.7 : 1}
                            >
                                <View style={styles.cardHeader}>
                                    <View style={styles.titleRow}>
                                        <View style={styles.iconChip}>
                                            <Text style={styles.addressLabel}>{item.label.toUpperCase()}</Text>
                                        </View>

                                        {item.isDefault && (
                                            <View style={styles.defaultBadge}>
                                                <Text style={styles.defaultText}>DEFAULT</Text>
                                            </View>
                                        )}
                                    </View>

                                    <View style={styles.actionIcons}>
                                        {!item.isDefault && (
                                            <TouchableOpacity onPress={() => handleSetDefault(item._id)} style={styles.makeDefaultBtn}>
                                                <Text style={styles.makeDefaultText}>Set Default</Text>
                                            </TouchableOpacity>
                                        )}
                                        <TouchableOpacity onPress={() => openEditModal(item)} style={styles.actionCircleBtn}>
                                            <SvgXml xml={SVG_ICON.Edit_Icon(COLORS.PURPLE_600)} width={15} height={15} />
                                        </TouchableOpacity>
                                        <TouchableOpacity onPress={() => handleDelete(item._id)} style={[styles.actionCircleBtn, styles.deleteCircleBtn]}>
                                            <SvgXml xml={SVG_ICON.Trash_Icon(COLORS.RED_600)} width={15} height={15} />
                                        </TouchableOpacity>
                                    </View>
                                </View>

                                <Text style={styles.addressFull}>{displayAddr}</Text>

                                {(item.contactName || item.contactMobile) && (
                                    <View style={styles.contactChipRow}>
                                        {item.contactName ? (
                                            <View style={styles.contactChip}>
                                                <Text style={styles.chipText}>{item.contactName}</Text>
                                            </View>
                                        ) : null}
                                        {item.contactMobile ? (
                                            <View style={styles.contactChip}>
                                                <Text style={styles.chipText}>{item.contactMobile}</Text>
                                            </View>
                                        ) : null}
                                    </View>
                                )}
                            </TouchableOpacity>
                        );
                    })}

                    {addresses.length === 0 && (
                        <View style={styles.emptyState}>
                            <SvgXml xml={SVG_ICON.Location_Icon(COLORS.GRAY_200)} width={80} height={80} />
                            <Text style={styles.emptyText}>No saved addresses found.</Text>
                            <Text style={styles.emptySubText}>Add your home or office address for quicker checkout.</Text>
                        </View>
                    )}
                </ScrollView>
            )}

            <TouchableOpacity
                style={[styles.floatingBtn, { bottom: insets.bottom + 20 }]}
                onPress={() => {
                    resetForm();
                    setShowModal(true);
                }}
            >
                <View style={[styles.btnGradient, { backgroundColor: '#4F46E5' }]}>
                    <Text style={styles.btnText}>+ Add New Address</Text>
                </View>
            </TouchableOpacity>

            {/* Modal for Add / Edit Address */}
            <Modal
                visible={showModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowModal(false)}
            >
                <TouchableWithoutFeedback onPress={() => setShowModal(false)}>
                    <View style={styles.modalOverlay}>
                        <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
                            <View style={styles.modalContent}>
                                <View style={styles.modalHeader}>
                                    <Text style={styles.modalTitle}>{editingId ? 'Edit Address' : 'Add New Address'}</Text>
                                    <TouchableOpacity onPress={() => setShowModal(false)} style={styles.closeModalBtn}>
                                        <SvgXml xml={SVG_ICON.Cancel_Icon(COLORS.GRAY_500)} width={18} height={18} />
                                    </TouchableOpacity>
                                </View>

                                {/* Label Selector Pills */}
                                <Text style={styles.labelTitle}>Address Type</Text>
                                <View style={styles.pillContainer}>
                                    {['home', 'work', 'other'].map((type) => (
                                        <TouchableOpacity
                                            key={type}
                                            style={[styles.pill, label === type && styles.pillActive]}
                                            onPress={() => setLabel(type)}
                                        >
                                            <Text style={[styles.pillText, label === type && styles.pillTextActive]}>
                                                {type.toUpperCase()}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                                    <Text style={styles.labelTitle}>Full Address *</Text>
                                    <TouchableOpacity onPress={handleDetectLocationForAddress} disabled={isFetchingLocation}>
                                        <Text style={{ fontSize: 12, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_600 }}>
                                            {isFetchingLocation ? 'Detecting...' : 'Use Current GPS'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>

                                <InputField
                                    label=""
                                    placeholder="Street name, Building No, Area, City, Landmark..."
                                    value={fullAddress}
                                    onChangeText={(text) => setFullAddress(text.replace(/^\s+/, ''))}
                                    multiline
                                    numberOfLines={3}
                                    maxLength={150}
                                />

                                <InputField
                                    label="Contact Name"
                                    placeholder="e.g. Meera Patel"
                                    value={contactName}
                                    onChangeText={(text) => setContactName(text.replace(/^\s+/, ''))}
                                    maxLength={40}
                                />

                                <InputField
                                    label="Contact Mobile Number"
                                    placeholder="+919876543210"
                                    value={contactMobile}
                                    onChangeText={(text) => setContactMobile(text.replace(/[^0-9+]/g, ''))}
                                    keyboardType="phone-pad"
                                    maxLength={13}
                                />

                                <TouchableOpacity
                                    style={styles.checkboxRow}
                                    onPress={() => setIsDefault(!isDefault)}
                                    activeOpacity={0.8}
                                >
                                    <View style={[styles.checkbox, isDefault && styles.checkboxActive]}>
                                        {isDefault && <Text style={{ color: COLORS.WHITE, fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                    </View>
                                    <Text style={styles.checkboxLabel}>Set as Default Address</Text>
                                </TouchableOpacity>

                                <View style={styles.modalFooter}>
                                    <TouchableOpacity
                                        style={styles.saveBtn}
                                        onPress={handleSaveAddress}
                                        disabled={isSaving}
                                    >
                                        {isSaving ? (
                                            <ActivityIndicator color={COLORS.WHITE} />
                                        ) : (
                                            <Text style={styles.saveBtnText}>{editingId ? 'Update Address' : 'Save Address'}</Text>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    loaderContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    addressCard: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 20,
        padding: 18,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#F1F5F9',
        elevation: 3,
        shadowColor: '#4F46E5',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
    },
    addressCardDefault: {
        borderColor: '#C7D2FE',
        borderLeftWidth: 5,
        borderLeftColor: COLORS.PURPLE_600,
        backgroundColor: '#FFFFFF',
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flex: 1,
    },
    iconChip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#F3F4F6',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
        gap: 5,
    },
    actionIcons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    actionCircleBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#EEF2FF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    deleteCircleBtn: {
        backgroundColor: '#FEE2E2',
    },
    makeDefaultBtn: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
        backgroundColor: '#FAF5FF',
        borderWidth: 1,
        borderColor: COLORS.PURPLE_600,
    },
    makeDefaultText: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_700,
    },
    addressLabel: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        letterSpacing: 0.5,
    },
    defaultBadge: {
        backgroundColor: '#DCFCE7',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    defaultText: {
        fontSize: 10,
        color: '#15803D',
        fontFamily: FONT_FAMILY_EXTRABOLD,
        letterSpacing: 0.5,
    },
    addressFull: {
        fontSize: 14,
        color: '#334155',
        fontFamily: FONT_FAMILY_MEDIUM,
        lineHeight: 22,
    },
    contactChipRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 12,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: '#F1F5F9',
    },
    contactChip: {
        backgroundColor: '#F8FAFC',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    chipText: {
        fontSize: 12,
        color: '#475569',
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    floatingBtn: {
        position: 'absolute',
        left: 20,
        right: 20,
    },
    btnGradient: {
        paddingVertical: 16,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 8,
        shadowColor: COLORS.PURPLE_600,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
    },
    btnText: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        fontSize: 16,
    },
    emptyState: {
        marginTop: 100,
        alignItems: 'center',
        paddingHorizontal: 40,
    },
    emptyText: {
        fontSize: 18,
        color: COLORS.GRAY_600,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        marginTop: 20,
    },
    emptySubText: {
        fontSize: 14,
        color: COLORS.GRAY_400,
        fontFamily: FONT_FAMILY_MEDIUM,
        textAlign: 'center',
        marginTop: 8,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: COLORS.WHITE,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        padding: 22,
        paddingBottom: 35,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 20,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    closeModalBtn: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: '#F3F4F6',
        justifyContent: 'center',
        alignItems: 'center',
    },
    labelTitle: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.GRAY_500,
        marginBottom: 6,
    },
    pillContainer: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 12,
    },
    pill: {
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: 20,
        backgroundColor: '#F1F5F9',
        borderWidth: 1,
        borderColor: 'transparent',
    },
    pillActive: {
        backgroundColor: '#FAF5FF',
        borderColor: COLORS.PURPLE_600,
    },
    pillText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_600,
    },
    pillTextActive: {
        color: COLORS.PURPLE_700,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    checkboxRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 12,
    },
    checkbox: {
        width: 20,
        height: 20,
        borderRadius: 5,
        borderWidth: 2,
        borderColor: COLORS.GRAY_400,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    checkboxActive: {
        backgroundColor: COLORS.PURPLE_600,
        borderColor: COLORS.PURPLE_600,
    },
    checkboxLabel: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
    },
    modalFooter: {
        marginTop: 10,
    },
    saveBtn: {
        backgroundColor: COLORS.PURPLE_600,
        paddingVertical: 15,
        borderRadius: 16,
        alignItems: 'center',
    },
    saveBtnText: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        fontSize: 16,
    },
});

export default AddressListScreen;
