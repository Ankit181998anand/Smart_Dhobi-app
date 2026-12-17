import notifee, {
    AndroidImportance,
    EventType,
    Event,
} from '@notifee/react-native';
import { getApp } from '@react-native-firebase/app';
import {
    AuthorizationStatus,
    deleteToken,
    FirebaseMessagingTypes,
    getInitialNotification,
    getMessaging,
    getToken,
    isDeviceRegisteredForRemoteMessages,
    onMessage,
    onNotificationOpenedApp,
    onTokenRefresh,
    registerDeviceForRemoteMessages,
    requestPermission,
    setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import { PermissionsAndroid, Platform } from 'react-native';

const getMessagingInstance = () => getMessaging(getApp());
import { notificationService } from './notificationService';
import { showToastInfo } from '../utils/toast';
import { navigationRef } from '../navigations/AppNavigator';

const DEFAULT_CHANNEL_ID = 'smartdhobi_orders';
let lastSyncedToken: string | null = null;
let lastSyncedUserId: string | null = null;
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

export const isNotificationForCurrentSession = (
    remoteMessage: FirebaseMessagingTypes.RemoteMessage
): boolean => {
    try {
        const { store } = require('../redux/store');
        const state = store?.getState();
        const isAuthenticated = state?.auth?.isAuthenticated;
        const currentUser = state?.auth?.user;
        const currentToken = state?.auth?.token;

        if (!isAuthenticated || !currentToken || !currentUser) {
            console.log('🛑 [Notification] Dropped push notification: User is not logged in');
            return false;
        }

        const currentUserId = String(currentUser.mainUserId || currentUser._id || '').trim();
        const currentRole = String(currentUser.role || '').toLowerCase().trim();
        const mappedCurrentRole = currentRole === 'user' ? 'customer' : currentRole;

        const data = (remoteMessage?.data as Record<string, any>) || {};

        // 1. Check target user ID if present in payload
        const targetUserId = String(
            data.userId || data.targetUserId || data.recipientId || data.customerId || ''
        ).trim();

        if (
            targetUserId &&
            targetUserId !== currentUserId &&
            targetUserId !== String(currentUser._id || '').trim() &&
            targetUserId !== String(currentUser.mainUserId || '').trim()
        ) {
            console.log(`🛑 [Notification] Dropped push: Target user ${targetUserId} does not match active user ${currentUserId}`);
            return false;
        }

        // 2. Check target role if present in payload
        const targetRole = String(
            data.role || data.targetRole || data.userRole || ''
        ).toLowerCase().trim();

        if (targetRole) {
            const mappedTargetRole = (targetRole === 'user' || targetRole === 'customer')
                ? 'customer'
                : (targetRole === 'vendor' || targetRole === 'dhobi' || targetRole === 'provider')
                ? 'dhobi'
                : targetRole;

            if (mappedTargetRole !== mappedCurrentRole) {
                console.log(`🛑 [Notification] Dropped push: Target role ${mappedTargetRole} does not match active role ${mappedCurrentRole}`);
                return false;
            }
        }

        // 3. Check event or type naming patterns for cross-role safety
        const eventType = String(data.event || data.type || '').toLowerCase().trim();
        if (eventType) {
            if (eventType.includes('dhobi') || eventType.includes('vendor')) {
                if (mappedCurrentRole !== 'dhobi') {
                    console.log(`🛑 [Notification] Dropped push: Event '${eventType}' is for Dhobi, but active role is ${mappedCurrentRole}`);
                    return false;
                }
            } else if (eventType.includes('rider') && !eventType.includes('assigned')) {
                if (mappedCurrentRole !== 'rider') {
                    console.log(`🛑 [Notification] Dropped push: Event '${eventType}' is for Rider, but active role is ${mappedCurrentRole}`);
                    return false;
                }
            }
        }

        return true;
    } catch (err) {
        console.error('[Notification] Error verifying notification session:', err);
        return true;
    }
};

export const handleNotificationClick = (data?: Record<string, any>) => {
    try {
        if (!navigationRef.isReady()) {
            console.log('[NotificationClick] Navigation container not ready');
            return;
        }

        const { store } = require('../redux/store');
        const state = store?.getState();
        if (!state?.auth?.isAuthenticated) {
            console.log('[NotificationClick] User not authenticated, skipping notification navigation');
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

        console.log('[NotificationClick] Navigating with payload:', data);

        const orderId = data.orderId || data.id;
        const eventType = data.event || data.type;

        if (orderId) {
            (navigationRef.navigate as any)('OrderDetails', { orderId });
        } else if (eventType === 'pickup-rider-assigned-dhobi' || eventType === 'delivery-rider-assigned-dhobi') {
            (navigationRef.navigate as any)('MainTabs', { screen: 'Dashboard' });
        } else {
            (navigationRef.navigate as any)('Notification');
        }
    } catch (error) {
        console.error('[NotificationClick] Error navigating on click:', error);
    }
};

export const createNotificationChannel = async (): Promise<string> => {
    if (Platform.OS === 'android') {
        const channelId = await notifee.createChannel({
            id: DEFAULT_CHANNEL_ID,
            name: 'SmartDhobi Order Notifications',
            importance: AndroidImportance.HIGH,
            visibility: 1,
            sound: 'default',
            vibration: true,
            badge: true,
        });
        return channelId;
    }
    return 'default';
};

export const requestNotificationPermission = async (): Promise<boolean> => {
    try {
        if (Platform.OS === 'android') {
            if (Platform.Version >= 33) {
                const granted = await PermissionsAndroid.request(
                    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
                );
                if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
                    console.log('[Notification] Android POST_NOTIFICATIONS permission denied');
                    return false;
                }
            }
            return true;
        }

        const authStatus = await requestPermission(getMessagingInstance());
        const enabled =
            authStatus === AuthorizationStatus.AUTHORIZED ||
            authStatus === AuthorizationStatus.PROVISIONAL;

        const notifeeSettings = await notifee.requestPermission();
        return enabled || notifeeSettings.authorizationStatus >= 1;
    } catch (error) {
        console.error('[Notification] Error requesting notification permissions:', error);
        return false;
    }
};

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
        console.error('[Notification] Error displaying local notification:', error);
    }
};

export const getAndRegisterFCMToken = async (explicitToken?: string): Promise<string | null> => {
    try {
        const { store } = require('../redux/store');
        const state = store?.getState();
        const userToken = explicitToken || state?.auth?.token;
        const user = state?.auth?.user;
        if (!userToken) {
            console.log('[Notification] Skip token sync: User not logged in yet');
            return null;
        }

        const hasPermission = await requestNotificationPermission();
        if (!hasPermission) {
            console.log('[Notification] Permission not granted, skipping token registration');
            return null;
        }

        const messagingInstance = getMessagingInstance();

        if (Platform.OS === 'ios') {
            try {
                if (!isDeviceRegisteredForRemoteMessages(messagingInstance)) {
                    await registerDeviceForRemoteMessages(messagingInstance);
                }
            } catch (apnsErr: any) {
                console.log('[FCM] iOS APNs registration notice (e.g. simulator without APNs):', apnsErr?.message || apnsErr);
            }
        }

        let fcmToken: string | null = null;
        try {
            fcmToken = await getToken(messagingInstance);
        } catch (tokenErr: any) {
            console.log('[FCM] Could not retrieve FCM token on device:', tokenErr?.message || tokenErr);
            return null;
        }

        const currentUserId = String(user?.mainUserId || user?._id || '').trim();
        if (fcmToken) {
            if (lastSyncedToken === fcmToken && lastSyncedUserId === currentUserId) {
                console.log('[FCM] Token already synced for session & user:', currentUserId);
                return fcmToken;
            }

            console.log(`[FCM] Syncing token for user ${currentUserId} (${user?.role || 'user'})`);
            await notificationService.registerFcmToken(fcmToken, userToken);
            lastSyncedToken = fcmToken;
            lastSyncedUserId = currentUserId;
            console.log('[Notification] FCM token synced with backend for user:', currentUserId);
            return fcmToken;
        }
    } catch (error) {
        console.error('[Notification] Error syncing FCM token:', error);
    }
    return null;
};

export const clearFCMToken = async (customToken?: string): Promise<void> => {
    try {
        const { store } = require('../redux/store');
        const tokenToUse = customToken || store?.getState()?.auth?.token;

        lastSyncedToken = null;
        lastSyncedUserId = null;
        recentDisplayedNotifications.clear();

        const tasks: Promise<any>[] = [];

        if (tokenToUse) {
            console.log('[Notification] Removing FCM token from backend user profile...');
            tasks.push(
                notificationService.clearFcmToken(tokenToUse)
                    .then(() => console.log('[Notification] FCM token successfully removed from backend'))
                    .catch((err: any) => console.log('[Notification] Backend FCM token removal notice:', err?.response?.data || err?.message || err))
            );
        } else {
            console.log('[Notification] No auth token available to clear FCM token from backend');
        }

        // 1. Delete token from Firebase client so Google FCM servers revoke this device token
        tasks.push(
            deleteToken(getMessagingInstance())
                .then(() => console.log('[Notification] FCM token deleted from Firebase client'))
                .catch((delErr: any) => console.log('[Notification] Firebase deleteToken notice:', delErr?.message || delErr))
        );

        // 2. Clear all local notifications from drawer so old user notifications don't linger
        tasks.push(
            notifee.cancelAllNotifications()
                .then(() => console.log('[Notification] Cleared all local notifications from tray on logout'))
                .catch((notifErr: any) => console.log('[Notification] Error clearing local notifications:', notifErr?.message || notifErr))
        );

        await Promise.race([
            Promise.allSettled(tasks),
            new Promise((resolve) => setTimeout(() => resolve(null), 1500)),
        ]);
    } catch (error) {
        console.error('[Notification] Error clearing FCM token:', error);
    }
};

export const checkInitialNotification = async () => {
    try {
        const initialFCM = await getInitialNotification(getMessagingInstance()).catch(() => null);
        const initialNotifee = await notifee.getInitialNotification().catch(() => null);

        const data = initialNotifee?.notification?.data || initialFCM?.data;

        if (data && (initialFCM || initialNotifee)) {
            console.log('[Notification] App opened from killed state notification:', data);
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

export const setupFCMListeners = () => {
    removeFCMListeners();

    createNotificationChannel();
    checkInitialNotification();

    const messagingInstance = getMessagingInstance();

    unsubscribeForeground = onMessage(messagingInstance, async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
        if (!isNotificationForCurrentSession(remoteMessage)) {
            return;
        }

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

        showToastInfo(title, body, {
            onPress: () => {
                handleNotificationClick(remoteMessage?.data);
            },
        });
    });

    unsubscribeTokenRefresh = onTokenRefresh(messagingInstance, async (newToken: string) => {
        try {
            const { store } = require('../redux/store');
            const userToken = store?.getState()?.auth?.token;
            if (userToken) {
                await notificationService.registerFcmToken(newToken, userToken);
                lastSyncedToken = newToken;
            }
        } catch (err) {
            console.error('[FCM] Error registering refreshed token:', err);
        }
    });

    unsubscribeNotificationOpenedApp = onNotificationOpenedApp(messagingInstance, (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
        handleNotificationClick(remoteMessage?.data);
    });

    unsubscribeNotifeeForeground = notifee.onForegroundEvent(({ type, detail }: Event) => {
        if (type === EventType.PRESS) {
            handleNotificationClick(detail.notification?.data);
        }
    });

    const { store } = require('../redux/store');
    let previousToken: string | null = store.getState()?.auth?.token || null;
    let previousUserId: string | null = store.getState()?.auth?.user?._id || null;

    const unsubscribeAuth = store.subscribe(() => {
        const state = store.getState();
        const currentToken = state?.auth?.token;
        const currentUser = state?.auth?.user;
        const currentUserId = currentUser?.mainUserId || currentUser?._id || null;

        if (currentToken && (currentToken !== previousToken || currentUserId !== previousUserId)) {
            const oldToken = previousToken;
            previousToken = currentToken;
            previousUserId = currentUserId;

            if (oldToken && oldToken !== currentToken) {
                clearFCMToken(oldToken).catch(() => {});
            }
            getAndRegisterFCMToken();
        } else if (!currentToken && previousToken) {
            const oldToken = previousToken;
            previousToken = null;
            previousUserId = null;
            clearFCMToken(oldToken);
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

try {
    notifee.onBackgroundEvent(async ({ type, detail }: Event) => {
        if (type === EventType.PRESS) {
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

try {
    setBackgroundMessageHandler(getMessagingInstance(), async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
        if (!isNotificationForCurrentSession(remoteMessage)) {
            return;
        }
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


