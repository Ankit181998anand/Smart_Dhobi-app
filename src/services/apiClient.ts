import axios from 'axios';
import { BASE_URL } from '../utils/Base_URL';
import { logout } from '../redux/slices/authSlice';

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor
apiClient.interceptors.request.use(
  (config) => {
    const { store } = require('../redux/store');
    const state = store.getState();
    const token = state.auth.token;
    if (__DEV__) {
      console.log("token", token);
    }
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // API LOGGING
    if (__DEV__) {
      console.log(`[API REQUEST] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
      if (config.headers.Authorization) {
        console.log(`[AUTH TOKEN] ${config.headers.Authorization.toString().substring(0, 20)}...`);
      }
      if (config.data) {
        try {
          console.log(`[API REQUEST DATA]`, typeof config.data === 'string' ? config.data : JSON.stringify(config.data, null, 2));
        } catch (e) {
          console.log(`[API REQUEST DATA]`, config.data);
        }
      }
    }
    return config;
  },
  (error) => {
    console.error(`[API REQUEST ERROR]`, error);
    return Promise.reject(error);
  }
);

// Response Interceptor
apiClient.interceptors.response.use(
  (response) => {
    // API LOGGING
    if (__DEV__) {
      console.log(`[API RESPONSE] ${response.status} ${response.config.url}`, response.data);
    }
    return response;
  },
  (error) => {
    // API LOGGING
    console.error(`[API ERROR] ${error.response?.status} ${error.config?.url}`, JSON.stringify(error.response?.data, null, 2) || error.message);

    const requestUrl = error.config?.url || '';
    const isAuthEndpoint = requestUrl.includes('/login') || requestUrl.includes('/auth') || requestUrl.includes('/register');

    if (error.response && error.response.status === 401 && !isAuthEndpoint) {
      const { store } = require('../redux/store');
      const state = store.getState();

      if (state.auth.isAuthenticated) {
        try {
          const { removeFCMListeners } = require('./fcmService');
          removeFCMListeners();
        } catch (fcmErr) {
          console.error('[API CLIENT] Error removing FCM listeners:', fcmErr);
        }

        store.dispatch(logout());

        try {
          const { showMessage } = require('react-native-flash-message');
          showMessage({
            message: "Session Expired",
            description: "Your session has expired. Please log in again.",
            type: "warning",
            duration: 3000,
          });
        } catch (msgErr) {
          console.error('[API CLIENT] Flash message error:', msgErr);
        }

        try {
          const { navigationRef } = require('../navigations/AppNavigator');
          if (navigationRef.isReady()) {
            navigationRef.reset({
              index: 0,
              routes: [{ name: 'ChooseRole' }],
            });
          }
        } catch (navErr) {
          console.error('[API CLIENT] Error resetting navigation:', navErr);
        }
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
