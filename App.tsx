import React, { useEffect } from 'react';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigations/AppNavigator';
import { AppToast } from './src/components/AppToast';
import store, { persistor } from './src/redux/store';
import AppUpdateModal from './src/components/AppUpdateModal';
import { setupFCMListeners, getAndRegisterFCMToken } from './src/services/fcmService';
import { socketService } from './src/services/socketService';

if (!__DEV__) {
  console.log = () => {};
  console.info = () => {};
  console.warn = () => {};
  console.debug = () => {};
}

const App = () => {
  console.log('Rendering App component');
  console.log('Store:', !!store);
  console.log('Persistor:', !!persistor);

  useEffect(() => {
    const cleanupListeners = setupFCMListeners();
    getAndRegisterFCMToken();
    socketService.initAuthWatcher();
    return () => {
      cleanupListeners?.();
    };
  }, []);

  if (!store) {
    console.error('Redux store is undefined in App.tsx. This is likely a circular dependency issue.');
    return null;
  }

  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <SafeAreaProvider>
          <AppNavigator />
          <AppUpdateModal />
          <AppToast />
        </SafeAreaProvider>
      </PersistGate>
    </Provider>
  );
};

export default App;
