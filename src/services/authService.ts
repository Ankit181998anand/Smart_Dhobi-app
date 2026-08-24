import { User } from '../types';
import apiClient from './apiClient';

export interface RegisterResponse {
  message: string;
  userId: string;
}

export interface AuthResponse {
  success?: boolean;
  message?: string;
  token: string;
  expiresIn?: string;
  user: User;
  mainUserId?: string;
}

export const authService = {
  register: async (payload: any): Promise<RegisterResponse> => {
    console.log('[AUTH SERVICE REGISTER PAYLOAD]', JSON.stringify(payload, null, 2));
    const response = await apiClient.post('/auth/register', payload);
    return response.data;
  },

  verifyAndRegister: async (payload: any): Promise<AuthResponse> => {
    console.log('[AUTH SERVICE VERIFY AND REGISTER PAYLOAD]', JSON.stringify(payload, null, 2));
    const response = await apiClient.post('/auth/verify-and-register', payload);
    return response.data;
  },

  verifyOtp: async (payload: { email?: string; mobile?: string; otp: string }): Promise<{ message: string }> => {
    console.log('[AUTH SERVICE VERIFY OTP PAYLOAD]', JSON.stringify(payload, null, 2));
    const response = await apiClient.post('/auth/verify-otp', payload);
    return response.data;
  },

  verifyMobileOtp: async (payload: { mobile: string; otp: string }): Promise<{ success?: boolean; message: string }> => {
    console.log('[AUTH SERVICE VERIFY MOBILE OTP PAYLOAD]', JSON.stringify(payload, null, 2));
    const response = await apiClient.post('/auth/mobile-otp/verify', payload);
    return response.data;
  },

  login: async (payload: any): Promise<AuthResponse> => {
    console.log('[AUTH SERVICE LOGIN PAYLOAD]', JSON.stringify(payload, null, 2));
    const response = await apiClient.post('/auth/login', payload);
    return response.data;
  },

  forgotPassword: async (identifier: string): Promise<{ message: string }> => {
    const isEmail = identifier.includes('@');
    const { cleanMobileNumber } = require('../utils/constant');
    const payload = isEmail ? { email: identifier } : { mobile: cleanMobileNumber(identifier) };
    console.log('[AUTH SERVICE FORGOT PASSWORD PAYLOAD]', JSON.stringify(payload, null, 2));
    const response = await apiClient.post('/auth/forgot-password', payload);
    return response.data;
  },

  resetPassword: async (payload: any): Promise<{ message: string }> => {
    const response = await apiClient.post('/auth/reset-password', payload);
    return response.data;
  },
};
