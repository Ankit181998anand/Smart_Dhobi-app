
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SplashScreen from '../screens/splashScreen/splashScreen';
import ChooseRoleScreen from '../screens/chooseRoleScreen/chooseRoleScreen';
import CustomerRegisterScreen from '../screens/auth/register/customerRegister';
import LoginScreen from '../screens/auth/login/loginScreen';
import DhobiRegistrationScreen from '../screens/auth/register/dhobiRegistrationScreen';
import { RootStackParamList } from './types';
import BottomTabNavigator from './BottomTabNavigator';
import OrderDetailsScreen from '../screens/core/orders/orderDetailsScreen';
import ProviderDetailScreen from '../screens/core/dashboard/providerDetailScreen';
import AllVendorsScreen from '../screens/core/dashboard/allVendorsScreen';
import CheckoutScreen from '../screens/core/orders/checkoutScreen';
import ManageServicesScreen from '../screens/core/profile/manageServicesScreen';
import EditProfileScreen from '../screens/core/profile/editProfileScreen';
import AddressListScreen from '../screens/core/profile/addressListScreen';
import ChangePasswordScreen from '../screens/core/profile/ChangePasswordScreen';
import PrivacyPolicyScreen from '../screens/core/profile/privacyPolicyScreen';
import TermsOfServiceScreen from '../screens/core/profile/termsOfServiceScreen';
import ContactUsScreen from '../screens/core/profile/contactUsScreen';
import NotificationScreen from '../screens/core/notification/notificationScreen';

import VerifyOTPScreen from '../screens/auth/verifyOtp/verifyOtpScreen';
import ForgotPasswordScreen from '../screens/auth/forgotPassword/forgotPasswordScreen';
import ResetPasswordScreen from '../screens/auth/resetPassword/resetPasswordScreen';

import RiderScheduleScreen from '../screens/core/rider/riderScheduleScreen';
import RiderDocumentsScreen from '../screens/core/rider/riderDocumentsScreen';
import RiderOrderHistoryScreen from '../screens/core/rider/riderOrderHistoryScreen';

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
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} />
      <Stack.Screen name="ContactUs" component={ContactUsScreen} />
      <Stack.Screen name="Notification" component={NotificationScreen} />
      <Stack.Screen name="RiderSchedule" component={RiderScheduleScreen} />
      <Stack.Screen name="RiderDocuments" component={RiderDocumentsScreen} />
      <Stack.Screen name="RiderOrderHistory" component={RiderOrderHistoryScreen} />
    </Stack.Navigator>
  );
};

export default StackNavigator;
