import React, { useState, useEffect, useCallback } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    StatusBar,
    ActivityIndicator,
    Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../../../redux/store';
import { logout, updateUser } from '../../../../redux/slices/authSlice';
import COLORS from '../../../../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import LinearGradient from 'react-native-linear-gradient';
import { getApprovalStatusColor } from '../../../../utils/statusColors';

import { CommonActions, useIsFocused } from '@react-navigation/native';
import { ProfileScreenProps } from '../../../../navigations/types';
import { userService } from '../../../../services/userService';
import { providerService } from '../../../../services/providerService';
import { riderService } from '../../../../services/riderService';
import NoConnectionView from '../../../../components/NoConnectionView';
import useNetworkStatus from '../../../../hooks/useNetworkStatus';
import { clearFCMToken } from '../../../../services/fcmService';
import { socketService } from '../../../../services/socketService';
import { riderTrackingService } from '../../../../services/riderTrackingService';
import apiClient from '../../../../services/apiClient';
import { showToastSuccess } from '../../../../utils/toast';
import ConfirmationModal from '../../../../components/ConfirmationModal';
import styles from './styles';

const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation, route }) => {
    const { type } = route.params;
    const insets = useSafeAreaInsets();
    const { token, user } = useSelector((state: RootState) => state.auth);
    const dispatch = useDispatch();
    const isFocused = useIsFocused();

    const [profileData, setProfileData] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [hasError, setHasError] = useState(false);
    const [logoutModalVisible, setLogoutModalVisible] = useState(false);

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
                const resolvedUser = response.data || response.user;
                setProfileData(resolvedUser);
                if (resolvedUser) {
                    dispatch(updateUser(resolvedUser));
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

    const executeLogout = () => {
        setLogoutModalVisible(false);
        const currentAuthToken = token;
        // Stop active GPS session, socket, and clear FCM token best effort (Guide Section 4.1)
        riderTrackingService.stopTracking().catch(() => {});
        socketService.disconnect();
        if (currentAuthToken) {
            apiClient.post('/auth/logout', {}, {
                headers: { Authorization: `Bearer ${currentAuthToken}` },
            }).catch(() => {});
        }
        clearFCMToken(currentAuthToken || undefined).catch((fcmErr) => {
            console.error("Error clearing FCM token on logout:", fcmErr);
        });

        dispatch(logout());
        showToastSuccess(
            "Logged Out",
            "You have been logged out successfully."
        );
        navigation.dispatch(
            CommonActions.reset({
                index: 0,
                routes: [{ name: 'ChooseRole' }],
            })
        );
    };

    const handleLogout = () => {
        setLogoutModalVisible(true);
    };

    interface ProfileItemProps {
        icon: string;
        title: string;
        onPress: () => void;
        color?: string;
        iconBg?: string;
    }

    const ProfileItem = ({ icon, title, onPress, color = COLORS.BLACK, iconBg = COLORS.PURPLE_50 }: ProfileItemProps) => (
        <TouchableOpacity style={styles.profileItem} onPress={onPress}>
            <View style={styles.itemLeft}>
                <View style={[styles.iconBox, { backgroundColor: iconBg }]}>
                    <SvgXml xml={icon} width={13} height={13} />
                </View>
                <Text style={[styles.itemTitle, { color }]}>{title}</Text>
            </View>
            <SvgXml xml={SVG_ICON.arrow_Right(COLORS.GRAY_400)} width={16} height={16} />
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

            <ScrollView
                style={styles.scrollView}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 40 }}
            >
                <View style={styles.headerWrapper}>
                    <LinearGradient
                        colors={[COLORS.PURPLE_600, COLORS.PINK_600]}
                        style={[styles.headerBackground, { paddingTop: Platform.OS === 'android' ? insets.top + 16 : insets.top + 12 }]}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                    >
                        <Text style={styles.headerTitle}>My Profile</Text>
                    </LinearGradient>

                    <View style={styles.avatarContainer}>
                        <View style={styles.avatarLarge}>
                            <Text style={styles.avatarTextLarge}>{(user?.name || profileData?.name)?.charAt(0).toUpperCase() || 'U'}</Text>
                        </View>
                    </View>
                </View>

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
                            <View style={styles.badgeRow}>
                                <LinearGradient
                                    colors={[COLORS.PURPLE_600, COLORS.PINK_500]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={styles.roleBadgeGradient}
                                >
                                    <Text style={styles.roleText}>{(user?.role || profileData?.role || 'user').toUpperCase()}</Text>
                                </LinearGradient>
                                {profileData?.isApproved ? (() => {
                                    const appColor = getApprovalStatusColor(profileData.isApproved);
                                    return (
                                        <View style={[
                                            styles.approvalBadge,
                                            {
                                                backgroundColor: appColor.background,
                                                borderColor: appColor.border || appColor.background,
                                            }
                                        ]}>
                                            <Text style={[styles.approvalBadgeText, { color: appColor.text }]}>
                                                {profileData.isApproved.toUpperCase()}
                                            </Text>
                                        </View>
                                    );
                                })() : null}
                            </View>
                        </View>

                        <View style={styles.menuSection}>
                            <Text style={styles.sectionTitle}>Account Settings</Text>
                            <ProfileItem
                                icon={SVG_ICON.PerSon_Add(COLORS.PURPLE_600)}
                                title="Edit Profile"
                                onPress={() => (navigation as any).navigate('EditProfile')}
                                iconBg={COLORS.PURPLE_50}
                            />
                            {type !== 'dhobi' && type !== 'rider' && (
                                <>
                                    <ProfileItem
                                        icon={SVG_ICON.Location_Icon(COLORS.PURPLE_600)}
                                        title="My Addresses"
                                        onPress={() => (navigation as any).navigate('AddressList', { fromCheckout: false })}
                                        iconBg={COLORS.PURPLE_50}
                                    />
                                    <ProfileItem
                                        icon={SVG_ICON.Refund_Icon(COLORS.GREEN_600)}
                                        title="Refund History"
                                        onPress={() => (navigation as any).navigate('RefundHistory')}
                                        iconBg="#ECFDF5"
                                    />
                                </>
                            )}
                            <ProfileItem
                                icon={SVG_ICON.secure_Icon(COLORS.PURPLE_600)}
                                title="Change Password"
                                onPress={() => (navigation as any).navigate('ChangePassword')}
                                iconBg={COLORS.PURPLE_50}
                            />
                        </View>

                        {type === 'rider' && (
                            <View style={styles.menuSection}>
                                <Text style={styles.sectionTitle}>Rider Management</Text>
                                <ProfileItem
                                    icon={SVG_ICON.Calendar_Icon(COLORS.PURPLE_600)}
                                    title="Working Schedule"
                                    onPress={() => (navigation as any).navigate('RiderSchedule')}
                                    iconBg={COLORS.PURPLE_50}
                                />
                                <ProfileItem
                                    icon={SVG_ICON.Document_Icon(COLORS.BLUE_600)}
                                    title="KYC & Vehicle Documents"
                                    onPress={() => (navigation as any).navigate('RiderDocuments')}
                                    iconBg={COLORS.BLUE_50}
                                />
                                <ProfileItem
                                    icon={SVG_ICON.Orders_Icon(COLORS.AMBER_600)}
                                    title="Order & Trip History"
                                    onPress={() => (navigation as any).navigate('RiderOrderHistory')}
                                    iconBg={COLORS.AMBER_100}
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
                                    iconBg={COLORS.BLUE_50}
                                />
                            </View>
                        )}

                        <View style={styles.menuSection}>
                            <Text style={styles.sectionTitle}>Support</Text>
                            <ProfileItem
                                icon={SVG_ICON.mail_Icon(COLORS.GREEN_600)}
                                title="Contact Us"
                                onPress={() => (navigation as any).navigate('ContactUs')}
                                iconBg={COLORS.GREEN_50}
                            />
                            <ProfileItem
                                icon={SVG_ICON.Check_Circle(COLORS.GREEN_600)}
                                title="Terms & Conditions"
                                onPress={() => (navigation as any).navigate('TermsOfService')}
                                iconBg={COLORS.GREEN_50}
                            />
                            <ProfileItem
                                icon={SVG_ICON.secure_Icon(COLORS.GREEN_600)}
                                title="Privacy Policy"
                                onPress={() => (navigation as any).navigate('PrivacyPolicy')}
                                iconBg={COLORS.GREEN_50}
                            />
                        </View>
                    </>
                )}

            </ScrollView>

            <View style={[styles.logoutContainer]}>
                <View style={styles.bottomActionsRow}>
                    <TouchableOpacity
                        style={styles.deleteAccountBtn}
                        onPress={() => (navigation as any).navigate('DeleteAccount')}
                        activeOpacity={0.85}
                    >
                        <SvgXml xml={SVG_ICON.Trash_Icon(COLORS.RED_600)} width={17} height={17} />
                        <Text style={styles.deleteAccountBtnText} numberOfLines={1}>Delete Account</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.logoutBtn, styles.bottomActionFlex]}
                        onPress={handleLogout}
                        activeOpacity={0.85}
                    >
                        <LinearGradient
                            colors={[COLORS.PURPLE_600, COLORS.PINK_600]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.logoutGradient}
                        >
                            <SvgXml xml={SVG_ICON.Check_Circle(COLORS.WHITE)} width={17} height={17} />
                            <Text style={styles.logoutBtnText} numberOfLines={1}>Logout</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </View>

            <ConfirmationModal
                visible={logoutModalVisible}
                title="Logout"
                message="Are you sure you want to logout from your account?"
                confirmText="Logout"
                cancelText="Cancel"
                variant="danger"
                onConfirm={executeLogout}
                onCancel={() => setLogoutModalVisible(false)}
            />
        </View>
    );
};

export default ProfileScreen;
