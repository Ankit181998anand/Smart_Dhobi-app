import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    SafeAreaView,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    TouchableOpacity,
    Alert,
} from 'react-native';
import { CommonActions } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authService } from '../../../services/authService';
import { providerService } from '../../../services/providerService';
import Header from '../../../components/Header';
import GradientButton from '../../../components/GradientButton';
import InputField from '../../../components/InputField';
import COLORS from '../../../utils/constant';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import styles from '../register/styles';

import { useDispatch } from 'react-redux';
import { loginSuccess } from '../../../redux/slices/authSlice';

type VerifyOTPScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'VerifyOTP'>;
    route: { params: { mobile?: string; email?: string; fromRegister?: boolean; fromDhobiRegister?: boolean; registerData?: any } };
};

const VerifyOTPScreen = ({ navigation, route }: VerifyOTPScreenProps) => {
    const { mobile, email, fromRegister, fromDhobiRegister, registerData } = route.params;
    const insets = useSafeAreaInsets();
    const dispatch = useDispatch();

    const [otp, setOtp] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [timer, setTimer] = useState(60);

    useEffect(() => {
        let interval: any;
        if (timer > 0) {
            interval = setInterval(() => {
                setTimer((prev) => prev - 1);
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [timer]);

    const handleVerify = async () => {
        if (!otp || !/^[0-9]{6}$/.test(otp)) {
            Alert.alert('Error', 'Please enter a valid 6-digit OTP');
            return;
        }

        try {
            setIsLoading(true);
            let response: any;

            if (fromDhobiRegister) {
                const verifyPayload = {
                    ...(registerData || {}),
                    otp
                };
                console.log("[DHOBI VERIFY AND REGISTER PAYLOAD]", JSON.stringify(verifyPayload, null, 2));
                response = await providerService.verifyRegister(verifyPayload);
                console.log("[DHOBI VERIFY AND REGISTER RESPONSE]", JSON.stringify(response, null, 2));
                setIsLoading(false);

                Alert.alert('Registration Successful', response.message || 'Service provider created successfully and is pending approval.', [
                    {
                        text: 'Go to Login',
                        onPress: () => {
                            navigation.replace('Login');
                        }
                    }
                ]);
                return;
            } else if (fromRegister) {
                const verifyPayload = {
                    ...(registerData || {
                        email: email ? email.trim().toLowerCase() : undefined,
                        mobile: mobile ? mobile : undefined,
                        role: "user"
                    }),
                    otp
                };
                console.log("[CUSTOMER VERIFY AND REGISTER PAYLOAD]", JSON.stringify(verifyPayload, null, 2));
                response = await authService.verifyAndRegister(verifyPayload);
                console.log("[CUSTOMER VERIFY AND REGISTER RESPONSE]", JSON.stringify(response, null, 2));
                setIsLoading(false);

                if (response.token && response.user) {
                    dispatch(loginSuccess({
                        token: response.token,
                        user: {
                            ...response.user,
                            mainUserId: response.mainUserId || response.user._id
                        }
                    }));

                    try {
                        const { initFCM } = require('../../../services/fcmService');
                        initFCM();
                    } catch (fcmErr) {
                        console.error('[VerifyOTP] Error initializing FCM:', fcmErr);
                    }

                    Alert.alert('Registration Successful', response.message || 'Welcome to Smart Dhobi!', [
                        {
                            text: 'OK',
                            onPress: () => {
                                navigation.dispatch(
                                    CommonActions.reset({
                                        index: 0,
                                        routes: [{
                                            name: 'MainTabs',
                                            params: {
                                                type: 'customer',
                                                screen: 'Dashboard',
                                                params: { type: 'customer' }
                                            }
                                        }],
                                    })
                                );
                            }
                        }
                    ]);
                    return;
                }
            } else if (mobile) {
                response = await authService.verifyMobileOtp({ mobile, otp });
            } else if (email) {
                response = await authService.verifyOtp({ email, otp });
            } else {
                response = await authService.verifyOtp({ email: '', otp });
            }
            setIsLoading(false);

            Alert.alert('Success', response.message || 'OTP verified successfully', [
                {
                    text: 'OK',
                    onPress: () => {
                        if (fromRegister) {
                            navigation.navigate('Login');
                        } else {
                            navigation.navigate('ResetPassword', { mobile: mobile || '', email: email || '', otp });
                        }
                    }
                }
            ]);
        } catch (error: any) {
            setIsLoading(false);
            Alert.alert('Error', error.response?.data?.message || 'Verification failed');
        }
    };

    const handleResend = async () => {
        try {
            if (mobile) {
                await authService.forgotPassword(mobile);
            } else if (email) {
                await authService.forgotPassword(email);
            }
            setTimer(60);
            Alert.alert('Success', 'OTP resent to your mobile number successfully');
        } catch (error: any) {
            Alert.alert('Error', error.response?.data?.message || 'Failed to resend OTP');
        }
    };

    const displayContact = mobile
        ? (mobile.startsWith('+91') ? mobile : `+91 ${mobile}`)
        : (email || 'your registered contact');

    return (
        <SafeAreaView style={styles.container}>
            <View style={{ height: Platform.OS === 'android' ? insets.top : 0, backgroundColor: '#f6f0fc' }} />
            <View style={styles.rightSection}>
                <Header
                    title="Verify OTP"
                    subtitle={`Enter the 6-digit code sent to ${displayContact}`}
                    textStyle={{ textAlign: 'center' }}
                />

                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                >
                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={{ paddingBottom: 50, paddingTop: 20 }}
                    >
                        <View style={styles.inputContainer}>
                            <InputField
                                label="OTP Code"
                                placeholder="123456"
                                value={otp}
                                onChangeText={(text) => setOtp(text.replace(/[^0-9]/g, ''))}
                                keyboardType="number-pad"
                                maxLength={6}
                                iconSource={SVG_ICON.lock_Icon(COLORS.DarkGray)}
                            />

                            <View style={{ flexDirection: 'row', justifyContent: 'center', marginVertical: 20 }}>
                                <Text style={styles.loginText}>Didn't receive code? </Text>
                                <TouchableOpacity onPress={handleResend} disabled={timer > 0}>
                                    <Text style={[styles.loginLink, { color: timer > 0 ? COLORS.GRAY_400 : COLORS.PURPLE_600 }]}>
                                        {timer > 0 ? `Resend in ${timer}s` : 'Resend Code'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <GradientButton
                                title="Verify OTP"
                                onPress={handleVerify}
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

export default VerifyOTPScreen;
