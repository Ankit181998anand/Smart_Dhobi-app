import notifee, {
    AndroidImportance,
    EventType,
    Event,
} from '@notifee/react-native';
import messaging, { FirebaseMessagingTypes } from '@react-native-firebase/messaging';
import { PermissionsAndroid, Platform } from 'react-native';
import { notificationService } from './notificationService';
import { showMessage } from 'react-native-flash-message';
import { navigationRef } from '../navigations/AppNavigator';

const DEFAULT_CHANNEL_ID = 'smartdhobi_orders';
let lastSyncedToken: string | null = null;
let lastClickTime = 0;
let lastClickKey = '';
let pendingInitialNotification: Record<string, any> | null = null;
let isMainAppReady = false;

const recentDisplayedNotifications = new Map<string, number>();
const DEDUPE_WINDOW_MS = 3000;

export const setMainAppReady = (ready: boolean) => {
    isMainAppReady = ready;
};

export const getPendingInitialNotification = () => {
    return pendingInitialNotification;
};

export const consumePendingNotification = () => {
    const data = pendingInitialNotification;
    pendingInitialNotification = null;
    return data;
};

/**
 * Safe navigation handler when notification is tapped
 */
export const handleNotificationClick = (data?: Record<string, any>) => {
    try {
        if (!navigationRef.isReady()) {
            console.log('[NotificationClick] Navigation container not ready');
            return;
        }

        const now = Date.now();
        const notifKey = `${data?.notificationId || ''}_${data?.orderId || ''}_${data?.type || ''}_${data?.event || ''}`;
        if (now - lastClickTime < 1500 && lastClickKey === notifKey) {
            console.log('[NotificationClick] Ignored duplicate click event within 1.5s');
            return;
        }
        lastClickTime = now;
        lastClickKey = notifKey;

        if (!data) {
            (navigationRef.navigate as any)('Notification');
            return;
        }

        console.log('🔔 [NotificationClick] Navigating with payload:', data);

        if (data.orderId) {
            (navigationRef.navigate as any)('OrderDetails', { orderId: data.orderId });
        } else {
            (navigationRef.navigate as any)('Notification');
        }
    } catch (error) {
        console.error('❌ [NotificationClick] Error navigating on click:', error);
    }
};

/**
 * 1. Create Default Notification Channel for Android
 */
export const createNotificationChannel = async (): Promise<string> => {
    if (Platform.OS === 'android') {
        const channelId = await notifee.createChannel({
            id: DEFAULT_CHANNEL_ID,
            name: 'SmartDhobi Order Notifications',
            importance: AndroidImportance.HIGH,
            visibility: 1, // PUBLIC on lockscreen
            sound: 'default',
            vibration: true,
            badge: true,
        });
        return channelId;
    }
    return 'default';
};

/**
 * 2. Request Notification Permissions (iOS & Android 13+)
 */
export const requestNotificationPermission = async (): Promise<boolean> => {
    try {
        if (Platform.OS === 'android') {
            if (Platform.Version >= 33) {
                const granted = await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
                );
                if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
                    console.log('⚠️ [Notification] Android POST_NOTIFICATIONS permission denied');
                    return false;
                }
            }
            return true;
        }

        const authStatus = await messaging().requestPermission();
        const enabled =
            authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
            authStatus === messaging.AuthorizationStatus.PROVISIONAL;

        const notifeeSettings = await notifee.requestPermission();
        return enabled || notifeeSettings.authorizationStatus >= 1;
    } catch (error) {
        console.error('❌ [Notification] Error requesting notification permissions:', error);
        return false;
    }
};

/**
 * Generates a deterministic deduplication ID for a notification.
 */
const getNotificationDedupeId = (
    remoteMessage: FirebaseMessagingTypes.RemoteMessage,
    title: string,
    body: string
): string => {
    if (remoteMessage?.data?.notificationId) {
        return String(remoteMessage.data.notificationId);
    }
    if (remoteMessage?.messageId) {
        return remoteMessage.messageId;
    }
    const orderId = remoteMessage?.data?.orderId;
    const type = remoteMessage?.data?.type || remoteMessage?.data?.action;
    if (orderId) {
        return `${type || 'notif'}_${orderId}`;
    }
    if (title || body) {
        const rawKey = `${title}_${body}`.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
        return `notif_${rawKey.substring(0, 60)}`;
    }
    return `notif_${Date.now()}`;
};

/**
 * 3. Display Local Notification using Notifee with deduplication ID
 */
export const displayLocalNotification = async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
    try {
        await createNotificationChannel();

        const title =
            remoteMessage?.notification?.title ||
            (remoteMessage?.data?.title as string) ||
            'SmartDhobi';
        const body =
            remoteMessage?.notification?.body ||
            (remoteMessage?.data?.body as string) ||
            (remoteMessage?.data?.message as string) ||
            '';

        const notifId = getNotificationDedupeId(remoteMessage, title, body);

        const now = Date.now();
        const lastSeen = recentDisplayedNotifications.get(notifId);

        if (lastSeen && now - lastSeen < DEDUPE_WINDOW_MS) {
            console.log('ℹ️ [Notification] Ignored duplicate notification within window:', notifId);
            return;
        }

        if (recentDisplayedNotifications.size > 50) {
            for (const [key, time] of recentDisplayedNotifications.entries()) {
                if (now - time > 60000) {
                    recentDisplayedNotifications.delete(key);
                }
            }
        }

        recentDisplayedNotifications.set(notifId, now);

        await notifee.displayNotification({
            id: notifId,
            title,
            body,
            data: (remoteMessage?.data as Record<string, any>) || {},
            android: {
                channelId: DEFAULT_CHANNEL_ID,
                smallIcon: 'ic_launcher',
                pressAction: {
                    id: 'default',
                },
                importance: AndroidImportance.HIGH,
            },
            ios: {
                sound: 'default',
            },
        });
    } catch (error) {
        console.error('❌ [Notification] Error displaying local notification:', error);
    }
};

/**
 * 4. Fetch FCM Token and register with Backend API
 */
export const getAndRegisterFCMToken = async (): Promise<string | null> => {
    try {
        const { store } = require('../redux/store');
        const userToken = store?.getState()?.auth?.token;
        if (!userToken) {
            console.log('ℹ️ [Notification] Skip token sync: User not logged in yet');
            return null;
        }

        const hasPermission = await requestNotificationPermission();
        if (!hasPermission) {
            console.log('⚠️ [Notification] Permission not granted, skipping token registration');
            return null;
        }

        if (Platform.OS === 'ios') {
            try {
                if (!messaging().isDeviceRegisteredForRemoteMessages) {
                    await messaging().registerDeviceForRemoteMessages();
                }
            } catch (apnsErr: any) {
                console.log('⚠️ [FCM] iOS APNs registration notice (e.g. simulator without APNs):', apnsErr?.message || apnsErr);
            }
        }

        let fcmToken: string | null = null;
        try {
            fcmToken = await messaging().getToken();
        } catch (tokenErr: any) {
            console.log('⚠️ [FCM] Could not retrieve FCM token on device:', tokenErr?.message || tokenErr);
            return null;
        }

        if (fcmToken) {
            if (lastSyncedToken === fcmToken) {
                console.log('ℹ️ [FCM] Token already synced for session');
                return fcmToken;
            }

            console.log('🔥 [FCM] Current Token:', fcmToken);

            await notificationService.registerFcmToken(fcmToken);
            lastSyncedToken = fcmToken;
            console.log('✅ [Notification] FCM token synced with backend');
            return fcmToken;
        }
    } catch (error) {
        console.error('❌ [Notification] Error syncing FCM token:', error);
    }
    return null;
};

/**
 * 5. Clear FCM Token from Backend (Call on logout)
 * API: PATCH /api/users/fcm-token with body { "fcmToken": null }
 */
export const clearFCMToken = async (): Promise<void> => {
    try {
        await notificationService.clearFcmToken().catch((err: any) => {
            console.log('ℹ️ [Notification] FCM token removal notice:', err?.message || err);
        });
        console.log('✅ [Notification] FCM token cleared from backend');
        lastSyncedToken = null;
    } catch (error) {
        console.log('ℹ️ [Notification] Error clearing FCM token:', error);
    }
};

/**
 * 6. Check Initial Notification when app launched from killed state
 */
export const checkInitialNotification = async () => {
    try {
        const initialFCM = await messaging().getInitialNotification().catch(() => null);
        const initialNotifee = await notifee.getInitialNotification().catch(() => null);

        const data = initialNotifee?.notification?.data || initialFCM?.data;

        if (data && (initialFCM || initialNotifee)) {
            console.log('🚀 [Notification] App opened from killed state notification:', data);
            pendingInitialNotification = data;

            if (isMainAppReady && navigationRef.isReady()) {
                const notifData = consumePendingNotification();
                if (notifData) {
                    handleNotificationClick(notifData);
                }
            }
        }
    } catch (error) {
        console.log('Error checking initial notification:', error);
    }
};

let unsubscribeForeground: (() => void) | null = null;
let unsubscribeTokenRefresh: (() => void) | null = null;
let unsubscribeNotificationOpenedApp: (() => void) | null = null;
let unsubscribeNotifeeForeground: (() => void) | null = null;

/**
 * 7. Setup Listeners for Foreground & Background Notifications
 */
export const setupFCMListeners = () => {
    removeFCMListeners();

    createNotificationChannel();
    checkInitialNotification();

    unsubscribeForeground = messaging().onMessage(async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
        console.log('====================================================');
        console.log('🔔 [BACKEND PUSH RECEIVED - FOREGROUND]');
        console.log('📌 Title:', remoteMessage?.notification?.title || remoteMessage?.data?.title || 'No Title');
        console.log('💬 Body:', remoteMessage?.notification?.body || remoteMessage?.data?.body || remoteMessage?.data?.message || 'No Body');
        console.log('📦 Data Payload:', JSON.stringify(remoteMessage?.data, null, 2));
        console.log('🆔 Message ID:', remoteMessage?.messageId);
        console.log('====================================================');

        const title =
            remoteMessage?.notification?.title ||
            (remoteMessage?.data?.title as string) ||
            'Notification';
        const body =
            remoteMessage?.notification?.body ||
            (remoteMessage?.data?.body as string) ||
            (remoteMessage?.data?.message as string) ||
            '';

        await displayLocalNotification(remoteMessage);

        showMessage({
            message: title,
            description: body,
            type: 'info',
            duration: 4000,
            onPress: () => {
                handleNotificationClick(remoteMessage?.data);
            },
        });
    });

    unsubscribeTokenRefresh = messaging().onTokenRefresh(async (newToken: string) => {
        console.log('🔄 [FCM] Token refreshed:', newToken);
        try {
            await notificationService.registerFcmToken(newToken);
            lastSyncedToken = newToken;
        } catch (err) {
            console.error('[FCM] Error registering refreshed token:', err);
        }
    });

    unsubscribeNotificationOpenedApp = messaging().onNotificationOpenedApp((remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
        console.log('📱 [FCM] Notification opened app from background:', remoteMessage);
        handleNotificationClick(remoteMessage?.data);
    });

    unsubscribeNotifeeForeground = notifee.onForegroundEvent(({ type, detail }: Event) => {
        if (type === EventType.PRESS) {
            console.log('👇 [Notifee] Notification tapped in foreground', detail.notification?.data);
            handleNotificationClick(detail.notification?.data);
        }
    });

    const { store } = require('../redux/store');
    let previousToken: string | null = store.getState()?.auth?.token || null;
    const unsubscribeAuth = store.subscribe(() => {
        const currentToken = store.getState()?.auth?.token;
        if (currentToken && currentToken !== previousToken) {
            previousToken = currentToken;
            getAndRegisterFCMToken();
        } else if (!currentToken && previousToken) {
            previousToken = null;
            clearFCMToken();
        }
    });

    return () => {
        if (unsubscribeAuth) unsubscribeAuth();
        removeFCMListeners();
    };
};

export const removeFCMListeners = (): void => {
    if (unsubscribeForeground) {
        unsubscribeForeground();
        unsubscribeForeground = null;
    }
    if (unsubscribeTokenRefresh) {
        unsubscribeTokenRefresh();
        unsubscribeTokenRefresh = null;
    }
    if (unsubscribeNotificationOpenedApp) {
        unsubscribeNotificationOpenedApp();
        unsubscribeNotificationOpenedApp = null;
    }
    if (unsubscribeNotifeeForeground) {
        unsubscribeNotifeeForeground();
        unsubscribeNotifeeForeground = null;
    }
};

export const initFCM = async (): Promise<void> => {
    setupFCMListeners();
    await getAndRegisterFCMToken();
};

/**
 * 8. Background Event Handler for Notifee
 */
try {
    notifee.onBackgroundEvent(async ({ type, detail }: Event) => {
        if (type === EventType.PRESS) {
            console.log('👇 [Notifee] Notification tapped in background/killed state', detail.notification?.data);
            const data = detail.notification?.data;
            if (data) {
                pendingInitialNotification = data;
                if (isMainAppReady && navigationRef.isReady()) {
                    const notifData = consumePendingNotification();
                    if (notifData) {
                        handleNotificationClick(notifData);
                    }
                }
            }
        }
    });
} catch (error) {
    console.log('Notifee background event registration notice:', error);
}

/**
 * 9. Background Handler for FCM
 */
try {
    messaging().setBackgroundMessageHandler(async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
        console.log('====================================================');
        console.log('🌙 [BACKEND PUSH RECEIVED - BACKGROUND/KILLED STATE]');
        console.log('📌 Title:', remoteMessage?.notification?.title || remoteMessage?.data?.title || 'No Title');
        console.log('💬 Body:', remoteMessage?.notification?.body || remoteMessage?.data?.body || remoteMessage?.data?.message || 'No Body');
        console.log('📦 Data Payload:', JSON.stringify(remoteMessage?.data, null, 2));
        console.log('🆔 Message ID:', remoteMessage?.messageId);
        console.log('====================================================');
        if (!remoteMessage.notification) {
            await displayLocalNotification(remoteMessage);
        }
    });
} catch (error) {
    console.log('Background message handler registration error:', error);
}

if (Platform.OS === 'android') {
    createNotificationChannel().catch(() => {});
}

export const getFCMToken = async (
    onTokenReceived?: (token: string) => void
): Promise<string | null> => {
    const token = await getAndRegisterFCMToken();
    if (token && onTokenReceived) {
        onTokenReceived(token);
    }
    return token;
};

export const testLocalNotification = async () => {
    await displayLocalNotification({
        notification: {
            title: "SmartDhobi Test Push",
            body: "Your order push notifications are working on this device!",
        },
        data: {
            type: "order",
        },
    } as any);
};

