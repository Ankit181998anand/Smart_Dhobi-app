import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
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
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { providerService } from '../../../services/providerService';
import { categoryService, Category, Subcategory } from '../../../services/categoryService';
import { useSelector } from 'react-redux';
import { RootState } from '../../../redux/store';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import Header from '../../../components/Header';

const ManageServicesScreen = () => {
    const navigation = useNavigation();
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);

    const [isLoading, setIsLoading] = useState(true);
    const [services, setServices] = useState<any[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [editingService, setEditingService] = useState<any>(null);

    // Category & Subcategory states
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
        Alert.alert(
            "Delete Service",
            "Are you sure you want to remove this service?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const providerId = user?.mainUserId || user?._id || '';
                            await providerService.deleteService(providerId, serviceId);
                            fetchServices();
                        } catch (error) {
                            Alert.alert("Error", "Failed to delete service");
                        }
                    }
                }
            ]
        );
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
                <View style={[styles.fabGradient, { backgroundColor: '#4F46E5' }]}>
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

                                {/* 1. Category Dropdown */}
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

                                {/* Custom Category Text Field */}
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

                                {/* Category Options Menu */}
                                {showCatDropdown && (
                                    <View style={styles.dropdownMenu}>
                                        <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                                            {categories.map((cat) => (
                                                <TouchableOpacity
                                                    key={cat._id}
                                                    style={[styles.dropdownItem, !isCustomCat && selectedCatObj?._id === cat._id && { backgroundColor: '#F3E8FF' }]}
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
                                                style={[styles.dropdownItem, { backgroundColor: isCustomCat ? '#F3E8FF' : '#FAF5FF' }]}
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

                                {/* 2. Subcategory Dropdown */}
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

                                {/* Custom Subcategory Text Field */}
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

                                {/* Subcategory Options Menu */}
                                {showSubcatDropdown && (selectedCatObj || isCustomCat) && (
                                    <View style={styles.dropdownMenu}>
                                        <ScrollView nestedScrollEnabled style={{ maxHeight: 180 }}>
                                            {selectedCatObj && !isCustomCat && subcategories.map((subcat) => (
                                                <TouchableOpacity
                                                    key={subcat._id}
                                                    style={[styles.dropdownItem, !isCustomSubcat && selectedSubcatObj?._id === subcat._id && { backgroundColor: '#EFF6FF' }]}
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
                                                        color: !isCustomSubcat && selectedSubcatObj?._id === subcat._id ? '#1D4ED8' : COLORS.BLACK,
                                                    }}>
                                                        {subcat.name}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}

                                            <TouchableOpacity
                                                style={[styles.dropdownItem, { backgroundColor: isCustomSubcat ? '#EFF6FF' : '#F8FAFC' }]}
                                                onPress={() => {
                                                    setIsCustomSubcat(true);
                                                    setSelectedSubcatObj({ _id: 'custom', name: '+ Add new subcategory', category: '' });
                                                    setShowSubcatDropdown(false);
                                                }}
                                            >
                                                <Text style={{
                                                    fontSize: 14,
                                                    fontFamily: FONT_FAMILY_SEMIBOLD,
                                                    color: '#1D4ED8',
                                                }}>
                                                    + Add new subcategory
                                                </Text>
                                            </TouchableOpacity>
                                        </ScrollView>
                                    </View>
                                )}

                                {/* 3. Price Input */}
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
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.GRAY_50,
    },
    subtitle: {
        fontSize: 13,
        color: COLORS.GRAY_500,
        fontFamily: FONT_FAMILY_MEDIUM,
        marginBottom: 16,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    serviceCard: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 15,
        padding: 16,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
        elevation: 2,
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
    },
    serviceInfo: {
        flex: 1,
    },
    serviceName: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
        marginRight: 8,
    },
    categoryBadge: {
        backgroundColor: '#F3E8FF',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#E9D5FF',
    },
    categoryBadgeText: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#7E22CE',
    },
    servicePrice: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
        marginTop: 2,
    },
    actions: {
        flexDirection: 'row',
    },
    actionBtn: {
        padding: 8,
        marginLeft: 10,
    },
    fab: {
        position: 'absolute',
        right: 16,
        left: 16,
    },
    fabGradient: {
        paddingVertical: 15,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 10,
    },
    fabText: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        fontSize: 16,
    },
    emptyContainer: {
        marginTop: 100,
        alignItems: 'center',
    },
    emptyText: {
        color: COLORS.GRAY_400,
        fontFamily: FONT_FAMILY_MEDIUM,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: COLORS.WHITE,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        padding: 24,
        paddingBottom: 40,
        maxHeight: '85%',
    },
    modalTitle: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        marginBottom: 16,
    },
    label: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_700,
        marginBottom: 6,
    },
    dropdownBox: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderWidth: 1,
        borderColor: COLORS.GRAY_200,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    dropdownMenu: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: COLORS.GRAY_200,
        marginTop: -8,
        marginBottom: 14,
        elevation: 3,
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        overflow: 'hidden',
    },
    dropdownItem: {
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.GRAY_100,
    },
    input: {
        backgroundColor: COLORS.GRAY_50,
        borderRadius: 10,
        padding: 12,
        marginBottom: 14,
        fontFamily: FONT_FAMILY_MEDIUM,
        fontSize: 14,
        borderWidth: 1,
        borderColor: COLORS.GRAY_200,
    },
    modalFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 12,
    },
    cancelBtn: {
        flex: 1,
        paddingVertical: 14,
        alignItems: 'center',
        marginRight: 10,
    },
    cancelBtnText: {
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_500,
    },
    saveBtn: {
        flex: 2,
        backgroundColor: COLORS.PURPLE_600,
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
    },
    saveBtnText: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        fontSize: 15,
    },
});

export default ManageServicesScreen;
