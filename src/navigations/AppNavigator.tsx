
import React, { useEffect } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import StackNavigator from './StackNavigator';
import { useSelector } from 'react-redux';
import { RootState } from '../redux/store';
import { initFCM, removeFCMListeners } from '../services/fcmService';

export const navigationRef = createNavigationContainerRef();

const AppNavigator = () => {
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (isAuthenticated) {
      initFCM();
    } else {
      removeFCMListeners();
    }

    return () => {
      removeFCMListeners();
    };
  }, [isAuthenticated]);

  return (
    <NavigationContainer ref={navigationRef}>
      <StackNavigator />
    </NavigationContainer>
  );
};

export default AppNavigator;
