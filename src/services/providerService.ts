import { Provider, Analytics, Order, User } from '../types';
import apiClient from './apiClient';

export interface ProviderProfileResponse extends Partial<Provider> {
  success?: boolean;
  message?: string;
  data?: Provider;
  provider?: Provider;
  user?: User;
}

export interface ProviderListResponse {
  success?: boolean;
  total?: number;
  page?: number;
  pages?: number;
  data: Provider[];
  providers?: Provider[];
  pagination?: any;
}

export interface ProviderOrdersResponse {
  orders: Order[];
}

export const providerService = {
  create: async (payload: any): Promise<any> => {
    console.log('[PROVIDER REGISTER PAYLOAD]', JSON.stringify(payload, null, 2));
    const response = await apiClient.post('/providers/register', payload);
    return response.data;
  },

  verifyRegister: async (payload: any): Promise<any> => {
    console.log('[PROVIDER VERIFY REGISTER PAYLOAD]', JSON.stringify(payload, null, 2));
    const response = await apiClient.post('/providers/register/verify', payload);
    return response.data;
  },

  getNearby: async (params: { lat: number; long: number; city?: string; range?: number }): Promise<any> => {
    console.log('[PROVIDER SERVICE] getNearby API called with params:', JSON.stringify(params, null, 2));
    const response = await apiClient.get('/providers/nearby', { params });
    console.log('[PROVIDER SERVICE] getNearby API response success:', response.data?.success);
    return response.data;
  },

  getAll: async (params?: { lat?: number; lng?: number; radius?: number; search?: string; page?: number; limit?: number }): Promise<ProviderListResponse> => {
    const response = await apiClient.get('/providers', {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 10,
        ...params,
      },
    });
    return response.data;
  },

  getProfile: async (id: string): Promise<ProviderProfileResponse> => {
    const response = await apiClient.get(`/providers/profile/${id}`);
    return response.data;
  },

  updateProfile: async (id: string, payload: Partial<Provider>): Promise<ProviderProfileResponse> => {
    const response = await apiClient.patch(`/providers/profile/${id}`, payload);
    return response.data;
  },

  toggleActive: async (id: string): Promise<ProviderProfileResponse> => {
    const response = await apiClient.patch(`/providers/toggle-active/${id}`);
    return response.data;
  },

  getOrders: async (params?: { page?: number; limit?: number }): Promise<ProviderOrdersResponse> => {
    const response = await apiClient.get('/providers/orders', {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 10,
        ...params,
      },
    });
    return response.data;
  },

  updateOrderStatus: async (id: string, status: string): Promise<{ order: Order }> => {
    const response = await apiClient.patch(`/providers/order/${id}/status`, { status });
    return response.data;
  },

  getAnalytics: async (): Promise<{ success: boolean; data: Analytics }> => {
    const response = await apiClient.get('/providers/analytics');
    return response.data;
  },

  addService: async (id: string, payload: { category?: string; name: string; price: number | string }): Promise<ProviderProfileResponse> => {
    const response = await apiClient.post(`/providers/profile/${id}/services`, payload);
    return response.data;
  },

  updateService: async (id: string, serviceId: string, payload: any): Promise<ProviderProfileResponse> => {
    const response = await apiClient.patch(`/providers/profile/${id}/services/${serviceId}`, payload);
    return response.data;
  },

  deleteService: async (id: string, serviceId: string): Promise<ProviderProfileResponse> => {
    const response = await apiClient.delete(`/providers/profile/${id}/services/${serviceId}`);
    return response.data;
  },
};
