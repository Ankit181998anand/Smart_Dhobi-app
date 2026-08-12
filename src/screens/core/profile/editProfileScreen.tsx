import React, { useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    StatusBar,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, cleanMobileNumber } from '../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../../redux/store';
import { updateUser } from '../../../redux/slices/authSlice';
import { userService } from '../../../services/userService';
import { providerService } from '../../../services/providerService';
import InputField from '../../../components/InputField';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import Header from '../../../components/Header';
import LinearGradient from 'react-native-linear-gradient';
import { showMessage } from 'react-native-flash-message';
import { nameRegex, mobileRegex } from '../../../utils/validationSchema';

const EditProfileScreen = () => {
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
    const insets = useSafeAreaInsets();
    const dispatch = useDispatch();
    const { user } = useSelector((state: RootState) => state.auth);

    const [isLoading, setIsLoading] = useState(false);
    const [name, setName] = useState(user?.name || (user as any)?.owner || '');
    const [mobile, setMobile] = useState(cleanMobileNumber(user?.mobile || (user as any)?.phone || ''));
    const [location, setLocation] = useState(user?.serviceAreas || (user as any)?.address || '');

    React.useEffect(() => {
        if (user) {
            const u = user as any;
            setName((prev: string) => prev || user.name || u.owner || '');
            setMobile((prev: string) => prev || cleanMobileNumber(user.mobile || u.phone || ''));
            setLocation((prev: string) => prev || user.serviceAreas || u.address || '');
        }
    }, [user]);

    const handleSave = async () => {
        const cleanedMob = cleanMobileNumber(mobile);
        if (!name || !cleanedMob) {
            showMessage({
                message: "Error",
                description: "Name and Mobile are required",
                type: "danger",
            });
            return;
        }

        if (!nameRegex.test(name)) {
            showMessage({
                message: "Error",
                description: "Name can only contain alphabets and spaces",
                type: "danger",
            });
            return;
        }

        if (!mobileRegex.test(cleanedMob)) {
            showMessage({
                message: "Error",
                description: "Mobile number must be exactly 10 digits",
                type: "danger",
            });
            return;
        }

        try {
            setIsLoading(true);
            const updatePayload = {
                name,
                mobile: cleanedMob,
                serviceAreas: location,
            };

            let updatedUserData: any = { ...user, ...updatePayload };

            if (user?.role === 'dhobi') {
                const providerId = user?.mainUserId || user?._id || '';
                const [userRes, providerRes] = await Promise.allSettled([
                    userService.updateProfile(updatePayload),
                    providerService.updateProfile(providerId, updatePayload)
                ]);

                if (userRes.status === 'fulfilled' && userRes.value) {
                    const uData = (userRes.value as any)?.user || (userRes.value as any)?.data?.user || (userRes.value as any)?.data || userRes.value;
                    updatedUserData = { ...updatedUserData, ...uData };
                }
                if (providerRes.status === 'fulfilled' && providerRes.value) {
                    const pData = (providerRes.value as any)?.data || (providerRes.value as any)?.provider || providerRes.value;
                    updatedUserData = { ...updatedUserData, ...pData };
                }
            } else {
                const response = await userService.updateProfile(updatePayload);
                const fetchedUser = (response as any)?.user || (response as any)?.data?.user || (response as any)?.data || response;
                updatedUserData = { ...updatedUserData, ...fetchedUser };
            }

            // Instantly sync with Redux state so all screens update immediately
            dispatch(updateUser(updatedUserData));

            showMessage({
                message: "Success",
                description: "Profile updated successfully!",
                type: "success",
            });
            navigation.goBack();
        } catch (error) {
            console.error("Update profile error:", error);
            showMessage({
                message: "Error",
                description: "Failed to update profile",
                type: "danger",
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
            <StatusBar barStyle="dark-content" />
            <Header
                title="Edit Profile"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            <ScrollView contentContainerStyle={{ padding: 20 }} showsVerticalScrollIndicator={false}>
                <View style={styles.avatarSection}>
                    <View style={styles.avatarWrapper}>
                        <LinearGradient
                            colors={['#8B5CF6', '#EC4899']}
                            style={styles.avatarGradientRing}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        >
                            <View style={styles.avatarInner}>
                                <Text style={styles.avatarTextLarge}>
                                    {(name || user?.name || 'U').charAt(0).toUpperCase()}
                                </Text>
                            </View>
                        </LinearGradient>
                    </View>

                    <Text style={styles.userNameText}>{name || user?.name || 'User Profile'}</Text>

                    <View style={styles.roleBadgeContainer}>
                        <LinearGradient
                            colors={user?.role === 'dhobi' ? ['#8B5CF6', '#EC4899'] : ['#3B82F6', '#6366F1']}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.roleBadge}
                        >
                            <Text style={styles.roleBadgeText}>
                                {user?.role === 'dhobi' ? 'DHOBI PARTNER' : 'CUSTOMER'}
                            </Text>
                        </LinearGradient>
                    </View>

                    <Text style={styles.infoText}>Update your personal and business details</Text>
                </View>

                <View style={styles.formCard}>
                    <InputField
                        label="Full Name"
                        placeholder="Enter your name"
                        value={name}
                        onChangeText={(text) => setName(text.replace(/[^a-zA-Z\s]/g, ''))}
                        iconSource={SVG_ICON.PerSon_Add(COLORS.PURPLE_600)}
                    />

                    <InputField
                        label="Mobile Number"
                        placeholder="Enter mobile number"
                        value={mobile}
                        onChangeText={(text) => setMobile(text.replace(/[^0-9]/g, ''))}
                        keyboardType="phone-pad"
                        maxLength={10}
                        iconSource={SVG_ICON.Call_Icon(COLORS.PURPLE_600)}
                    />

                    <InputField
                        label="Service Location / Area"
                        placeholder="Enter your service area"
                        value={location}
                        onChangeText={(text) => setLocation(text)}
                        iconSource={SVG_ICON.Location_Icon(COLORS.PURPLE_600)}
                    />

                    <InputField
                        label="Email Address (Protected)"
                        value={user?.email || ''}
                        editable={false}
                        iconSource={SVG_ICON.mail_Icon(COLORS.GRAY_400)}
                    />
                </View>
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]}>
                <TouchableOpacity onPress={handleSave} disabled={isLoading}>
                    <LinearGradient
                        colors={['#4F46E5', '#7C3AED']}
                        style={styles.saveBtn}
                    >
                        {isLoading ? (
                            <ActivityIndicator color={COLORS.WHITE} />
                        ) : (
                            <Text style={styles.saveBtnText}>Save Changes</Text>
                        )}
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    avatarSection: {
        alignItems: 'center',
        marginVertical: 16,
    },
    avatarWrapper: {
        position: 'relative',
        marginBottom: 10,
    },
    avatarGradientRing: {
        width: 94,
        height: 94,
        borderRadius: 47,
        padding: 3,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#8B5CF6',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
    },
    avatarInner: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: '#F5F3FF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarTextLarge: {
        fontSize: 36,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
    },
    userNameText: {
        fontSize: 20,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        marginBottom: 4,
    },
    roleBadgeContainer: {
        marginBottom: 8,
    },
    roleBadge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 20,
    },
    roleBadgeText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
        letterSpacing: 0.8,
    },
    infoText: {
        fontSize: 13,
        color: COLORS.GRAY_400,
        fontFamily: FONT_FAMILY_MEDIUM,
        textAlign: 'center',
    },
    formCard: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: '#F3F4F6',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
        elevation: 2,
        marginTop: 5,
    },
    footer: {
        padding: 20,
        backgroundColor: COLORS.WHITE,
        borderTopWidth: 1,
        borderTopColor: '#F3F4F6',
    },
    saveBtn: {
        paddingVertical: 16,
        borderRadius: 15,
        alignItems: 'center',
    },
    saveBtnText: {
        color: COLORS.WHITE,
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
});

export default EditProfileScreen;
