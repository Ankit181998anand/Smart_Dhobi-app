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
            const offline = state.isConnected === false;
            setIsOffline(offline);

            if (wasOfflineRef.current && !offline) {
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

