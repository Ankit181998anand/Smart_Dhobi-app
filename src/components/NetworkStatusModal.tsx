import React, { useState, useEffect, useCallback } from 'react';
import NetInfo from '@react-native-community/netinfo';
import NoConnectionView from './NoConnectionView';

export const NetworkStatusModal = () => {
    const [isOffline, setIsOffline] = useState(false);

    const checkConnection = useCallback(async () => {
        try {
            const state = await NetInfo.fetch();
            if (state.isConnected && state.isInternetReachable !== false) {
                setIsOffline(false);
            } else {
                setIsOffline(true);
            }
        } catch (error) {
            setIsOffline(true);
        }
    }, []);

    useEffect(() => {
        const unsubscribe = NetInfo.addEventListener((state) => {
            const offline = state.isConnected === false || state.isInternetReachable === false;
            setIsOffline(offline);
        });

        checkConnection();

        return () => {
            unsubscribe();
        };
    }, [checkConnection]);

    if (!isOffline) return null;

    return (
        <NoConnectionView
            onRetry={checkConnection}
            style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: 999,
            }}
        />
    );
};

export default NetworkStatusModal;
