import React, { useEffect, useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { CommonActions, useIsFocused } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import styles from './styles';
import Header from '../../../components/Header';
import { Formik } from 'formik';
import { loginSchema } from '../../../utils/validationSchema';
import InputField from '../../../components/InputField';
import GradientButton from '../../../components/GradientButton';
import COLORS from '../../../utils/constant';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import { authService } from '../../../services/authService';
import { useDispatch } from 'react-redux';
import { loginFailure, loginStart, loginSuccess } from '../../../redux/slices/authSlice';
import { showToastError, showToastWarning, showValidationToast } from '../../../utils/toast';

type LoginScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'Login'>;
};

type LoginValues = {
    email: string;
    password: string;
};

const LoginScreen: React.FC<LoginScreenProps> = ({ navigation }) => {
    const insets = useSafeAreaInsets();
    const isFocused = useIsFocused();
    const dispatch = useDispatch();
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (isFocused) {
            setIsLoading(false);
        }
    }, [isFocused]);

    const handleLogin = async (values: LoginValues) => {
        try {
            setIsLoading(true);
            dispatch(loginStart());

            const cleanedValues = {
                email: values.email.trim().toLowerCase(),
                password: values.password
            };

            console.log('[LOGIN SCREEN PAYLOAD]', JSON.stringify(cleanedValues, null, 2));

            const response = await authService.login(cleanedValues);

            const userData = response.user;
            const role = (userData?.role || (response as any)?.role || '').toString().toLowerCase();
            const mainUserId = response.mainUserId;

            if (role === 'admin') {
                setIsLoading(false);
                dispatch(loginFailure('Admin accounts cannot log in to the mobile app. Please use the Web Portal.'));
                showToastError(
                    'Access Denied',
                    'Admin accounts cannot log in to the mobile application. Please use the Admin Web Portal.'
                );
                return;
            }

            dispatch(loginSuccess({
                token: response.token,
                user: {
                    ...userData,
                    mainUserId
                }
            }));

            try {
                const { initFCM } = require('../../../services/fcmService');
                initFCM();
            } catch (fcmErr) {
                console.error('[Login] Error initializing FCM:', fcmErr);
            }

            setIsLoading(false);

            const mappedRole = (role === 'user' ? 'customer' : role) as 'customer' | 'dhobi' | 'rider';
            navigation.dispatch(
                CommonActions.reset({
                    index: 0,
                    routes: [{
                        name: 'MainTabs',
                        params: {
                            type: mappedRole,
                            screen: 'Dashboard',
                            params: { type: mappedRole }
                        }
                    }],
                })
            );

        } catch (error: any) {
            console.error("Login error:", error);
            setIsLoading(false);
            const responseData = error.response?.data;

            if (responseData?.mobileVerificationRequired) {
                const { cleanMobileNumber } = require('../../../utils/constant');
                const rawMobile = responseData.mobile || '';
                const cleanedMobile = cleanMobileNumber(rawMobile);

                showToastWarning(
                    "Verification Required",
                    responseData.message || "Please verify your mobile number to continue."
                );

                navigation.navigate('VerifyOTP', {
                    mobile: cleanedMobile,
                    email: values.email.trim(),
                    fromRegister: false
                });
                return;
            }

            const errorMsg = responseData?.message || responseData?.error || error.message || "Invalid email or password";
            dispatch(loginFailure(errorMsg));
            showToastError(errorMsg);
        }
    };

    return (
        <SafeAreaView style={[styles.container,]}>
            <View style={{ height: Platform.OS === 'android' ? insets.top : 0, backgroundColor: COLORS.HEADER_BG }} />

            <View style={styles.rightSection}>
                <Header
                    title="Welcome Back"
                    subtitle="Sign in to your Smart Dhobi account"
                    textStyle={{ textAlign: 'center' }}
                />
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
                >
                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={{ paddingBottom: 20 }}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        <Formik
                            initialValues={{
                                email: '',
                                password: '',
                            }}
                            validationSchema={loginSchema}
                            onSubmit={handleLogin}
                        >
                            {({ setFieldValue, handleBlur, handleSubmit, values, errors, touched, validateForm, setTouched }) => (
                                <View style={styles.inputContainer}>
                                    <InputField
                                        label="Email Address"
                                        placeholder="your.email@example.com"
                                        iconSource={SVG_ICON.mail_Icon(COLORS.DarkGray)}
                                        value={values.email}
                                        onChangeText={(text) => setFieldValue('email', text.replace(/\s+/g, ''))}
                                        onBlur={handleBlur('email')}
                                        keyboardType={'email-address'}
                                        autoCapitalize={'none'}
                                        maxLength={80}
                                        error={errors.email}
                                        touched={touched.email}
                                    />

                                    <InputField
                                        label="Password"
                                        placeholder="••••••"
                                        isPassword
                                        iconSource={SVG_ICON.lock_Icon(COLORS.DarkGray)}
                                        value={values.password}
                                        onChangeText={(text) => setFieldValue('password', text.replace(/\s+/g, ''))}
                                        onBlur={handleBlur('password')}
                                        keyboardType={'default'}
                                        maxLength={32}
                                        error={errors.password}
                                        touched={touched.password}
                                    />

                                    <TouchableOpacity
                                        style={styles.forgotBtn}
                                        onPress={() => navigation.navigate('ForgotPassword')}
                                    >
                                        <Text style={styles.forgotText}>Forgot password?</Text>
                                    </TouchableOpacity>

                                    <GradientButton
                                        title="Sign in to Dashboard"
                                        loadingTitle="Signing in..."
                                        onPress={async () => {
                                            const formErrors = await validateForm();
                                            if (Object.keys(formErrors).length > 0) {
                                                const touchedAll: Record<string, boolean> = {};
                                                Object.keys(formErrors).forEach(k => { touchedAll[k] = true; });
                                                setTouched(touchedAll);
                                                const firstError = Object.values(formErrors)[0];
                                                showValidationToast(
                                                    'Required Fields Missing',
                                                    typeof firstError === 'string' ? firstError : 'Please fill all mandatory fields'
                                                );
                                                return;
                                            }
                                            handleSubmit();
                                        }}
                                        type="filled"
                                        containerStyle={{ marginBottom: 10 }}
                                        rightIcon={SVG_ICON.arrow_Right(COLORS.WHITE)}
                                        loading={isLoading}
                                    />

                                    <View style={styles.loginWrapper}>
                                        <Text style={styles.loginText}>Don't have an account? </Text>
                                        <TouchableOpacity onPress={() => navigation.navigate('ChooseRole')}>
                                            <Text style={styles.loginLink}>Register</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                        </Formik>
                    </ScrollView>
                </KeyboardAvoidingView>
            </View>
        </SafeAreaView>
    );
};

export default LoginScreen;

