import React, { useState, useEffect, useCallback } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../../redux/store';
import { logout, updateUser } from '../../../redux/slices/authSlice';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import LinearGradient from 'react-native-linear-gradient';

import { CommonActions, useIsFocused } from '@react-navigation/native';
import { ProfileScreenProps } from '../../../navigations/types';
import { userService } from '../../../services/userService';
import { providerService } from '../../../services/providerService';
import { riderService } from '../../../services/riderService';
import NoConnectionView from '../../../components/NoConnectionView';
import useNetworkStatus from '../../../hooks/useNetworkStatus';

const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation, route }) => {
    const { type } = route.params;
    const insets = useSafeAreaInsets();
    const { user } = useSelector((state: RootState) => state.auth);
    const dispatch = useDispatch();
    const isFocused = useIsFocused();

    const [profileData, setProfileData] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [hasError, setHasError] = useState(false);

    const fetchProfile = useCallback(async () => {
        try {
            setIsLoading(true);
            setHasError(false);
            if (type === 'rider') {
                const riderId = user?.mainUserId || user?._id || '';
                const response = await riderService.getProfile(riderId);
                setProfileData(response.data);
            } else if (type === 'dhobi') {
                const providerId = user?.mainUserId || user?._id || '';
                const response = await providerService.getProfile(providerId);
                const providerData = (response.data || response.provider || response) as any;
                setProfileData(providerData);
            } else {
                const response = await userService.getProfile();
                setProfileData(response.user);
                // Sync Redux
                if (response.user) {
                    dispatch(updateUser(response.user));
                }
            }
        } catch (error) {
            console.error("Profile fetch error:", error);
            setHasError(true);
        } finally {
            setIsLoading(false);
        }
    }, [type, user?._id, user?.mainUserId, dispatch]);

    const { isOffline } = useNetworkStatus(fetchProfile);

    useEffect(() => {
        if (isFocused) {
            fetchProfile();
        }
    }, [isFocused, fetchProfile]);

    const handleLogout = () => {
        Alert.alert(
            "Logout",
            "Are you sure you want to logout?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Logout",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const { clearFCMToken } = require('../../../services/fcmService');
                            await clearFCMToken();
                        } catch (fcmErr) {
                            console.error("Error clearing FCM token on logout:", fcmErr);
                        }

                        dispatch(logout());
                        try {
                            const { showMessage } = require('react-native-flash-message');
                            showMessage({
                                message: "Logged Out",
                                description: "You have been logged out successfully.",
                                type: "success",
                                duration: 3000,
                            });
                        } catch (msgErr) {
                            console.error("Flash message error:", msgErr);
                        }
                        navigation.dispatch(
                            CommonActions.reset({
                                index: 0,
                                routes: [{ name: 'ChooseRole' }],
                            })
                        );
                    }
                }
            ]
        );
    };

    interface ProfileItemProps {
        icon: string;
        title: string;
        onPress: () => void;
        color?: string;
    }

    const ProfileItem = ({ icon, title, onPress, color = COLORS.BLACK }: ProfileItemProps) => (
        <TouchableOpacity style={styles.profileItem} onPress={onPress}>
            <View style={styles.itemLeft}>
                <View style={[styles.iconBox, { backgroundColor: COLORS.GRAY_50 }]}>
                    <SvgXml xml={icon} width={20} height={20} />
                </View>
                <Text style={[styles.itemTitle, { color }]}>{title}</Text>
            </View>
            <SvgXml xml={SVG_ICON.arrow_Right(COLORS.GRAY_400)} width={16} height={16} />
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

            <ScrollView
                style={styles.scrollView}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 40 }}
            >
                {/* Modern Fluid Header */}
                <View style={styles.headerWrapper}>
                    <LinearGradient
                        colors={['#4F46E5', '#4338CA']}
                        style={[styles.headerBackground, { paddingTop: Platform.OS === 'android' ? insets.top + 10 : 10 }]}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    >
                        <Text style={styles.headerTitle}>My Profile</Text>
                    </LinearGradient>

                    <View style={styles.avatarContainer}>
                        <View style={styles.avatarLarge}>
                            <Text style={styles.avatarTextLarge}>{(user?.name || profileData?.name)?.charAt(0).toUpperCase()}</Text>
                        </View>
                    </View>
                </View>

                {/* User Info Section */}
                {isOffline ? (
                    <NoConnectionView onRetry={fetchProfile} style={{ paddingVertical: 40 }} />
                ) : hasError && !profileData ? (
                    <NoConnectionView
                        title="Failed to load profile"
                        subtitle="Something went wrong while fetching your profile. Please try again."
                        onRetry={fetchProfile}
                        style={{ paddingVertical: 40 }}
                    />
                ) : (
                    <>
                        <View style={styles.userInfoSection}>
                    {isLoading && !profileData && !user ? (
                        <ActivityIndicator size="small" color={COLORS.PURPLE_600} style={{ marginBottom: 10 }} />
                    ) : (
                        <>
                            <Text style={styles.userName}>{user?.name || profileData?.name}</Text>
                            <Text style={styles.userEmail}>{user?.email || profileData?.email}</Text>
                        </>
                    )}
                    <View style={styles.roleBadge}>
                        <View style={styles.roleBadgeGradient}>
                            <Text style={styles.roleText}>{(user?.role || profileData?.role || 'user').toUpperCase()}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.menuSection}>
                    <Text style={styles.sectionTitle}>Account Settings</Text>
                    <ProfileItem
                        icon={SVG_ICON.PerSon_Add(COLORS.PURPLE_600)}
                        title="Edit Profile"
                        onPress={() => (navigation as any).navigate('EditProfile')}
                    />
                    {type !== 'dhobi' && type !== 'rider' && (
                        <ProfileItem
                            icon={SVG_ICON.Location_Icon(COLORS.PURPLE_600)}
                            title="My Addresses"
                            onPress={() => (navigation as any).navigate('AddressList', { fromCheckout: false })}
                        />
                    )}

                </View>

                {type === 'rider' && (
                    <View style={styles.menuSection}>
                        <Text style={styles.sectionTitle}>Rider Management</Text>
                        <ProfileItem
                            icon={SVG_ICON.Calendar_Icon(COLORS.PURPLE_600)}
                            title="Working Schedule"
                            onPress={() => (navigation as any).navigate('RiderSchedule')}
                        />
                        <ProfileItem
                            icon={SVG_ICON.Document_Icon(COLORS.BLUE_600)}
                            title="KYC & Vehicle Documents"
                            onPress={() => (navigation as any).navigate('RiderDocuments')}
                        />
                        <ProfileItem
                            icon={SVG_ICON.Orders_Icon(COLORS.AMBER_600)}
                            title="Order & Trip History"
                            onPress={() => (navigation as any).navigate('RiderOrderHistory')}
                        />
                    </View>
                )}

                {type === 'dhobi' && (
                    <View style={styles.menuSection}>
                        <Text style={styles.sectionTitle}>Business Info</Text>
                        <ProfileItem
                            icon={SVG_ICON.Setting_Icon(COLORS.BLUE_600)}
                            title="Service Management"
                            onPress={() => (navigation as any).navigate('ManageServices')}
                        />
                    </View>
                )}

                <View style={styles.menuSection}>
                    <Text style={styles.sectionTitle}>Support</Text>
                    <ProfileItem
                        icon={SVG_ICON.mail_Icon(COLORS.GREEN_600)}
                        title="Contact Us"
                        onPress={() => (navigation as any).navigate('ContactUs')}
                    />
                    <ProfileItem
                        icon={SVG_ICON.Check_Circle(COLORS.GREEN_600)}
                        title="Terms & Conditions"
                        onPress={() => (navigation as any).navigate('TermsOfService')}
                    />
                    <ProfileItem
                        icon={SVG_ICON.secure_Icon(COLORS.GREEN_600)}
                        title="Privacy Policy"
                        onPress={() => (navigation as any).navigate('PrivacyPolicy')}
                    />
                </View>
                </>
                )}

            </ScrollView>

            <View style={[styles.logoutContainer, { paddingBottom: 10 }]}>
                <TouchableOpacity
                    style={styles.logoutBtn}
                    onPress={handleLogout}
                    activeOpacity={0.7}
                >
                    <View style={styles.logoutGradient}>
                        <SvgXml xml={SVG_ICON.Logout_Icon('#DC2626')} width={18} height={18} />
                        <Text style={styles.logoutBtnText}>Logout</Text>
                    </View>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.WHITE,
    },
    scrollView: {
        flex: 1,
    },
    headerWrapper: {
        width: '100%',
        alignItems: 'center',
    },
    headerBackground: {
        width: '100%',
        height: 150,
        alignItems: 'center',
        borderBottomLeftRadius: 450,
        borderBottomRightRadius: 10,
    },
    headerTitle: {
        fontSize: 22,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
    },
    avatarContainer: {
        marginTop: -45,
        padding: 5,
        backgroundColor: COLORS.WHITE,
        borderRadius: 55,
        elevation: 10,
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
    },
    avatarLarge: {
        width: 50,
        height: 50,
        borderRadius: 50,
        backgroundColor: COLORS.PURPLE_50,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarTextLarge: {
        fontSize: 40,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
    },
    userInfoSection: {
        alignItems: 'center',
        marginTop: 15,
        marginBottom: 20,
    },
    userName: {
        fontSize: 24,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    userEmail: {
        fontSize: 16,
        color: COLORS.GRAY_500,
        marginTop: 4,
    },
    roleBadge: {
        marginTop: 12,
    },
    roleBadgeGradient: {
        paddingHorizontal: 14,
        paddingVertical: 5,
        borderRadius: 20,
        backgroundColor: '#EEF2FF',
        borderWidth: 1,
        borderColor: '#C7D2FE',
    },
    roleText: {
        color: '#4F46E5',
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        letterSpacing: 0.5,
    },
    menuSection: {
        paddingHorizontal: 16,
    },
    sectionTitle: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.GRAY_400,
        marginBottom: 10,
        marginLeft: 4,
    },
    profileItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 5,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.GRAY_50,
    },
    itemLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    itemTitle: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    logoutContainer: {
        paddingHorizontal: 20,
        backgroundColor: COLORS.WHITE,
        borderTopWidth: 1,
        borderTopColor: COLORS.GRAY_100,
        paddingTop: 14,
    },
    logoutBtn: {
        borderRadius: 14,
        overflow: 'hidden',
    },
    logoutGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 13,
        borderRadius: 14,
        backgroundColor: '#FEF2F2',
        borderWidth: 1.5,
        borderColor: '#FCA5A5',
    },
    logoutBtnText: {
        color: '#DC2626',
        fontSize: 15,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        marginLeft: 8,
    },
});

export default ProfileScreen;
