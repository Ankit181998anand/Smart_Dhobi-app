import React, { useState } from 'react';
import {
    View,
    Text,
    ScrollView,
    TouchableOpacity,
    SafeAreaView,
    ActivityIndicator,
    StatusBar,
    Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../../navigations/types';
import COLORS, { cleanMobileNumber } from '../../../../utils/constant';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../../../redux/store';
import { updateUser } from '../../../../redux/slices/authSlice';
import { userService } from '../../../../services/userService';
import { providerService } from '../../../../services/providerService';
import InputField from '../../../../components/InputField';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import Header from '../../../../components/Header';
import LinearGradient from 'react-native-linear-gradient';
import { showToastError, showToastSuccess, showValidationToast } from '../../../../utils/toast';
import { nameRegex, mobileRegex } from '../../../../utils/validationSchema';

import styles from './styles';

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
        const cleanedName = name.trim();
        const cleanedLocation = location.trim();

        if (!cleanedName || !cleanedMob) {
            showValidationToast("Required Fields Missing", "Name and Mobile are required");
            return;
        }

        if (!nameRegex.test(cleanedName)) {
            showValidationToast("Invalid Name", "Name can only contain alphabets and spaces");
            return;
        }

        if (!mobileRegex.test(cleanedMob)) {
            showValidationToast("Invalid Mobile Number", "Mobile number must be a valid 10-digit number starting with 6-9");
            return;
        }

        try {
            setIsLoading(true);
            const updatePayload = {
                name: cleanedName,
                mobile: cleanedMob,
                serviceAreas: cleanedLocation,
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

            dispatch(updateUser(updatedUserData));

            showToastSuccess("Profile Updated", "Your profile details have been saved successfully!");
            navigation.goBack();
        } catch (error) {
            console.error("Update profile error:", error);
            showToastError("Update Failed", "Failed to update profile details.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { paddingTop: Platform.OS === 'android' ? insets.top : 0 }]}>
            <StatusBar barStyle="dark-content" />
            <Header
                title="Edit Profile"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            <ScrollView contentContainerStyle={{ padding: 20 }} showsVerticalScrollIndicator={false}>
                <View style={styles.formCard}>
                    <InputField
                        label="Full Name"
                        placeholder="Enter your name"
                        value={name}
                        onChangeText={(text) => setName(text.replace(/[^a-zA-Z\s]/g, '').replace(/^\s+/, '').replace(/\s+/g, ' '))}
                        maxLength={50}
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
                        onChangeText={(text) => setLocation(text.replace(/^\s+/, ''))}
                        maxLength={150}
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
                        colors={[COLORS.INDIGO_600, COLORS.VIOLET_600]}
                        style={styles.saveBtn}
                    >
                        {isLoading ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                                <ActivityIndicator size="small" color={COLORS.WHITE} style={{ marginRight: 8 }} />
                                <Text style={styles.saveBtnText}>Saving Changes...</Text>
                            </View>
                        ) : (
                            <Text style={styles.saveBtnText}>Save Changes</Text>
                        )}
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};

export default EditProfileScreen;
