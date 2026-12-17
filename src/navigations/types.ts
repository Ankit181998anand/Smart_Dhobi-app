import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { RouteProp, NavigatorScreenParams, CompositeNavigationProp } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Order, OrderItem } from "../types";

export type RootStackParamList = {
    Splash: undefined;
    ChooseRole: undefined;
    CustomerRegister: undefined;
    DhobiRegistration: undefined;
    Login: undefined;
    VerifyOTP: { mobile?: string; email?: string; fromRegister?: boolean; fromDhobiRegister?: boolean; registerData?: any };
    ForgotPassword: undefined;
    ResetPassword: { mobile?: string; email?: string; otp: string };
    MainTabs: NavigatorScreenParams<MainTabParamList> & { type: 'dhobi' | 'customer' | 'rider' };
    OrderDetails: { orderId: string; initialOrder?: Order; initialTaskType?: 'pickup' | 'delivery' };
    ProviderDetail: { providerId: string };
    AllVendors: undefined;
    Checkout: { providerId: string; items: OrderItem[]; selectedAddress?: string; selectedSavedAddress?: any };
    ManageServices: undefined;
    EditProfile: undefined;
    AddressList: { fromCheckout?: boolean; providerId?: string; items?: OrderItem[] };
    ChangePassword: undefined;
    DeleteAccount: undefined;
    PrivacyPolicy: undefined;
    TermsOfService: undefined;
    ContactUs: undefined;
    Notification: undefined;
    RiderSchedule: undefined;
    RiderDocuments: undefined;
    RiderOrderHistory: undefined;
    RefundHistory: undefined;
    MapAddressPicker: {
        targetKey: string;
        title?: string;
        initialCoordinate?: { latitude: number; longitude: number } | null;
        initialAddress?: string;
    };
};

export type MainTabParamList = {
    Dashboard: { type: 'dhobi' | 'customer' | 'rider' };
    Orders: { type: 'dhobi' | 'customer' | 'rider' };
    Profile: { type: 'dhobi' | 'customer' | 'rider' };
};


export type DashBoardScreenProps = {
    navigation: CompositeNavigationProp<
        BottomTabNavigationProp<MainTabParamList, 'Dashboard'>,
        NativeStackNavigationProp<RootStackParamList>
    >;
    route: RouteProp<MainTabParamList, 'Dashboard'>;
};

export type OrdersScreenProps = {
    navigation: CompositeNavigationProp<
        BottomTabNavigationProp<MainTabParamList, 'Orders'>,
        NativeStackNavigationProp<RootStackParamList>
    >;
    route: RouteProp<MainTabParamList, 'Orders'>;
};

export type ProfileScreenProps = {
    navigation: CompositeNavigationProp<
        BottomTabNavigationProp<MainTabParamList, 'Profile'>,
        NativeStackNavigationProp<RootStackParamList>
    >;
    route: RouteProp<MainTabParamList, 'Profile'>;
};

