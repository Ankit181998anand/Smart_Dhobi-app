
import React, { useEffect } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import StackNavigator from './StackNavigator';
import { useSelector } from 'react-redux';
import { RootState } from '../redux/store';
import { initFCM, removeFCMListeners, setMainAppReady, consumePendingNotification, handleNotificationClick } from '../services/fcmService';

export const navigationRef = createNavigationContainerRef();

const AppNavigator = () => {
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (isAuthenticated) {
      initFCM();
    } else {
      removeFCMListeners();
    }
  }, [isAuthenticated]);

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        setMainAppReady(true);
        const pending = consumePendingNotification();
        if (pending) {
          handleNotificationClick(pending);
        }
      }}
    >
      <StackNavigator />
    </NavigationContainer>
  );
};


export default AppNavigator;
