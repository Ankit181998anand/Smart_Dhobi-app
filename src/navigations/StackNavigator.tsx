
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from './types';
import BottomTabNavigator from './BottomTabNavigator';

// Splash & Role
import SplashScreen from '../screens/splashScreen';
import ChooseRoleScreen from '../screens/chooseRoleScreen';

// Auth Screens
import {
  LoginScreen,
  CustomerRegisterScreen,
  DhobiRegistrationScreen,
  VerifyOTPScreen,
  ForgotPasswordScreen,
  ResetPasswordScreen,
} from '../screens/auth';

// Core Screens
import { OrderDetailsScreen, CheckoutScreen, RefundHistoryScreen } from '../screens/core/orders';
import { AllVendorsScreen, ProviderDetailScreen } from '../screens/core/dashboard';
import {
  ManageServicesScreen,
  EditProfileScreen,
  AddressListScreen,
  ChangePasswordScreen,
  DeleteAccountScreen,
  PrivacyPolicyScreen,
  TermsOfServiceScreen,
  ContactUsScreen,
} from '../screens/core/profile';
import {
  RiderScheduleScreen,
  RiderDocumentsScreen,
  RiderOrderHistoryScreen,
} from '../screens/core/rider';
import NotificationScreen from '../screens/core/notification';
import MapAddressPickerScreen from '../screens/core/location/MapAddressPickerScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const StackNavigator = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="ChooseRole" component={ChooseRoleScreen} />
      <Stack.Screen name="CustomerRegister" component={CustomerRegisterScreen} />
      <Stack.Screen name="DhobiRegistration" component={DhobiRegistrationScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="VerifyOTP" component={VerifyOTPScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />

      <Stack.Screen name="MainTabs" component={BottomTabNavigator} />
      <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
      <Stack.Screen name="ProviderDetail" component={ProviderDetailScreen} />
      <Stack.Screen name="AllVendors" component={AllVendorsScreen} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} />
      <Stack.Screen name="ManageServices" component={ManageServicesScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="AddressList" component={AddressListScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} />
      <Stack.Screen name="ContactUs" component={ContactUsScreen} />
      <Stack.Screen name="Notification" component={NotificationScreen} />
      <Stack.Screen name="RiderSchedule" component={RiderScheduleScreen} />
      <Stack.Screen name="RiderDocuments" component={RiderDocumentsScreen} />
      <Stack.Screen name="RiderOrderHistory" component={RiderOrderHistoryScreen} />
      <Stack.Screen name="RefundHistory" component={RefundHistoryScreen} />
      <Stack.Screen name="MapAddressPicker" component={MapAddressPickerScreen} />
    </Stack.Navigator>
  );
};

export default StackNavigator;
