/**
 * @format
 */

import { AppRegistry } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import notifee, { EventType } from '@notifee/react-native';
import App from './App';
import { name as appName } from './app.json';
import { handleNotificationNavigation, displayLocalNotification, isDuplicateMessage } from './src/services/fcmService';

if (!__DEV__) {
    console.log = () => {};
    console.warn = () => {};
    console.error = () => {};
}

// Background Firebase message handler
messaging().setBackgroundMessageHandler(async (remoteMessage) => {
    console.log('[FCM] Background message received:', remoteMessage);

    if (isDuplicateMessage(remoteMessage)) return;

    // Only display local Notifee notification if it's a data-only payload
    // (If remoteMessage.notification exists, FCM & Android OS automatically display system notification in tray)
    if (!remoteMessage.notification) {
        await displayLocalNotification(remoteMessage);
    }
});

// Background Notifee notification press handler
notifee.onBackgroundEvent(async ({ type, detail }) => {
    if (type === EventType.PRESS && detail.notification) {
        console.log('[Notifee] Background notification pressed:', detail.notification);
        handleNotificationNavigation({ data: detail.notification.data });
    }
});

AppRegistry.registerComponent(appName, () => App);
