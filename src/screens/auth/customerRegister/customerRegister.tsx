import React, { useState, useEffect, useCallback } from "react";
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StatusBar,
    Text,
    View,
    TouchableOpacity
} from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Formik } from "formik";
import { RootStackParamList } from "../../../navigations/types";
import { authService } from "../../../services/authService";
import { SVG_ICON } from "../../../assets/Svg/svgIcon";
import COLORS, { cleanMobileNumber } from "../../../utils/constant";
import { getDetailedAddressFromCoordinates, requestAndFetchLocation, LocationResult } from "../../../utils/locationHelper";
import { registrationSchema } from "../../../utils/validationSchema";
import * as Yup from 'yup';

type RegistrationValues = Yup.InferType<typeof registrationSchema>;

import { showToastError, showValidationToast } from '../../../utils/toast';
import Header from "../../../components/Header";
import InputField from "../../../components/InputField";
import GradientButton from "../../../components/GradientButton";
import { useUIStore } from "../../../store/useUIStore";
import styles from "./styles";

type CustomerRegisterScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'CustomerRegister'>;
};

const AutoFetchLocation = ({ onMount, setFieldValue }: { onMount: (setFieldValue: any) => void, setFieldValue: any }) => {
    useEffect(() => {
        onMount(setFieldValue);
    }, [onMount, setFieldValue]);
    return null;
};

const CustomerMapPickerObserver = ({ setFieldValue }: { setFieldValue: any }) => {
    const mapPickerResult = useUIStore((state) => state.mapPickerResult);
    const clearMapPickerResult = useUIStore((state) => state.clearMapPickerResult);

    useEffect(() => {
        if (mapPickerResult?.targetKey === 'customer_register') {
            setFieldValue('address', mapPickerResult.address);
            setFieldValue('coordinates', [mapPickerResult.longitude, mapPickerResult.latitude]);
            clearMapPickerResult();
        }
    }, [mapPickerResult, clearMapPickerResult, setFieldValue]);

    return null;
};

const CustomerRegisterScreen = ({ navigation }: CustomerRegisterScreenProps) => {
    const insets = useSafeAreaInsets();
    const isFocused = useIsFocused();

    const [isRegistering, setIsRegistering] = useState(false);
    const [loadingLocation, setLoadingLocation] = useState(false);
    const [isNextLoading, setIsNextLoading] = useState(false);

    useEffect(() => {
        if (isFocused) {
            StatusBar.setBarStyle('dark-content');
            StatusBar.setBackgroundColor('transparent');
            StatusBar.setTranslucent(true);
        }
    }, [isFocused]);

    const handleRegister = async (values: RegistrationValues) => {
        try {
            setIsRegistering(true);

            const cleanedMobile = cleanMobileNumber(values.mobile);

            const payload = {
                name: values.fullName.trim(),
                email: values.email.trim().toLowerCase(),
                password: values.password,
                mobile: cleanedMobile,
                location: {
                    type: "Point",
                    coordinates: values.coordinates || [86.2029, 22.8046]
                },
                role: "user"
            };

            console.log("[CUSTOMER REGISTER PAYLOAD]", JSON.stringify(payload, null, 2));

            const response: any = await authService.register(payload);
            console.log("[CUSTOMER REGISTER RESPONSE]", JSON.stringify(response, null, 2));
            setIsRegistering(false);

            Alert.alert('Registration Initiated', response.message || 'OTP sent to your mobile/email for verification.', [
                {
                    text: 'Verify OTP',
                    onPress: () => navigation.navigate('VerifyOTP', {
                        registerData: payload,
                        mobile: cleanedMobile,
                        email: values.email.trim().toLowerCase(),
                        fromRegister: true
                    })
                }
            ]);
        } catch (error: any) {
            setIsRegistering(false);
            console.error('Registration error:', error);
            const errorMessage = error.response?.data?.message || error.message || 'Registration failed';
            showToastError('Registration Failed', errorMessage);
        }
    };

    const handleFindAddress = useCallback(async (setFieldValue: (field: string, value: any) => void) => {
        try {
            setLoadingLocation(true);
            const result: LocationResult = await requestAndFetchLocation();
            if (result.error) {
                return;
            }
            if (result.coords) {
                const { latitude, longitude } = result.coords;
                const detailed = await getDetailedAddressFromCoordinates(latitude, longitude);
                setFieldValue('address', detailed.displayName);
                setFieldValue('coordinates', [longitude, latitude]);
            }
        } catch (error: unknown) {
            console.error("Location error:", error);
        } finally {
            setLoadingLocation(false);
        }
    }, []);

    return (
        <SafeAreaView style={styles.container}>
            <View style={{ height: Platform.OS === 'android' ? insets.top : 0, backgroundColor: COLORS.HEADER_BG }} />
            <Header
                title="Create Account"
                subtitle="Join Smart Dhobi as a Customer"
                isLeftIcon
                leftIconSource={SVG_ICON.arrow_back(COLORS.BLACK)}
                onLeftPress={() => navigation.goBack()}
            />

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
            >
                <ScrollView
                    contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <Formik
                        initialValues={{
                            fullName: '',
                            email: '',
                            mobile: '',
                            address: '',
                            password: '',
                            confirmPassword: '',
                            coordinates: [86.2029, 22.8046],
                        }}
                        validationSchema={registrationSchema}
                        onSubmit={handleRegister}
                    >
                        {({ handleSubmit, values, errors, touched, setFieldValue, handleBlur, validateForm, setTouched }) => (
                            <View style={styles.inputContainer}>
                                <AutoFetchLocation setFieldValue={setFieldValue} onMount={handleFindAddress} />
                                <CustomerMapPickerObserver setFieldValue={setFieldValue} />
                                <InputField
                                    label="Full Name"
                                    placeholder="Enter your full name"
                                    iconSource={SVG_ICON.PerSon_Add(COLORS.GRAY_400)}
                                    value={values.fullName}
                                    onChangeText={(text) => {
                                        const cleaned = text.replace(/[^a-zA-Z\s]/g, '').replace(/^\s+/, '').replace(/\s+/g, ' ');
                                        setFieldValue('fullName', cleaned);
                                    }}
                                    onBlur={handleBlur('fullName')}
                                    maxLength={50}
                                    error={errors.fullName}
                                    touched={touched.fullName}
                                />

                                <InputField
                                    label="Email Address"
                                    placeholder="your.email@example.com"
                                    iconSource={SVG_ICON.mail_Icon(COLORS.GRAY_400)}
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
                                    label="Mobile Number"
                                    placeholder="10-digit mobile number"
                                    iconSource={SVG_ICON.Call_Icon(COLORS.GRAY_400)}
                                    value={values.mobile}
                                    onChangeText={(text) => {
                                        const cleaned = text.replace(/[^0-9]/g, '');
                                        setFieldValue('mobile', cleaned);
                                    }}
                                    onBlur={handleBlur('mobile')}
                                    keyboardType={'number-pad'}
                                    maxLength={10}
                                    error={errors.mobile}
                                    touched={touched.mobile}
                                />

                                <InputField
                                    label="Complete Address"
                                    placeholder={loadingLocation ? "Searching..." : "Home/Work/Other Address"}
                                    iconSource={SVG_ICON.Location_Icon(COLORS.GRAY_400)}
                                    value={values.address}
                                    onChangeText={(text) => setFieldValue('address', text.replace(/^\s+/, ''))}
                                    onBlur={handleBlur('address')}
                                    onIconPress={() => handleFindAddress(setFieldValue)}
                                    loading={loadingLocation}
                                    maxLength={150}
                                    error={errors.address}
                                    touched={touched.address}
                                />

                                <TouchableOpacity
                                    onPress={() =>
                                        navigation.navigate('MapAddressPicker', {
                                            targetKey: 'customer_register',
                                            title: 'Pick Your Location',
                                            initialCoordinate:
                                                Array.isArray(values.coordinates) && values.coordinates.length === 2
                                                    ? { latitude: values.coordinates[1], longitude: values.coordinates[0] }
                                                    : null,
                                            initialAddress: values.address,
                                        })
                                    }
                                    style={{ alignSelf: 'flex-end', marginTop: -6, marginBottom: 10, paddingVertical: 4 }}
                                >
                                    <Text style={{ fontSize: 12, color: COLORS.PRIMARY, fontWeight: '600' }}>
                                        Pick Location on Map
                                    </Text>
                                </TouchableOpacity>

                                <InputField
                                    label="Password"
                                    placeholder="••••••"
                                    isPassword
                                    iconSource={SVG_ICON.lock_Icon(COLORS.GRAY_400)}
                                    value={values.password}
                                    onChangeText={(text) => setFieldValue('password', text.replace(/\s+/g, ''))}
                                    onBlur={handleBlur('password')}
                                    maxLength={32}
                                    error={errors.password}
                                    touched={touched.password}
                                />

                                <InputField
                                    label="Confirm Password"
                                    placeholder="••••••"
                                    isPassword
                                    iconSource={SVG_ICON.lock_Icon(COLORS.GRAY_400)}
                                    value={values.confirmPassword}
                                    onChangeText={(text) => setFieldValue('confirmPassword', text.replace(/\s+/g, ''))}
                                    onBlur={handleBlur('confirmPassword')}
                                    maxLength={32}
                                    error={errors.confirmPassword}
                                    touched={touched.confirmPassword}
                                />

                                <GradientButton
                                    title="Sign Up as Customer"
                                    loadingTitle="Creating Account..."
                                    onPress={async () => {
                                        setIsNextLoading(true);
                                        const formErrors = await validateForm();
                                        setIsNextLoading(false);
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
                                    containerStyle={{ marginTop: 20 }}
                                    loading={isRegistering || isNextLoading}
                                    disabled={isRegistering || isNextLoading}
                                    rightIcon={SVG_ICON.arrow_Right(COLORS.WHITE)}
                                />

                                <View style={styles.loginWrapper}>
                                    <Text style={styles.loginText}>Already have an account? </Text>
                                    <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                                        <Text style={styles.loginLink}>Login</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}
                    </Formik>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

export default CustomerRegisterScreen;