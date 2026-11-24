import React, { useEffect, useState, useCallback } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    Alert,
    StatusBar,
    Platform,
} from 'react-native';
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native';
import { RootStackParamList } from '../../../../navigations/types';
import COLORS, { FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { providerService } from '../../../../services/providerService';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import Header from '../../../../components/Header';
import LinearGradient from 'react-native-linear-gradient';
import { Provider, Service, OrderItem } from '../../../../types';
import { calculatePriceWithCommission } from '../../../../utils/priceHelper';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import styles from './styles';

type ProviderDetailRouteProp = RouteProp<RootStackParamList, 'ProviderDetail'>;

const ProviderDetailScreen = () => {
    const route = useRoute<ProviderDetailRouteProp>();
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const { providerId } = route.params;
    const insets = useSafeAreaInsets();

    const [isLoading, setIsLoading] = useState(true);
    const [provider, setProvider] = useState<Provider | null>(null);
    const [cart, setCart] = useState<OrderItem[]>([]);
    const [selectedCategory, setSelectedCategory] = useState<string>('All');

    const availableCategories = React.useMemo(() => {
        if (!provider?.services) return ['All'];
        const cats = Array.from(new Set(provider.services.map((s: Service) => s.category || 'General')));
        return ['All', ...cats];
    }, [provider?.services]);

    const filteredServices = React.useMemo(() => {
        if (!provider?.services) return [];
        if (selectedCategory === 'All') return provider.services;
        return provider.services.filter((s: Service) => (s.category || 'General').toLowerCase() === selectedCategory.toLowerCase());
    }, [provider?.services, selectedCategory]);

    const fetchProviderDetails = useCallback(async () => {
        try {
            setIsLoading(true);
            const response = await providerService.getProfile(providerId);
            const providerData = (response.data || response.provider || response) as any;
            setProvider(providerData);
        } catch (error) {
            console.error("Fetch provider details error:", error);
            Alert.alert("Error", "Failed to load provider details");
        } finally {
            setIsLoading(false);
        }
    }, [providerId]);

    useEffect(() => {
        fetchProviderDetails();
    }, [fetchProviderDetails]);

    const updateCart = (service: Service, delta: number) => {
        const itemPrice = calculatePriceWithCommission(service.price, provider?.commissionRate || 0);

        setCart(prevCart => {
            const existingIndex = prevCart.findIndex(item => item.serviceId === service._id);
            if (existingIndex > -1) {
                const newCart = [...prevCart];
                const newQty = (newCart[existingIndex].quantity || 1) + delta;
                if (newQty <= 0) {
                    newCart.splice(existingIndex, 1);
                } else {
                    newCart[existingIndex] = { ...newCart[existingIndex], quantity: newQty };
                }
                return newCart;
            } else if (delta > 0) {
                return [...prevCart, {
                    serviceId: service._id,
                    name: service.name,
                    price: itemPrice,
                    quantity: 1
                }];
            }
            return prevCart;
        });
    };

    const getItemQty = (serviceId: string) => {
        const item = cart.find(i => i.serviceId === serviceId);
        return item ? item.quantity : 0;
    };

    const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
                <Text style={styles.loadingText}>Loading services...</Text>
            </View>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 50 : 20) }]}>
            <StatusBar barStyle="dark-content" />
            <Header
                title={provider?.name || 'Laundry Partner'}
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: Math.max(insets.bottom + 90, 100) }}>
                <View style={styles.providerInfoCard}>
                    <LinearGradient
                        colors={[COLORS.PURPLE_500, COLORS.PINK_500]}
                        style={styles.headerGradient}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    >
                        <View style={styles.headerTop}>
                            <View style={styles.avatar}>
                                <Text style={styles.avatarText}>{provider?.name?.charAt(0).toUpperCase()}</Text>
                            </View>
                            <View style={styles.headerTextWrapper}>
                                <Text style={styles.providerName}>{provider?.name}</Text>
                                <View style={styles.ratingRow}>
                                    <SvgXml xml={SVG_ICON.Star_Icon(COLORS.WHITE)} width={14} height={14} />
                                    <Text style={styles.ratingText}>{provider?.rating || '0'} ({provider?.totalReviews || '0'} reviews)</Text>
                                </View>
                            </View>
                        </View>
                    </LinearGradient>

                    <View style={styles.detailsSection}>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitleSmall}>Business Details</Text>
                            <View style={styles.verifiedBadge}>
                                <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)} width={10} height={10} />
                                <Text style={styles.verifiedText}>Verified</Text>
                            </View>
                        </View>

                        <View>
                            <View style={styles.compactInfoRow}>
                                <View style={styles.compactIconContainer}>
                                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_500)} width={16} height={16} />
                                </View>
                                <Text style={styles.infoValueCompact} numberOfLines={2}>{provider?.serviceAreas || provider?.address}</Text>
                            </View>

                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                                <View style={[styles.compactInfoRow, { flex: 1, marginRight: 10 }]}>
                                    <View style={styles.compactIconContainer}>
                                        <SvgXml xml={SVG_ICON.Experts(COLORS.PURPLE_500)} width={16} height={16} />
                                    </View>
                                    <Text style={styles.infoValueCompact} numberOfLines={1}>{provider?.owner || 'Partner'}</Text>
                                </View>
                                <View style={[styles.compactInfoRow, { flex: 1 }]}>
                                    <View style={styles.compactIconContainer}>
                                        <SvgXml xml={SVG_ICON.Call_Icon(COLORS.PURPLE_500)} width={16} height={16} />
                                    </View>
                                    <Text style={styles.infoValueCompact} numberOfLines={1}>{provider?.mobile}</Text>
                                </View>
                            </View>

                            {provider?.email && (
                                <View style={[styles.compactInfoRow, { marginTop: 10 }]}>
                                    <View style={styles.compactIconContainer}>
                                        <SvgXml xml={SVG_ICON.mail_Icon(COLORS.PURPLE_500)} width={16} height={16} />
                                    </View>
                                    <Text style={styles.infoValueCompact} numberOfLines={1}>{provider?.email}</Text>
                                </View>
                            )}
                        </View>
                    </View>
                </View>

                <View style={styles.serviceSection}>
                    <Text style={styles.sectionTitle}>Available Services</Text>

                    {availableCategories.length > 1 && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
                            {availableCategories.map((cat) => {
                                const isSelected = selectedCategory === cat;
                                return (
                                    <TouchableOpacity
                                        key={cat}
                                        style={[{
                                            paddingHorizontal: 14,
                                            paddingVertical: 7,
                                            borderRadius: 20,
                                            backgroundColor: isSelected ? COLORS.PURPLE_600 : COLORS.GRAY_100,
                                            marginRight: 8,
                                        }]}
                                        onPress={() => setSelectedCategory(cat)}
                                    >
                                        <Text style={{
                                            fontSize: 12,
                                            fontFamily: FONT_FAMILY_SEMIBOLD,
                                            color: isSelected ? COLORS.WHITE : COLORS.GRAY_700,
                                        }}>
                                            {cat}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    )}

                    {filteredServices.length > 0 ? (
                        filteredServices.map((service) => {
                            const itemPrice = calculatePriceWithCommission(service.price, provider?.commissionRate || 0);

                            return (
                                <View key={service._id} style={styles.serviceItem}>
                                    <View style={styles.serviceInfo}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                            <Text style={styles.serviceName}>{service.name}</Text>
                                            {service.category ? (
                                                <View style={{
                                                    backgroundColor: COLORS.PURPLE_100,
                                                    paddingHorizontal: 6,
                                                    paddingVertical: 2,
                                                    borderRadius: 8,
                                                    marginLeft: 6,
                                                }}>
                                                    <Text style={{ fontSize: 9, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_700 }}>
                                                        {service.category}
                                                    </Text>
                                                </View>
                                            ) : null}
                                        </View>
                                        <Text style={styles.servicePrice}>₹{itemPrice} / item</Text>
                                    </View>
                                    <View style={styles.qtyContainer}>
                                        {getItemQty(service._id) > 0 ? (
                                            <View style={styles.qtyRow}>
                                                <TouchableOpacity
                                                    style={styles.qtyBtn}
                                                    onPress={() => updateCart(service, -1)}
                                                >
                                                    <Text style={styles.qtyBtnText}>-</Text>
                                                </TouchableOpacity>
                                                <Text style={styles.qtyValue}>{getItemQty(service._id)}</Text>
                                                <TouchableOpacity
                                                    style={styles.qtyBtn}
                                                    onPress={() => updateCart(service, 1)}
                                                >
                                                    <Text style={styles.qtyBtnText}>+</Text>
                                                </TouchableOpacity>
                                            </View>
                                        ) : (
                                            <TouchableOpacity
                                                style={styles.addBtn}
                                                onPress={() => updateCart(service, 1)}
                                            >
                                                <Text style={styles.addBtnText}>ADD</Text>
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </View>
                            );
                        })
                    ) : (
                        <Text style={styles.emptyText}>No services listed under this category.</Text>
                    )}
                </View>
            </ScrollView>

            {cart.length > 0 && (
                <View style={[styles.bottomBar, { bottom: Math.max(insets.bottom + 12, Platform.OS === 'ios' ? 34 : 15) }]}>
                    <View style={styles.cartGradient}>
                        <View style={{ justifyContent: 'center' }}>
                            <Text style={styles.cartQty}>{cart.length} item(s) selected</Text>
                            <Text style={styles.cartTotal}>₹{totalAmount}</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.checkoutBtn}
                            onPress={() => navigation.navigate('Checkout', { providerId, items: cart })}
                            activeOpacity={0.8}
                        >
                            <Text style={styles.checkoutBtnText}>Checkout</Text>
                            <SvgXml xml={SVG_ICON.arrow_Right(COLORS.WHITE)} width={16} height={16} />
                        </TouchableOpacity>
                    </View>
                </View>
            )}
        </SafeAreaView>
    );
};

export default ProviderDetailScreen;
