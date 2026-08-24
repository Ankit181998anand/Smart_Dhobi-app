import { useState, useEffect, useRef } from 'react';
import NetInfo from '@react-native-community/netinfo';

export const useNetworkStatus = (onReconnect?: () => void) => {
    const [isOffline, setIsOffline] = useState(false);
    const wasOfflineRef = useRef(false);

    useEffect(() => {
        NetInfo.fetch().then((state) => {
            const offline = state.isConnected === false;
            setIsOffline(offline);
            wasOfflineRef.current = offline;
        });

        const unsubscribe = NetInfo.addEventListener((state) => {
            console.log('[NETINFO STATE]', state.type, 'isConnected:', state.isConnected, 'isInternetReachable:', state.isInternetReachable);
            // Device is only offline when NOT connected to any network (Wi-Fi or Mobile Data)
            const offline = state.isConnected === false;
            setIsOffline(offline);

            // Auto-recovery trigger when transitioning from offline -> online
            if (wasOfflineRef.current && !offline) {
                console.log('[AUTO-RECOVERY] Network restored! Triggering automatic data refresh...');
                if (onReconnect) {
                    onReconnect();
                }
            }

            wasOfflineRef.current = offline;
        });

        return () => {
            unsubscribe();
        };
    }, [onReconnect]);

    return { isOffline };
};

export default useNetworkStatus;
