import React, { useEffect, useState } from "react";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../../../navigations/types";
import { useIsFocused } from "@react-navigation/native";
import { Alert, KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StatusBar, Text, TouchableOpacity, View, ActivityIndicator } from "react-native";
import styles from "./styles";
import Header from "../../../components/Header";
import { Formik, FormikErrors, FormikHelpers } from "formik";
import { dhobiRegistrationSchema } from "../../../utils/validationSchema";
import InputField from "../../../components/InputField";
import GradientButton from "../../../components/GradientButton";
import COLORS, { FONT_FAMILY_SEMIBOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_EXTRABOLD, cleanMobileNumber } from "../../../utils/constant";
import { SvgXml } from "react-native-svg";
import { SVG_ICON } from "../../../assets/Svg/svgIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Yup from 'yup';
import { getDetailedAddressFromCoordinates, requestAndFetchLocation, openSettings, LocationResult } from "../../../utils/locationHelper";
import { providerService } from "../../../services/providerService";
import { categoryService, Category, Subcategory } from "../../../services/categoryService";
import { showValidationToast } from '../../../utils/toast';
import { useUIStore } from "../../../store/useUIStore";
import ConfirmationModal from "../../../components/ConfirmationModal";

type Service = { category?: string; name: string; price: string };

type FormValues = {
    businessName: string;
    ownerName: string;
    email: string;
    mobile: string;
    password: string;
    address: string;
    serviceArea: string;
    latitude?: number | null;
    longitude?: number | null;
    services: Service[];
    accountHolderName: string;
    accountNumber: string;
    confirmAccountNumber: string;
    ifscCode: string;
    bankName: string;
    accountType: string;
    branchName: string;
};

type DhobiRegistrationScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'DhobiRegistration'>;
};

interface StepObserverProps {
    step: number;
    onEnterStep2: (setFieldValue: (field: string, value: string | number | null) => void) => void;
    setFieldValue: (field: string, value: string | number | null) => void;
}

const StepObserver = ({ step, onEnterStep2, setFieldValue }: StepObserverProps) => {
    useEffect(() => {
        if (step === 2) {
            onEnterStep2(setFieldValue);
        }
    }, [step, onEnterStep2, setFieldValue]);
    return null;
};

const DhobiMapPickerObserver = ({ setFieldValue }: { setFieldValue: (field: string, value: any) => void }) => {
    const mapPickerResult = useUIStore((state) => state.mapPickerResult);
    const clearMapPickerResult = useUIStore((state) => state.clearMapPickerResult);

    useEffect(() => {
        if (mapPickerResult?.targetKey === 'dhobi_register') {
            setFieldValue('address', mapPickerResult.address);
            setFieldValue('serviceArea', mapPickerResult.city || mapPickerResult.address);
            setFieldValue('latitude', mapPickerResult.latitude);
            setFieldValue('longitude', mapPickerResult.longitude);
            clearMapPickerResult();
        }
    }, [mapPickerResult, clearMapPickerResult, setFieldValue]);

    return null;
};
const DhobiRegistrationScreen = ({ navigation }: DhobiRegistrationScreenProps) => {
    const isFocused = useIsFocused();
    const insets = useSafeAreaInsets();
    const [settingsAlertVisible, setSettingsAlertVisible] = useState(false);

    useEffect(() => {
        if (isFocused) {
            StatusBar.setBarStyle('dark-content');
            StatusBar.setBackgroundColor('transparent');
            StatusBar.setTranslucent(true);
        }
    }, [isFocused]);

    const getStepLabel = (step: number) => {
        switch (step) {
            case 1:
                return 'Basic Info';
            case 2:
                return 'Location';
            case 3:
                return 'Services';
            case 4:
                return 'Bank Details';
            default:
                return '';
        }
    };


    const [step, setStep] = useState<number>(1);
    const [locLoading, setLocLoading] = useState(false);
    const [isNextLoading, setIsNextLoading] = useState(false);
    const [categories, setCategories] = useState<Category[]>([]);
    const [subcategoriesMap, setSubcategoriesMap] = useState<Record<string, Subcategory[]>>({});

    const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
    const [isCustomCat, setIsCustomCat] = useState<boolean>(false);
    const [customCatName, setCustomCatName] = useState<string>('');

    const [selectedSubcategory, setSelectedSubcategory] = useState<Subcategory | null>(null);
    const [isCustomSubcat, setIsCustomSubcat] = useState<boolean>(false);
    const [customSubcatName, setCustomSubcatName] = useState<string>('');

    const [itemPrice, setItemPrice] = useState<string>('');
    const [showCatDropdown, setShowCatDropdown] = useState<boolean>(false);
    const [showSubcatDropdown, setShowSubcatDropdown] = useState<boolean>(false);

    useEffect(() => {
        const loadCategories = async () => {
            try {
                const res = await categoryService.getCategories();
                if (res?.data && Array.isArray(res.data)) {
                    setCategories(res.data);
                    for (const cat of res.data) {
                        try {
                            const subRes = await categoryService.getSubcategories(cat._id);
                            if (subRes?.data && Array.isArray(subRes.data)) {
                                setSubcategoriesMap(prev => ({ ...prev, [cat.name.toLowerCase()]: subRes.data }));
                            }
                        } catch (err) {
                            console.log("Fetch subcategories error:", err);
                        }
                    }
                }
            } catch (err) {
                console.error("Load categories error:", err);
            }
        };
        loadCategories();
    }, []);

    const initialValues: FormValues = {
        businessName: '',
        ownerName: '',
        email: '',
        mobile: '',
        password: '',
        address: '',
        serviceArea: '',
        latitude: null,
        longitude: null,
        services: [],
        accountHolderName: '',
        accountNumber: '',
        confirmAccountNumber: '',
        ifscCode: '',
        bankName: '',
        accountType: 'savings',
        branchName: '',
    };

    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleNext = async (
        values: FormValues,
        helpers: FormikHelpers<FormValues>
    ) => {
        const currentSchema = dhobiRegistrationSchema(step);

        try {
            await currentSchema.validate(values, { abortEarly: false });

            if (step === 4) {
                try {
                    setIsSubmitting(true);

                    const pricing: Record<string, number> = {};
                    values.services.forEach(s => {
                        if (s.name) pricing[s.name.toLowerCase()] = parseInt(s.price) || 0;
                    });

                    const payload = {
                        name: values.businessName.trim(),
                        owner: values.ownerName.trim(),
                        email: values.email.trim().toLowerCase(),
                        mobile: cleanMobileNumber(values.mobile),
                        password: values.password,
                        address: values.address.trim(),
                        serviceAreas: values.serviceArea.trim(),
                        commissionRate: 15,
                        location: {
                            type: "Point",
                            coordinates: [values.longitude || 86.2029, values.latitude || 22.8046]
                        },
                        services: values.services.filter(s => s.name && s.price).map(s => ({
                            category: (s as any).category || 'General',
                            name: s.name.trim(),
                            price: Number(s.price) || 0,
                        })),
                        bankDetails: {
                            accountHolderName: values.accountHolderName.trim(),
                            accountNumber: values.accountNumber.trim(),
                            ifscCode: values.ifscCode.trim().toUpperCase(),
                            bankName: values.bankName.trim(),
                            branchName: values.branchName.trim(),
                            accountType: values.accountType,
                        }
                    };

                    const response = await providerService.create(payload);
                    console.log("[DHOBI REGISTER RESPONSE]", response);
                    setIsSubmitting(false);

                    Alert.alert('Verification Required', response.message || 'OTP sent to your mobile number.', [
                        {
                            text: 'Verify OTP',
                            onPress: () => navigation.navigate('VerifyOTP', {
                                registerData: payload,
                                mobile: cleanMobileNumber(values.mobile),
                                email: values.email.trim().toLowerCase(),
                                fromDhobiRegister: true,
                                fromRegister: true
                            })
                        }
                    ]);
                } catch (apiErr: any) {
                    setIsSubmitting(false);
                    const errorMessage = apiErr.response?.data?.message || apiErr.message || 'Registration failed';
                    Alert.alert('Error', errorMessage);
                }
                return;
            }

            setStep(prev => prev + 1);
        } catch (err) {
            if (err instanceof Yup.ValidationError) {
                const formErrors: Partial<Record<keyof FormValues, string>> = {};
                const touchedFields: Partial<Record<keyof FormValues, boolean>> = {};

                err.inner.forEach((e) => {
                    if (e.path) {
                        const key = e.path as keyof FormValues;
                        if (!formErrors[key]) {
                            formErrors[key] = e.message;
                        }
                        touchedFields[key] = true;
                    }
                });

                helpers.setErrors(formErrors as FormikErrors<FormValues>);
                helpers.setTouched(touchedFields as any);

                const firstError = err.inner[0]?.message || 'Please fill all mandatory fields';
                showValidationToast('Required Fields Missing', firstError);
            } else {
                console.error(err);
            }
        }
    };

    const handleBack = () => {
        if (step > 1) setStep(step - 1);
    };

    const handleFindServiceArea = async (
        setFieldValue: FormikHelpers<FormValues>['setFieldValue']
    ) => {
        try {
            setLocLoading(true);
            const result: LocationResult = await requestAndFetchLocation();

            if (result.error) {
                if (result.error === 'PERMISSION_DENIED') {
                    Alert.alert(
                        'Permission Required',
                        'Location access is needed to find your service area automatically. Please grant permission when prompted.',
                        [{ text: 'OK' }]
                    );
                } else if (result.error === 'PERMISSION_BLOCKED') {
                    setSettingsAlertVisible(true);
                } else {
                    Alert.alert('Error', 'Unable to fetch your current location. Please enter it manually.');
                }
                return;
            }

            if (result.coords) {
                const { latitude, longitude } = result.coords;
                const detailed = await getDetailedAddressFromCoordinates(latitude, longitude);

                setFieldValue('serviceArea', detailed.city && !detailed.displayName.toLowerCase().startsWith(detailed.city.toLowerCase()) ? `${detailed.city}, ${detailed.displayName}` : detailed.displayName);
                setFieldValue('address', detailed.city && !detailed.displayName.toLowerCase().startsWith(detailed.city.toLowerCase()) ? `${detailed.city}, ${detailed.displayName}` : detailed.displayName);
                setFieldValue('latitude', latitude);
                setFieldValue('longitude', longitude);
            }
        } catch (error) {
            console.error('Location error:', error);
            Alert.alert('Error', 'Something went wrong while fetching location.');
        } finally {
            setLocLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={{ height: Platform.OS === 'android' ? insets.top : 0, backgroundColor: COLORS.HEADER_BG }} />

            <Header
                title="Dhobi Registration"
                subtitle=""
                isLeftIcon
                isRightIcon
                leftIconSource={require('../../../assets/icons/stars_.png')}
                rightIconSource={require('../../../assets/icons/stars_.png')}
                textStyle={{ color: COLORS.PURPLE_ELECTRIC, paddingHorizontal: 5 }}
                viewStyle={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}
                isGradientText
            />

            <View style={styles.progressWrapper}>
                <View style={styles.progressRow}>
                    {[1, 2, 3, 4].map((item) => (
                        <View key={item} style={styles.progressstepContainer}>
                            <View
                                style={[
                                    styles.circle,
                                    step >= item
                                        ? { backgroundColor: COLORS.PRIMARY }
                                        : { backgroundColor: COLORS.GRAY_200 },
                                ]}
                            >
                                {step > item ? (

                                    <SvgXml xml={SVG_ICON.Check_Circle(COLORS.WHITE)} width={20} height={20} />

                                ) : (
                                    <Text
                                        style={[
                                            styles.circleText,
                                            step >= item ? { color: COLORS.WHITE } : { color: COLORS.GRAY_500 },
                                        ]}
                                    >
                                        {item}
                                    </Text>
                                )}
                            </View>
                            <Text
                                style={[
                                    styles.stepLabel,
                                    step === item
                                        ? { color: COLORS.BLACK, fontFamily: FONT_FAMILY_SEMIBOLD }
                                        : { color: COLORS.GRAY_500 },
                                ]}
                            >
                                {getStepLabel(item)}
                            </Text>
                        </View>
                    ))}
                </View>

                <View style={styles.bottomBarContainer}>
                    <View
                        style={[
                            styles.bottomBarFill,
                            { width: `${(step - 1) * 33.33}%`, backgroundColor: COLORS.PRIMARY },
                        ]}
                    />
                </View>
            </View>

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 20 : 0}
            >
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 30, 40) }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <Formik
                        initialValues={initialValues}
                        validationSchema={dhobiRegistrationSchema(step)}
                        onSubmit={handleNext}
                    >
                        {({ values, handleSubmit, errors, touched, setFieldValue, handleBlur, validateForm, setTouched }) => {
                            const handleNextPress = async () => {
                                setIsNextLoading(true);
                                const formErrors = await validateForm();
                                setIsNextLoading(false);

                                if (Object.keys(formErrors).length > 0) {
                                    const touchedFields: Record<string, boolean> = {};
                                    Object.keys(formErrors).forEach((key) => {
                                        touchedFields[key] = true;
                                    });
                                    setTouched(touchedFields as any);

                                    const firstError = Object.values(formErrors)[0];
                                    showValidationToast(
                                        'Required Fields Missing',
                                        typeof firstError === 'string' ? firstError : 'Please fill all mandatory fields'
                                    );
                                    return;
                                }

                                handleSubmit();
                            };

                            return (
                                <View>
                                    <DhobiMapPickerObserver setFieldValue={setFieldValue} />
                                    <StepObserver
                                        step={step}
                                        setFieldValue={setFieldValue}
                                        onEnterStep2={() => {
                                            if (!values.serviceArea) {
                                                handleFindServiceArea(setFieldValue);
                                            }
                                        }}
                                    />
                                    {step === 1 && (
                                        <View style={styles.stepContainer}>
                                            <Text style={styles.stepTitle}>Basic Information</Text>
                                            <Text style={styles.stepSubtitle}>Tell us about your laundry business</Text>

                                            <InputField
                                                label="Business Name"
                                                placeholder="e.g., Clean & Fresh Laundry"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.businessName}
                                                onChangeText={(text) => setFieldValue('businessName', text.replace(/^\s+/, ''))}
                                                onBlur={handleBlur('businessName')}
                                                keyboardType={'name-phone-pad'}
                                                maxLength={60}
                                                error={errors.businessName}
                                                touched={touched.businessName}
                                            />

                                            <InputField
                                                label="Owner Name"
                                                placeholder="Owner's full name"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.ownerName}
                                                onChangeText={(text) => {
                                                    const cleaned = text.replace(/[^a-zA-Z\s]/g, '').replace(/^\s+/, '').replace(/\s+/g, ' ');
                                                    setFieldValue('ownerName', cleaned);
                                                }}
                                                onBlur={handleBlur('ownerName')}
                                                keyboardType={'name-phone-pad'}
                                                maxLength={50}
                                                error={errors.ownerName}
                                                touched={touched.ownerName}
                                            />

                                            <InputField
                                                label="Email Address"
                                                placeholder="your@email.com"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.email}
                                                onChangeText={(text) => setFieldValue('email', text.replace(/\s+/g, ''))}
                                                onBlur={handleBlur('email')}
                                                keyboardType={'email-address'}
                                                maxLength={80}
                                                error={errors.email}
                                                touched={touched.email}
                                            />

                                            <InputField
                                                label="Mobile Number"
                                                placeholder="10-digit mobile number"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.mobile}
                                                maxLength={10}
                                                onChangeText={(text) => {
                                                    const cleaned = text.replace(/[^0-9]/g, '');
                                                    setFieldValue('mobile', cleaned);
                                                }}
                                                onBlur={handleBlur('mobile')}
                                                keyboardType={'number-pad'}
                                                error={errors.mobile}
                                                touched={touched.mobile}
                                            />

                                            <InputField
                                                label="Password"
                                                placeholderTextColor={COLORS.DarkGray}
                                                placeholder="******"
                                                value={values.password}
                                                isPassword
                                                onChangeText={(text) => setFieldValue('password', text.replace(/\s+/g, ''))}
                                                onBlur={handleBlur('password')}
                                                keyboardType={'default'}
                                                maxLength={32}
                                                error={errors.password}
                                                touched={touched.password}
                                            />

                                            <InputField
                                                label="Business Address"
                                                placeholderTextColor={COLORS.DarkGray}
                                                placeholder="Full address here"
                                                value={values.address}
                                                onChangeText={(text) => setFieldValue('address', text.replace(/^\s+/, ''))}
                                                onBlur={handleBlur('address')}
                                                keyboardType={'default'}
                                                maxLength={150}
                                                error={errors.address}
                                                touched={touched.address}
                                            />
                                        </View>
                                    )}

                                    {step === 2 && (
                                        <View style={styles.stepContainer}>
                                            <Text style={styles.stepTitle}>Location & Service Area</Text>
                                            <Text style={styles.stepSubtitle}>Define your service coverage area</Text>

                                            <InputField
                                                label="Service Areas"
                                                placeholderTextColor={COLORS.DarkGray}
                                                placeholder={locLoading ? 'Fetching address...' : 'Your service coverage area'}
                                                value={values.serviceArea}
                                                onChangeText={(text) => setFieldValue('serviceArea', text.replace(/^\s+/, ''))}
                                                onBlur={handleBlur('serviceArea')}
                                                iconSource={SVG_ICON.Location_Icon(COLORS.DarkGray)}
                                                keyboardType={'default'}
                                                onIconPress={() => handleFindServiceArea(setFieldValue)}
                                                loading={locLoading}
                                                maxLength={150}
                                                error={errors.serviceArea}
                                                touched={touched.serviceArea}
                                            />

                                            <TouchableOpacity
                                                style={[styles.addBtn, { width: '100%', backgroundColor: COLORS.PURPLE_50, borderWidth: 1, borderColor: COLORS.PURPLE_200 }]}
                                                onPress={() => handleFindServiceArea(setFieldValue)}
                                                disabled={locLoading}
                                            >
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={18} height={18} style={{ marginRight: 8 }} />
                                                    <Text style={[styles.addBtnText, { color: COLORS.PURPLE_600, fontFamily: FONT_FAMILY_SEMIBOLD }]}>
                                                        {locLoading ? 'Detecting Location...' : 'Use My Current Location'}
                                                    </Text>
                                                </View>
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                style={[styles.addBtn, { width: '100%', backgroundColor: COLORS.INDIGO_50, borderWidth: 1, borderColor: COLORS.INDIGO_200, marginTop: 10 }]}
                                                onPress={() =>
                                                    navigation.navigate('MapAddressPicker', {
                                                        targetKey: 'dhobi_register',
                                                        title: 'Pick Shop Location',
                                                        initialCoordinate:
                                                            typeof values.latitude === 'number' && typeof values.longitude === 'number'
                                                                ? { latitude: values.latitude, longitude: values.longitude }
                                                                : null,
                                                        initialAddress: values.address || values.serviceArea,
                                                    })
                                                }
                                            >
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <SvgXml xml={SVG_ICON.Location_Icon(COLORS.INDIGO_600)} width={18} height={18} style={{ marginRight: 8 }} />
                                                    <Text style={[styles.addBtnText, { color: COLORS.INDIGO_600, fontFamily: FONT_FAMILY_SEMIBOLD }]}>
                                                        Pick Shop Location on Google Map
                                                    </Text>
                                                </View>
                                            </TouchableOpacity>

                                            <View style={styles.privacyBox}>

                                                <SvgXml xml={SVG_ICON.secure_Icon(COLORS.BLUE_VIBRANT)} width={20} height={20} style={{
                                                    marginRight: 4,
                                                    marginTop: 2,
                                                }} />

                                                <View style={styles.privacyTextWrapper}>
                                                    <Text style={styles.privacyTitle}>Privacy & Security</Text>
                                                    <Text style={styles.privacyText}>
                                                        We use your location to connect you with nearby customers. Your exact
                                                        location is kept private and only used for service matching.
                                                    </Text>
                                                </View>
                                            </View>


                                        </View>
                                    )}

                                    {step === 3 && (
                                        <View style={styles.stepContainer}>
                                            <Text style={styles.stepTitle}>Services & Pricing</Text>
                                            <Text style={styles.stepSubtitle}>Set up your service offerings and rates</Text>

                                            <Text style={{ fontSize: 14, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.BLACK, marginBottom: 10 }}>
                                                Services Offered <Text style={{ color: COLORS.RED }}>*</Text>
                                            </Text>

                                            <View style={{
                                                backgroundColor: COLORS.GRAY_25,
                                                borderRadius: 16,
                                                padding: 16,
                                                marginBottom: 20,
                                                borderWidth: 1,
                                                borderColor: COLORS.GRAY_200,
                                            }}>
                                                <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_700, marginBottom: 6 }}>
                                                    Category
                                                </Text>
                                                <TouchableOpacity
                                                    style={{
                                                        backgroundColor: COLORS.WHITE,
                                                        borderRadius: 10,
                                                        paddingHorizontal: 14,
                                                        paddingVertical: 12,
                                                        borderWidth: 1,
                                                        borderColor: COLORS.GRAY_300,
                                                        flexDirection: 'row',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        marginBottom: isCustomCat ? 8 : 14,
                                                    }}
                                                    onPress={() => {
                                                        setShowCatDropdown(!showCatDropdown);
                                                        setShowSubcatDropdown(false);
                                                    }}
                                                >
                                                    <Text style={{
                                                        fontSize: 14,
                                                        fontFamily: FONT_FAMILY_MEDIUM,
                                                        color: isCustomCat ? COLORS.PURPLE_600 : (selectedCategory ? COLORS.BLACK : COLORS.GRAY_400),
                                                    }}>
                                                        {isCustomCat ? '+ Add new category' : (selectedCategory ? selectedCategory.name : 'Select a category')}
                                                    </Text>
                                                    <SvgXml
                                                        xml={SVG_ICON.arrow_Right(COLORS.GRAY_500)}
                                                        width={14}
                                                        height={14}
                                                        style={{ transform: [{ rotate: showCatDropdown ? '270deg' : '90deg' }] }}
                                                    />
                                                </TouchableOpacity>

                                                {isCustomCat && (
                                                    <View style={{ marginBottom: 14 }}>
                                                        <InputField
                                                            label=""
                                                            placeholderTextColor={COLORS.GRAY_400}
                                                            placeholder="e.g. Ironing, Dry Cleaning"
                                                            value={customCatName}
                                                            onChangeText={(text) => setCustomCatName(text)}
                                                        />
                                                    </View>
                                                )}

                                                {showCatDropdown && (
                                                    <View style={{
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
                                                    }}>
                                                        {categories.map((cat) => (
                                                            <TouchableOpacity
                                                                key={cat._id}
                                                                style={{
                                                                    paddingHorizontal: 14,
                                                                    paddingVertical: 12,
                                                                    borderBottomWidth: 1,
                                                                    borderBottomColor: COLORS.GRAY_100,
                                                                    backgroundColor: !isCustomCat && selectedCategory?._id === cat._id ? COLORS.PURPLE_100 : COLORS.WHITE,
                                                                }}
                                                                onPress={async () => {
                                                                    setSelectedCategory(cat);
                                                                    setIsCustomCat(false);
                                                                    setCustomCatName('');
                                                                    setSelectedSubcategory(null);
                                                                    setIsCustomSubcat(false);
                                                                    setCustomSubcatName('');
                                                                    setShowCatDropdown(false);

                                                                    try {
                                                                        const subRes = await categoryService.getSubcategories(cat._id);
                                                                        if (subRes?.data && Array.isArray(subRes.data)) {
                                                                            setSubcategoriesMap(prev => ({ ...prev, [cat.name.toLowerCase()]: subRes.data }));
                                                                        }
                                                                    } catch (err) {
                                                                        console.error("Fetch subcategories error:", err);
                                                                    }
                                                                }}
                                                            >
                                                                <Text style={{
                                                                    fontSize: 14,
                                                                    fontFamily: !isCustomCat && selectedCategory?._id === cat._id ? FONT_FAMILY_SEMIBOLD : FONT_FAMILY_MEDIUM,
                                                                    color: !isCustomCat && selectedCategory?._id === cat._id ? COLORS.PURPLE_600 : COLORS.BLACK,
                                                                }}>
                                                                    {cat.name}
                                                                </Text>
                                                            </TouchableOpacity>
                                                        ))}

                                                        <TouchableOpacity
                                                            style={{
                                                                paddingHorizontal: 14,
                                                                paddingVertical: 12,
                                                                backgroundColor: isCustomCat ? COLORS.PURPLE_100 : COLORS.PURPLE_50,
                                                            }}
                                                            onPress={() => {
                                                                setIsCustomCat(true);
                                                                setSelectedCategory({ _id: 'custom', name: '+ Add new category' });
                                                                setSelectedSubcategory(null);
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
                                                    </View>
                                                )}

                                                <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_700, marginBottom: 6 }}>
                                                    Subcategory
                                                </Text>
                                                <TouchableOpacity
                                                    style={{
                                                        backgroundColor: COLORS.WHITE,
                                                        borderRadius: 10,
                                                        paddingHorizontal: 14,
                                                        paddingVertical: 12,
                                                        borderWidth: 1,
                                                        borderColor: COLORS.GRAY_300,
                                                        flexDirection: 'row',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                        marginBottom: isCustomSubcat ? 8 : 14,
                                                    }}
                                                    onPress={() => {
                                                        if (!selectedCategory && !isCustomCat) {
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
                                                        color: isCustomSubcat ? COLORS.PURPLE_600 : (selectedSubcategory ? COLORS.BLACK : COLORS.GRAY_400),
                                                    }}>
                                                        {!selectedCategory && !isCustomCat
                                                            ? 'Choose a category first'
                                                            : isCustomSubcat
                                                                ? '+ Add new subcategory'
                                                                : selectedSubcategory
                                                                    ? selectedSubcategory.name
                                                                    : 'Select a subcategory'}
                                                    </Text>
                                                    <SvgXml
                                                        xml={SVG_ICON.arrow_Right(COLORS.GRAY_500)}
                                                        width={14}
                                                        height={14}
                                                        style={{ transform: [{ rotate: showSubcatDropdown ? '270deg' : '90deg' }] }}
                                                    />
                                                </TouchableOpacity>

                                                {isCustomSubcat && (
                                                    <View style={{ marginBottom: 14 }}>
                                                        <InputField
                                                            label=""
                                                            placeholderTextColor={COLORS.GRAY_400}
                                                            placeholder="e.g. Shirt, Pant, Saree"
                                                            value={customSubcatName}
                                                            onChangeText={(text) => setCustomSubcatName(text)}
                                                        />
                                                    </View>
                                                )}

                                                {showSubcatDropdown && (selectedCategory || isCustomCat) && (
                                                    <View style={{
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
                                                    }}>
                                                        {selectedCategory && !isCustomCat && (subcategoriesMap[selectedCategory.name.toLowerCase()] || []).map((subcat) => (
                                                            <TouchableOpacity
                                                                key={subcat._id}
                                                                style={{
                                                                    paddingHorizontal: 14,
                                                                    paddingVertical: 12,
                                                                    borderBottomWidth: 1,
                                                                    borderBottomColor: COLORS.GRAY_100,
                                                                    backgroundColor: !isCustomSubcat && selectedSubcategory?._id === subcat._id ? COLORS.BLUE_50 : COLORS.WHITE,
                                                                }}
                                                                onPress={() => {
                                                                    setSelectedSubcategory(subcat);
                                                                    setIsCustomSubcat(false);
                                                                    setCustomSubcatName('');
                                                                    setShowSubcatDropdown(false);
                                                                }}
                                                            >
                                                                <Text style={{
                                                                    fontSize: 14,
                                                                    fontFamily: !isCustomSubcat && selectedSubcategory?._id === subcat._id ? FONT_FAMILY_SEMIBOLD : FONT_FAMILY_MEDIUM,
                                                                    color: !isCustomSubcat && selectedSubcategory?._id === subcat._id ? COLORS.BLUE_700 : COLORS.BLACK,
                                                                }}>
                                                                    {subcat.name}
                                                                </Text>
                                                            </TouchableOpacity>
                                                        ))}

                                                        <TouchableOpacity
                                                            style={{
                                                                paddingHorizontal: 14,
                                                                paddingVertical: 12,
                                                                backgroundColor: isCustomSubcat ? COLORS.BLUE_50 : COLORS.SCREEN_BG,
                                                            }}
                                                            onPress={() => {
                                                                setIsCustomSubcat(true);
                                                                setSelectedSubcategory({ _id: 'custom', name: '+ Add new subcategory', category: '' });
                                                                setShowSubcatDropdown(false);
                                                            }}
                                                        >
                                                            <Text style={{
                                                                fontSize: 14,
                                                                fontFamily: FONT_FAMILY_SEMIBOLD,
                                                                color: COLORS.BLUE_700,
                                                            }}>
                                                                + Add new subcategory
                                                            </Text>
                                                        </TouchableOpacity>
                                                    </View>
                                                )}

                                                <Text style={{ fontSize: 13, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.GRAY_700, marginBottom: 6 }}>
                                                    Price (₹)
                                                </Text>
                                                <InputField
                                                    label=""
                                                    placeholderTextColor={COLORS.GRAY_400}
                                                    placeholder="e.g. 80"
                                                    value={itemPrice}
                                                    onChangeText={(text) => {
                                                        const cleaned = text.replace(/[^0-9.]/g, '');
                                                        setItemPrice(cleaned);
                                                    }}
                                                    keyboardType="numeric"
                                                />

                                                <TouchableOpacity
                                                    style={{
                                                        backgroundColor: COLORS.VIOLET_500,
                                                        borderRadius: 12,
                                                        paddingVertical: 14,
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        marginTop: 10,
                                                        elevation: 3,
                                                        shadowColor: COLORS.VIOLET_500,
                                                        shadowOffset: { width: 0, height: 4 },
                                                        shadowOpacity: 0.3,
                                                        shadowRadius: 6,
                                                    }}
                                                    onPress={() => {
                                                        const finalCategoryName = isCustomCat ? customCatName.trim() : (selectedCategory ? selectedCategory.name : '');
                                                        const finalSubcatName = isCustomSubcat ? customSubcatName.trim() : (selectedSubcategory ? selectedSubcategory.name : '');

                                                        if (!finalCategoryName) {
                                                            Alert.alert("Required", "Please select or enter a category name.");
                                                            return;
                                                        }
                                                        if (!finalSubcatName) {
                                                            Alert.alert("Required", "Please select or enter a subcategory name.");
                                                            return;
                                                        }
                                                        if (!itemPrice || isNaN(Number(itemPrice))) {
                                                            Alert.alert("Required", "Please enter a valid numeric price.");
                                                            return;
                                                        }

                                                        const newService = {
                                                            category: finalCategoryName,
                                                            name: finalSubcatName,
                                                            price: itemPrice,
                                                        };

                                                        const currentServices = values.services.filter(s => s.name && s.price);
                                                        setFieldValue('services', [...currentServices, newService]);

                                                        setSelectedCategory(null);
                                                        setIsCustomCat(false);
                                                        setCustomCatName('');
                                                        setSelectedSubcategory(null);
                                                        setIsCustomSubcat(false);
                                                        setCustomSubcatName('');
                                                        setItemPrice('');
                                                        setShowCatDropdown(false);
                                                        setShowSubcatDropdown(false);
                                                    }}
                                                >
                                                    <Text style={{
                                                        color: COLORS.WHITE,
                                                        fontFamily: FONT_FAMILY_SEMIBOLD,
                                                        fontSize: 15,
                                                    }}>
                                                        Add Service
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>

                                            {values.services.filter(s => s.name && s.price).length > 0 && (
                                                <View style={{ marginTop: 8 }}>
                                                    <Text style={{ fontSize: 14, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.BLACK, marginBottom: 10 }}>
                                                        Added Services ({values.services.filter(s => s.name && s.price).length})
                                                    </Text>
                                                    {values.services.filter(s => s.name && s.price).map((service, idx) => (
                                                        <View key={idx} style={{
                                                            backgroundColor: COLORS.WHITE,
                                                            borderRadius: 14,
                                                            padding: 14,
                                                            marginBottom: 10,
                                                            flexDirection: 'row',
                                                            justifyContent: 'space-between',
                                                            alignItems: 'center',
                                                            borderWidth: 1,
                                                            borderColor: COLORS.GRAY_200,
                                                        }}>
                                                            <View style={{ flex: 1 }}>
                                                                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                                                    <Text style={{ fontSize: 15, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.BLACK, marginRight: 8 }}>
                                                                        {service.name}
                                                                    </Text>
                                                                    <View style={{
                                                                        backgroundColor: COLORS.PURPLE_100,
                                                                        paddingHorizontal: 8,
                                                                        paddingVertical: 2,
                                                                        borderRadius: 10,
                                                                    }}>
                                                                        <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_SEMIBOLD, color: COLORS.PURPLE_700 }}>
                                                                            {service.category || 'General'}
                                                                        </Text>
                                                                    </View>
                                                                </View>
                                                                <Text style={{ fontSize: 14, fontFamily: FONT_FAMILY_EXTRABOLD, color: COLORS.PURPLE_600 }}>
                                                                    ₹{service.price}
                                                                </Text>
                                                            </View>
                                                            <TouchableOpacity
                                                                onPress={() => {
                                                                    const newServices = values.services.filter((_, i) => i !== idx);
                                                                    setFieldValue('services', newServices);
                                                                }}
                                                                style={{ padding: 6 }}
                                                            >
                                                                <Text style={{ fontSize: 12, color: COLORS.RED, fontFamily: FONT_FAMILY_SEMIBOLD }}>Remove</Text>
                                                            </TouchableOpacity>
                                                        </View>
                                                    ))}
                                                </View>
                                            )}
                                            {touched.services && errors.services && typeof errors.services === 'string' && (
                                                <Text style={styles.error}>{errors.services}</Text>
                                            )}
                                        </View>
                                    )}

                                    {step === 4 && (
                                        <View style={styles.stepContainer}>
                                            <Text style={styles.stepTitle}>Bank Details</Text>
                                            <Text style={styles.stepSubtitle}>Enter your bank account details for payments</Text>

                                            <InputField
                                                label="Account Holder Name *"
                                                placeholder="Name as on bank account"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.accountHolderName}
                                                onChangeText={(text) => {
                                                    const cleaned = text.replace(/[^a-zA-Z\s]/g, '').replace(/^\s+/, '').replace(/\s+/g, ' ');
                                                    setFieldValue('accountHolderName', cleaned);
                                                }}
                                                onBlur={handleBlur('accountHolderName')}
                                                maxLength={50}
                                                error={errors.accountHolderName}
                                                touched={touched.accountHolderName}
                                            />

                                            <InputField
                                                label="Bank Name *"
                                                placeholder="e.g., State Bank of India"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.bankName}
                                                onChangeText={(text) => setFieldValue('bankName', text.replace(/^\s+/, ''))}
                                                onBlur={handleBlur('bankName')}
                                                maxLength={50}
                                                error={errors.bankName}
                                                touched={touched.bankName}
                                            />

                                            <InputField
                                                label="Account Number *"
                                                placeholder="Enter account number"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.accountNumber}
                                                onChangeText={(text) => {
                                                    const cleaned = text.replace(/[^0-9]/g, '');
                                                    setFieldValue('accountNumber', cleaned);
                                                }}
                                                onBlur={handleBlur('accountNumber')}
                                                keyboardType="numeric"
                                                maxLength={18}
                                                isPassword
                                                error={errors.accountNumber}
                                                touched={touched.accountNumber}
                                            />

                                            <InputField
                                                label="Confirm Account Number *"
                                                placeholder="Re-enter account number"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.confirmAccountNumber}
                                                onChangeText={(text) => {
                                                    const cleaned = text.replace(/[^0-9]/g, '');
                                                    setFieldValue('confirmAccountNumber', cleaned);
                                                }}
                                                onBlur={handleBlur('confirmAccountNumber')}
                                                keyboardType="numeric"
                                                maxLength={18}
                                                isPassword
                                                error={errors.confirmAccountNumber}
                                                touched={touched.confirmAccountNumber}
                                            />

                                            <InputField
                                                label="IFSC Code *"
                                                placeholder="e.g., SBIN0001234"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.ifscCode}
                                                onChangeText={(text) => {
                                                    const cleaned = text.replace(/[^a-zA-Z0-9]/g, '');
                                                    setFieldValue('ifscCode', cleaned.toUpperCase());
                                                }}
                                                onBlur={handleBlur('ifscCode')}
                                                autoCapitalize="characters"
                                                maxLength={11}
                                                error={errors.ifscCode}
                                                touched={touched.ifscCode}
                                            />

                                            <InputField
                                                label="Branch Name *"
                                                placeholder="e.g., Indore Main Branch"
                                                placeholderTextColor={COLORS.DarkGray}
                                                value={values.branchName}
                                                onChangeText={(text) => {
                                                    const cleaned = text.replace(/[^a-zA-Z0-9\s]/g, '').replace(/^\s+/, '');
                                                    setFieldValue('branchName', cleaned);
                                                }}
                                                onBlur={handleBlur('branchName')}
                                                maxLength={50}
                                                error={errors.branchName}
                                                touched={touched.branchName}
                                            />

                                            <Text style={styles.accountTypeLabel}>Account Type *</Text>
                                            <View style={styles.accountTypeContainer}>
                                                <TouchableOpacity
                                                    style={[
                                                        styles.accountTypeButton,
                                                        values.accountType === 'savings'
                                                            ? styles.accountTypeButtonActive
                                                            : styles.accountTypeButtonInactive,
                                                    ]}
                                                    onPress={() => setFieldValue('accountType', 'savings')}
                                                    activeOpacity={0.8}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.accountTypeBtnText,
                                                            values.accountType === 'savings'
                                                                ? styles.accountTypeBtnTextActive
                                                                : styles.accountTypeBtnTextInactive,
                                                        ]}
                                                    >
                                                        Savings
                                                    </Text>
                                                </TouchableOpacity>

                                                <TouchableOpacity
                                                    style={[
                                                        styles.accountTypeButton,
                                                        values.accountType === 'current'
                                                            ? styles.accountTypeButtonActive
                                                            : styles.accountTypeButtonInactive,
                                                    ]}
                                                    onPress={() => setFieldValue('accountType', 'current')}
                                                    activeOpacity={0.8}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.accountTypeBtnText,
                                                            values.accountType === 'current'
                                                                ? styles.accountTypeBtnTextActive
                                                                : styles.accountTypeBtnTextInactive,
                                                        ]}
                                                    >
                                                        Current
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>
                                            {touched.accountType && errors.accountType && (
                                                <Text style={styles.error}>{errors.accountType}</Text>
                                            )}
                                        </View>
                                    )}


                                    <View style={[styles.buttonGroup, { marginBottom: Math.max(insets.bottom + 12, 20) }]}>
                                        {step > 1 ? (
                                            <TouchableOpacity onPress={handleBack} style={styles.backBtn} disabled={isSubmitting || isNextLoading}>

                                                <SvgXml xml={SVG_ICON.arrow_back(COLORS.BLACK)} width={20} height={20}
                                                />
                                                <Text style={styles.backText}> Back</Text>
                                            </TouchableOpacity>
                                        ) : (
                                            <View style={{ flex: 1 }} />
                                        )}

                                        {step === 4 ? (
                                            <TouchableOpacity
                                                onPress={handleNextPress}
                                                style={styles.submitBtn}
                                                disabled={isSubmitting || isNextLoading}
                                            >
                                                {isSubmitting || isNextLoading ? (
                                                    <ActivityIndicator color={COLORS.WHITE} />
                                                ) : (
                                                    <>
                                                        <SvgXml xml={SVG_ICON.secure_Icon(COLORS.WHITE)} width={20} height={20} />
                                                        <Text style={styles.submitBtnText}>Submit Registration</Text>
                                                    </>
                                                )}
                                            </TouchableOpacity>
                                        ) : (
                                            <GradientButton
                                                title="Next Step"
                                                onPress={handleNextPress}
                                                type="filled"
                                                loading={isNextLoading}
                                                disabled={isNextLoading}
                                                iconStyle={{ tintColor: COLORS.WHITE }}
                                                textStyle={{}}
                                                containerStyle={{}}
                                                rightIcon={SVG_ICON.arrow_Right(COLORS.WHITE)}
                                            />
                                        )}
                                    </View>


                                </View>
                            );
                        }}
                    </Formik>
                </ScrollView>
            </KeyboardAvoidingView>

            <ConfirmationModal
                visible={settingsAlertVisible}
                title="Permission Blocked"
                message="Location permission has been permanently denied. Please enable it in the app settings to detect your location automatically."
                confirmText="Open Settings"
                cancelText="Cancel"
                variant="warning"
                onConfirm={() => {
                    setSettingsAlertVisible(false);
                    openSettings();
                }}
                onCancel={() => setSettingsAlertVisible(false)}
            />
        </SafeAreaView>
    );
};

export default DhobiRegistrationScreen;
