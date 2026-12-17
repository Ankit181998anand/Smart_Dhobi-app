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

const safeJsonParse = (data: any) => {
  if (!data) return data;
  if (typeof data === 'object') return data;
  try {
    return JSON.parse(data);
  } catch (e) {
    return data;
  }
};

apiClient.interceptors.request.use(
  (config) => {
    const { store } = require('../redux/store');
    const state = store.getState();
    const token = state.auth?.token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    let fullUrl = `${config.baseURL || ''}${config.url || ''}`;
    if (config.params && Object.keys(config.params).length > 0) {
      const searchParams = new URLSearchParams();
      Object.entries(config.params).forEach(([key, val]) => {
        if (val !== undefined && val !== null) {
          searchParams.append(key, String(val));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        fullUrl += (fullUrl.includes('?') ? '&' : '?') + queryString;
      }
    }
    const method = (config.method || 'GET').toUpperCase();

    console.log(`==================== [API REQUEST START] ====================`);
    console.log(`METHOD & URL : ${method} ${fullUrl}`);
    if (config.params && Object.keys(config.params).length > 0) {
      console.log(`QUERY PARAMS :`, JSON.stringify(config.params, null, 2));
    }
    if (token) {
      console.log(`AUTH TOKEN   : Bearer ${token.substring(0, 15)}...`);
    }
    if (config.data) {
      console.log(`REQUEST PAYLOAD :`, JSON.stringify(safeJsonParse(config.data), null, 2));
    } else {
      console.log(`REQUEST PAYLOAD : [NO PAYLOAD / GET REQUEST]`);
    }
    console.log(`============================================================`);

    return config;
  },
  (error) => {
    console.error(`[API REQUEST ERROR]`, error);
    return Promise.reject(error);
  }
);

apiClient.interceptors.response.use(
  (response) => {
    let fullUrl = `${response.config.baseURL || ''}${response.config.url || ''}`;
    if (response.config.params && Object.keys(response.config.params).length > 0) {
      const searchParams = new URLSearchParams();
      Object.entries(response.config.params).forEach(([key, val]) => {
        if (val !== undefined && val !== null) {
          searchParams.append(key, String(val));
        }
      });
      const queryString = searchParams.toString();
      if (queryString) {
        fullUrl += (fullUrl.includes('?') ? '&' : '?') + queryString;
      }
    }
    const method = (response.config.method || 'GET').toUpperCase();

    console.log(`==================== [API RESPONSE SUCCESS] ====================`);
    console.log(`STATUS & URL : ${response.status} ${method} ${fullUrl}`);
    console.log(`RESPONSE DATA:`, JSON.stringify(response.data, null, 2));
    console.log(`==================================================================`);

    return response;
  },
  (error) => {
    const fullUrl = `${error.config?.baseURL || ''}${error.config?.url || ''}`;
    const method = (error.config?.method || 'GET').toUpperCase();
    const status = error.response?.status || 'NO_STATUS';
    const responseData = error.response?.data;

    console.log(`==================== [API RESPONSE ERROR] ====================`);
    console.log(`STATUS & URL : ${status} ${method} ${fullUrl}`);
    console.log(`ERROR DATA   :`, responseData ? JSON.stringify(responseData, null, 2) : error.message);
    console.log(`=================================================================`);

    const requestUrl = error.config?.url || '';
    const isAuthEndpoint = requestUrl.includes('/login') || requestUrl.includes('/auth') || requestUrl.includes('/register');

    const isUserNotFound = (status === 404 || status === 401) && (
      responseData?.message === 'User not found' ||
      responseData?.message?.toLowerCase()?.includes('user not found') ||
      requestUrl.includes('/users/profile') ||
      requestUrl.includes('/providers/profile')
    );

    if (error.response && (status === 401 || isUserNotFound) && !isAuthEndpoint) {
      const { store } = require('../redux/store');
      const state = store.getState();

      if (state.auth.isAuthenticated) {
        const currentToken = state.auth.token;
        try {
          const { removeFCMListeners, clearFCMToken } = require('./fcmService');
          const { socketService } = require('./socketService');
          const { riderTrackingService } = require('./riderTrackingService');
          riderTrackingService.stopTracking().catch(() => {});
          socketService.disconnect();
          clearFCMToken(currentToken).catch(() => {});
          removeFCMListeners();
        } catch (fcmErr) {
          console.error('[API CLIENT] Error removing FCM listeners:', fcmErr);
        }

        store.dispatch(logout());

        try {
          const { showToastError } = require('../utils/toast');
          showToastError(
            isUserNotFound ? "Account Not Found" : "Session Expired",
            isUserNotFound ? "User account not found. Redirecting to login." : "Your session has expired. Please log in again."
          );
        } catch (msgErr) {
          console.error('[API CLIENT] Flash message error:', msgErr);
        }

        try {
          const { navigationRef } = require('../navigations/AppNavigator');
          if (navigationRef.isReady()) {
            navigationRef.reset({
              index: 0,
              routes: [{ name: 'Login' }],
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

