import { User, Order } from '../types';
import apiClient from './apiClient';

export interface UserProfileResponse {
  success?: boolean;
  data?: User;
  user?: User;
}

export interface UserOrdersResponse {
  success?: boolean;
  data?: Order[];
  orders?: Order[];
  pagination?: any;
}

export const userService = {
  getProfile: async (): Promise<UserProfileResponse> => {
    const response = await apiClient.get('/users/profile');
    return response.data;
  },

  updateProfile: async (payload: Partial<User>): Promise<UserProfileResponse> => {
    const response = await apiClient.patch('/users/profile', payload);
    return response.data;
  },

  getOrders: async (params?: { page?: number; limit?: number }): Promise<UserOrdersResponse> => {
    const response = await apiClient.get('/users/orders', {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 10,
        ...params,
      },
    });
    return response.data;
  },

  deleteAccount: async (password: string): Promise<{ success?: boolean; message: string }> => {
    const response = await apiClient.delete('/users/account', {
      data: { password },
    });
    return response.data;
  },

  requestAccountDeletionCode: async (payload: {
    email: string;
    mobile: string;
  }): Promise<{ success?: boolean; message?: string; data?: any }> => {
    const response = await apiClient.post('/users/account-deletion/request-code', {
      email: payload.email.trim().toLowerCase(),
      mobile: payload.mobile.trim(),
    });
    return response.data;
  },

  confirmAccountDeletion: async (payload: {
    email: string;
    mobile: string;
    code: string;
  }): Promise<{ success?: boolean; message?: string; data?: any }> => {
    const response = await apiClient.post('/users/account-deletion/confirm', {
      email: payload.email.trim().toLowerCase(),
      mobile: payload.mobile.trim(),
      code: payload.code.trim(),
    });
    return response.data;
  },
};

