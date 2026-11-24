import React, { useState } from 'react';
import {
    View,
    SafeAreaView,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authService } from '../../../services/authService';
import Header from '../../../components/Header';
import GradientButton from '../../../components/GradientButton';
import InputField from '../../../components/InputField';
import COLORS from '../../../utils/constant';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import styles from './styles';
import { passwordRegex } from '../../../utils/validationSchema';
import { showToastError, showToastSuccess, showValidationToast } from '../../../utils/toast';

type ResetPasswordScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'ResetPassword'>;
    route: { params: { mobile?: string; email?: string; otp: string } };
};

const ResetPasswordScreen = ({ navigation, route }: ResetPasswordScreenProps) => {
    const { mobile, email, otp } = route.params;
    const insets = useSafeAreaInsets();
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [passError, setPassError] = useState('');
    const [confirmError, setConfirmError] = useState('');

    const handleReset = async () => {
        let hasErr = false;
        if (!newPassword || !passwordRegex.test(newPassword)) {
            const err = 'Password must contain at least 8 characters, one uppercase, one lowercase, one number and one special character';
            setPassError(err);
            showValidationToast('Weak Password', err);
            hasErr = true;
        } else {
            setPassError('');
        }

        if (newPassword !== confirmPassword) {
            const err = 'Passwords do not match';
            setConfirmError(err);
            showValidationToast('Password Mismatch', err);
            hasErr = true;
        } else {
            setConfirmError('');
        }

        if (hasErr) return;

        try {
            setIsLoading(true);
            const response = await authService.resetPassword({
                mobile,
                email,
                otp,
                newPassword
            });
            setIsLoading(false);
            
            showToastSuccess('Password Reset', response.message || 'Password reset successful. Please sign in with your new password.');
            navigation.navigate('Login');
        } catch (error: any) {
            setIsLoading(false);
            showToastError('Reset Failed', error.response?.data?.message || 'Failed to reset password');
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={{ height: Platform.OS === 'android' ? insets.top : 0, backgroundColor: COLORS.HEADER_BG }} />
            <View style={styles.rightSection}>
                <Header
                    title="Reset Password"
                    subtitle="Create a new secure password"
                    textStyle={{ textAlign: 'center' }}
                    isLeftIcon
                    leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                    onLeftPress={() => navigation.goBack()}
                />

                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={{ paddingBottom: 50, paddingTop: 20 }}
                    >
                        <View style={styles.inputContainer}>
                            <InputField
                                label="New Password"
                                placeholder="••••••••"
                                isPassword
                                value={newPassword}
                                onChangeText={(text) => {
                                    setNewPassword(text.replace(/\s+/g, ''));
                                    if (passError) setPassError('');
                                }}
                                maxLength={32}
                                iconSource={SVG_ICON.lock_Icon(COLORS.DarkGray)}
                                error={passError}
                                touched={!!passError}
                            />

                            <InputField
                                label="Confirm New Password"
                                placeholder="••••••••"
                                isPassword
                                value={confirmPassword}
                                onChangeText={(text) => {
                                    setConfirmPassword(text.replace(/\s+/g, ''));
                                    if (confirmError) setConfirmError('');
                                }}
                                maxLength={32}
                                iconSource={SVG_ICON.lock_Icon(COLORS.DarkGray)}
                                error={confirmError}
                                touched={!!confirmError}
                            />

                            <View style={{ height: 40 }} />

                            <GradientButton
                                title="Reset Password"
                                loadingTitle="Updating Password..."
                                onPress={handleReset}
                                type="filled"
                                loading={isLoading}
                                rightIcon={SVG_ICON.arrow_Right(COLORS.WHITE)}
                            />
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </View>
        </SafeAreaView>
    );
};

export default ResetPasswordScreen;

