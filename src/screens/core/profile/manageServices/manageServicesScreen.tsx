import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    Alert,
    Modal,
    TextInput,
    StatusBar,
    TouchableWithoutFeedback,
    Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import COLORS, { FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { providerService } from '../../../../services/providerService';
import { categoryService, Category, Subcategory } from '../../../../services/categoryService';
import { useSelector } from 'react-redux';
import { RootState } from '../../../../redux/store';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import Header from '../../../../components/Header';
import ConfirmationModal from '../../../../components/ConfirmationModal';

import styles from './styles';

const ManageServicesScreen = () => {
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);

    const [isLoading, setIsLoading] = useState(true);
    const [services, setServices] = useState<any[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [editingService, setEditingService] = useState<any>(null);

    const [categories, setCategories] = useState<Category[]>([]);
    const [subcategories, setSubcategories] = useState<Subcategory[]>([]);

    const [selectedCatObj, setSelectedCatObj] = useState<Category | null>(null);
    const [isCustomCat, setIsCustomCat] = useState<boolean>(false);
    const [customCatName, setCustomCatName] = useState<string>('');

    const [selectedSubcatObj, setSelectedSubcatObj] = useState<Subcategory | null>(null);
    const [isCustomSubcat, setIsCustomSubcat] = useState<boolean>(false);
    const [customSubcatName, setCustomSubcatName] = useState<string>('');

    const [price, setPrice] = useState('');
    const [showCatDropdown, setShowCatDropdown] = useState<boolean>(false);
    const [showSubcatDropdown, setShowSubcatDropdown] = useState<boolean>(false);
    const [deleteServiceId, setDeleteServiceId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const fetchServices = useCallback(async () => {
        try {
            setIsLoading(true);
            const providerId = user?.mainUserId || user?._id || '';
            const response = await providerService.getProfile(providerId);
            console.log("ManageServices - Provider Data:", response.data || response);
            const providerData = response.data || response.provider || response;
            setServices(providerData.services || []);
        } catch (error) {
            console.error("Fetch services error:", error);
        } finally {
            setIsLoading(false);
        }
    }, [user?._id, user?.mainUserId]);

    const fetchCategories = useCallback(async () => {
        try {
            const res = await categoryService.getCategories();
            if (res?.data && Array.isArray(res.data)) {
                setCategories(res.data);
            }
        } catch (err) {
            console.error("Fetch categories error:", err);
        }
    }, []);

    const fetchSubcategories = async (categoryId?: string) => {
        try {
            const res = await categoryService.getSubcategories(categoryId);
            if (res?.data && Array.isArray(res.data)) {
                setSubcategories(res.data);
            }
        } catch (err) {
            console.error("Fetch subcategories error:", err);
        }
    };

    useEffect(() => {
        fetchServices();
        fetchCategories();
    }, [fetchServices, fetchCategories]);

    const handleSave = async () => {
        const finalCategory = isCustomCat ? customCatName.trim() : (selectedCatObj ? selectedCatObj.name.trim() : '');
        const finalName = isCustomSubcat ? customSubcatName.trim() : (selectedSubcatObj ? selectedSubcatObj.name.trim() : '');

        if (!finalCategory) {
            Alert.alert("Required", "Please select or enter a category name.");
            return;
        }

        if (!finalName) {
            Alert.alert("Required", "Please select or enter a subcategory name.");
            return;
        }

        const parsedPrice = Number(price);
        if (!price || isNaN(parsedPrice) || parsedPrice <= 0) {
            Alert.alert("Error", "Please enter a valid price greater than ₹0.");
            return;
        }

        try {
            setIsLoading(true);
            const providerId = user?.mainUserId || user?._id || '';
            const payload = {
                category: finalCategory,
                name: finalName,
                price: parsedPrice,
            };

            if (editingService) {
                await providerService.updateService(providerId, editingService._id, payload);
            } else {
                await providerService.addService(providerId, payload);
            }

            setShowModal(false);
            resetForm();
            fetchServices();
        } catch (error) {
            console.error("Save service error:", error);
            Alert.alert("Error", "Failed to save service");
        } finally {
            setIsLoading(false);
        }
    };

    const resetForm = () => {
        setEditingService(null);
        setSelectedCatObj(null);
        setIsCustomCat(false);
        setCustomCatName('');
        setSelectedSubcatObj(null);
        setIsCustomSubcat(false);
        setCustomSubcatName('');
        setPrice('');
        setShowCatDropdown(false);
        setShowSubcatDropdown(false);
    };

    const handleDelete = (serviceId: string) => {
        setDeleteServiceId(serviceId);
    };

    const executeDeleteService = async () => {
        if (!deleteServiceId) return;
        try {
            setIsDeleting(true);
            const providerId = user?.mainUserId || user?._id || '';
            await providerService.deleteService(providerId, deleteServiceId);
            setDeleteServiceId(null);
            fetchServices();
        } catch (error) {
            Alert.alert("Error", "Failed to delete service");
        } finally {
            setIsDeleting(false);
        }
    };

    const openEdit = (service: any) => {
        setEditingService(service);

        const matchingCat = categories.find(c => c.name.toLowerCase() === (service.category || '').toLowerCase());
        if (matchingCat) {
            setSelectedCatObj(matchingCat);
            setIsCustomCat(false);
            setCustomCatName('');
            fetchSubcategories(matchingCat._id);
        } else {
            setSelectedCatObj({ _id: 'custom', name: service.category || 'Custom' });
            setIsCustomCat(true);
            setCustomCatName(service.category || '');
        }

        setSelectedSubcatObj({ _id: 'item', name: service.name, category: '' });
        setIsCustomSubcat(false);
        setCustomSubcatName(service.name);
        setPrice(service.price.toString());
        setShowModal(true);
    };

    const openAdd = () => {
        resetForm();
        setShowModal(true);
    };

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Platform.OS === 'android' ? insets.top : 0 }]}>
            <StatusBar barStyle="dark-content" />
            <Header
                title="Manage Services"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            {isLoading && !showModal ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
                </View>
            ) : (
                <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }}>
                    <Text style={styles.subtitle}>Define the categories, items, and pricing you offer to customers.</Text>

                    {services.map((service) => (
                        <View key={service._id} style={styles.serviceCard}>
                            <View style={styles.serviceInfo}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                    <Text style={styles.serviceName}>{service.name}</Text>
                                    <View style={styles.categoryBadge}>
                                        <Text style={styles.categoryBadgeText}>{service.category || 'General'}</Text>
                                    </View>
                                </View>
                                <Text style={styles.servicePrice}>₹{service.price}</Text>
                            </View>
                            <View style={styles.actions}>
                                <TouchableOpacity onPress={() => openEdit(service)} style={styles.actionBtn}>
                                    <SvgXml xml={SVG_ICON.Edit_Icon(COLORS.BLUE_600)} width={20} height={20} />
                                </TouchableOpacity>
                                <TouchableOpacity onPress={() => handleDelete(service._id)} style={styles.actionBtn}>
                                    <SvgXml xml={SVG_ICON.Check_Circle(COLORS.RED)} width={20} height={20} />
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))}

                    {services.length === 0 && (
                        <View style={styles.emptyContainer}>
                            <Text style={styles.emptyText}>You haven't added any services yet.</Text>
                        </View>
                    )}
                </ScrollView>
            )}

            <TouchableOpacity
                style={[styles.fab, { bottom: insets.bottom + 20 }]}
                onPress={openAdd}
            >
                <View style={[styles.fabGradient, { backgroundColor: COLORS.INDIGO_600 }]}>
                    <Text style={styles.fabText}>+ Add Service</Text>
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
                                <Text style={styles.modalTitle}>{editingService ? 'Edit Service' : 'Add New Service'}</Text>

                                <Text style={styles.label}>Category *</Text>
                                <TouchableOpacity
                                    style={styles.dropdownBox}
                                    onPress={() => {
                                        setShowCatDropdown(!showCatDropdown);
                                        setShowSubcatDropdown(false);
                                    }}
                                >
                                    <Text style={{
                                        fontSize: 14,
                                        fontFamily: FONT_FAMILY_MEDIUM,
                                        color: isCustomCat ? COLORS.PURPLE_600 : (selectedCatObj ? COLORS.BLACK : COLORS.GRAY_400),
                                    }}>
                                        {isCustomCat ? '+ Add new category' : (selectedCatObj ? selectedCatObj.name : 'Select a category')}
                                    </Text>
                                    <SvgXml
                                        xml={SVG_ICON.arrow_Right(COLORS.GRAY_500)}
                                        width={14}
                                        height={14}
                                        style={{ transform: [{ rotate: showCatDropdown ? '270deg' : '90deg' }] }}
                                    />
                                </TouchableOpacity>

                                {isCustomCat && (
                                    <View style={{ marginBottom: 14 }}>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="e.g. Ironing, Dry Cleaning"
                                            value={customCatName}
                                            onChangeText={(text) => setCustomCatName(text.replace(/^\s+/, ''))}
                                            maxLength={40}
                                        />
                                    </View>
                                )}

                                {showCatDropdown && (
                                    <View style={styles.dropdownMenu}>
                                        <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                                            {categories.map((cat) => (
                                                <TouchableOpacity
                                                    key={cat._id}
                                                    style={[styles.dropdownItem, !isCustomCat && selectedCatObj?._id === cat._id && { backgroundColor: COLORS.PURPLE_100 }]}
                                                    onPress={() => {
                                                        setSelectedCatObj(cat);
                                                        setIsCustomCat(false);
                                                        setCustomCatName('');
                                                        setSelectedSubcatObj(null);
                                                        setIsCustomSubcat(false);
                                                        setCustomSubcatName('');
                                                        setShowCatDropdown(false);
                                                        fetchSubcategories(cat._id);
                                                    }}
                                                >
                                                    <Text style={{
                                                        fontSize: 14,
                                                        fontFamily: !isCustomCat && selectedCatObj?._id === cat._id ? FONT_FAMILY_SEMIBOLD : FONT_FAMILY_MEDIUM,
                                                        color: !isCustomCat && selectedCatObj?._id === cat._id ? COLORS.PURPLE_600 : COLORS.BLACK,
                                                    }}>
                                                        {cat.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}

                                            <TouchableOpacity
                                                style={[styles.dropdownItem, { backgroundColor: isCustomCat ? COLORS.PURPLE_100 : COLORS.PURPLE_50 }]}
                                                onPress={() => {
                                                    setIsCustomCat(true);
                                                    setSelectedCatObj({ _id: 'custom', name: '+ Add new category' });
                                                    setSelectedSubcatObj(null);
                                                    setIsCustomSubcat(false);
                                                    setCustomSubcatName('');
                                                    setShowCatDropdown(false);
                                                }}
                                            >
                                                <Text style={{
                                                    fontSize: 14,
                                                    fontFamily: FONT_FAMILY_SEMIBOLD,
                                                    color: COLORS.PURPLE_600,
                                                }}>
                                                    + Add new category
                                                </Text>
                                            </TouchableOpacity>
                                        </ScrollView>
                                    </View>
                                )}

                                <Text style={styles.label}>Subcategory *</Text>
                                <TouchableOpacity
                                    style={styles.dropdownBox}
                                    onPress={() => {
                                        if (!selectedCatObj && !isCustomCat) {
                                            Alert.alert("Select Category First", "Please select or add a category above first.");
                                            return;
                                        }
                                        setShowSubcatDropdown(!showSubcatDropdown);
                                        setShowCatDropdown(false);
                                    }}
                                >
                                    <Text style={{
                                        fontSize: 14,
                                        fontFamily: FONT_FAMILY_MEDIUM,
                                        color: isCustomSubcat ? COLORS.PURPLE_600 : (selectedSubcatObj ? COLORS.BLACK : COLORS.GRAY_400),
                                    }}>
                                        {!selectedCatObj && !isCustomCat
                                            ? 'Choose a category first'
                                            : isCustomSubcat
                                                ? '+ Add new subcategory'
                                                : selectedSubcatObj
                                                    ? selectedSubcatObj.name
                                                    : 'Select a subcategory'}
                                    </Text>
                                    <SvgXml
                                        xml={SVG_ICON.arrow_Right(COLORS.GRAY_500)}
                                        width={14}
                                        height={14}
                                        style={{ transform: [{ rotate: showSubcatDropdown ? '270deg' : '90deg' }] }}
                                    />
                                </TouchableOpacity>

                                {isCustomSubcat && (
                                    <View style={{ marginBottom: 14 }}>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="e.g. Shirt, Pant, Saree"
                                            value={customSubcatName}
                                            onChangeText={(text) => setCustomSubcatName(text.replace(/^\s+/, ''))}
                                            maxLength={40}
                                        />
                                    </View>
                                )}

                                {showSubcatDropdown && (selectedCatObj || isCustomCat) && (
                                    <View style={styles.dropdownMenu}>
                                        <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                                            {selectedCatObj && !isCustomCat && subcategories.map((subcat) => (
                                                <TouchableOpacity
                                                    key={subcat._id}
                                                    style={[styles.dropdownItem, !isCustomSubcat && selectedSubcatObj?._id === subcat._id && { backgroundColor: COLORS.BLUE_50 }]}
                                                    onPress={() => {
                                                        setSelectedSubcatObj(subcat);
                                                        setIsCustomSubcat(false);
                                                        setCustomSubcatName('');
                                                        setShowSubcatDropdown(false);
                                                    }}
                                                >
                                                    <Text style={{
                                                        fontSize: 14,
                                                        fontFamily: !isCustomSubcat && selectedSubcatObj?._id === subcat._id ? FONT_FAMILY_SEMIBOLD : FONT_FAMILY_MEDIUM,
                                                        color: !isCustomSubcat && selectedSubcatObj?._id === subcat._id ? COLORS.BLUE_700 : COLORS.BLACK,
                                                    }}>
                                                        {subcat.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}

                                            <TouchableOpacity
                                                style={[styles.dropdownItem, { backgroundColor: isCustomSubcat ? COLORS.BLUE_50 : COLORS.SCREEN_BG }]}
                                                onPress={() => {
                                                    setIsCustomSubcat(true);
                                                    setSelectedSubcatObj({ _id: 'custom', name: '+ Add new subcategory', category: '' });
                                                    setShowSubcatDropdown(false);
                                                }}
                                            >
                                                <Text style={{
                                                    fontSize: 14,
                                                    fontFamily: FONT_FAMILY_SEMIBOLD,
                                                    color: COLORS.BLUE_700,
                                                }}>
                                                    + Add new subcategory
                                                </Text>
                                            </TouchableOpacity>
                                        </ScrollView>
                                    </View>
                                )}

                                <Text style={styles.label}>Price (₹) *</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="e.g. 80"
                                    keyboardType="numeric"
                                    value={price}
                                    onChangeText={(text) => setPrice(text.replace(/[^0-9.]/g, ''))}
                                    maxLength={6}
                                />

                                <View style={styles.modalFooter}>
                                    <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowModal(false)}>
                                        <Text style={styles.cancelBtnText}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                                        <Text style={styles.saveBtnText}>Save Service</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

            <ConfirmationModal
                visible={!!deleteServiceId}
                title="Delete Service"
                message="Are you sure you want to remove this service from your catalog?"
                confirmText="Delete"
                cancelText="Cancel"
                variant="danger"
                loading={isDeleting}
                onConfirm={executeDeleteService}
                onCancel={() => {
                    if (!isDeleting) setDeleteServiceId(null);
                }}
            />
        </SafeAreaView>
    );
};

export default ManageServicesScreen;
