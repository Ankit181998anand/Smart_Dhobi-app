import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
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
import { RootStackParamList } from '../../../../navigations/types';
import COLORS, { FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import Header from '../../../../components/Header';
import InputField from '../../../../components/InputField';
import { showToastError, showToastSuccess, showValidationToast } from '../../../../utils/toast';
import { addressService } from '../../../../services/addressService';
import { SavedAddress } from '../../../../types';
import { requestAndFetchLocation, getDetailedAddressFromCoordinates } from '../../../../utils/locationHelper';
import { useSelector } from 'react-redux';
import { RootState } from '../../../../redux/store';

type AddressListRouteProp = RouteProp<RootStackParamList, 'AddressList'>;

const cleanAddressText = (rawStr: string): string => {
    if (!rawStr) return '';
    let cleaned = rawStr.trim();
    cleaned = cleaned.replace(/,\s*India\s+[A-Za-z\s]+$/i, ', India');
    cleaned = cleaned.replace(/India\s+[A-Za-z\s]+$/i, 'India');
    return cleaned;
};

import styles from './styles';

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
            showValidationToast("Required Field Missing", "Please enter full address");
            return;
        }

        if (cleanedAddress.length < 5) {
            showValidationToast("Invalid Address", "Address must be at least 5 characters long");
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
                showToastSuccess("Address Updated", "Address updated successfully");
            } else {
                await addressService.create(payload);
                showToastSuccess("Address Saved", "Address saved successfully");
            }

            setShowModal(false);
            resetForm();
            fetchAddresses();
        } catch (error: any) {
            console.error("Save address error:", error);
            showToastError("Save Failed", error?.response?.data?.message || "Failed to save address.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleSetDefault = async (id: string) => {
        try {
            await addressService.setDefault(id);
            showToastSuccess("Default Address", "Default address updated");
            fetchAddresses();
        } catch (error) {
            showToastError("Error", "Failed to update default address");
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
                        showToastSuccess("Deleted", "Address removed successfully");
                        fetchAddresses();
                    } catch (error) {
                        showToastError("Error", "Failed to delete address");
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
                <View style={[styles.btnGradient, { backgroundColor: COLORS.INDIGO_600 }]}>
                    <Text style={styles.btnText}>+ Add New Address</Text>
                </View>
            </TouchableOpacity>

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
                                        {isDefault && <SvgXml xml={SVG_ICON.Check_Mark(COLORS.WHITE)} width={12} height={12} />}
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
                                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                                <ActivityIndicator size="small" color={COLORS.WHITE} style={{ marginRight: 8 }} />
                                                <Text style={styles.saveBtnText}>{editingId ? 'Updating...' : 'Saving...'}</Text>
                                            </View>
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

export default AddressListScreen;
