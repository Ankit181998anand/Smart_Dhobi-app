import apiClient from './apiClient';
import { RiderProfile, RiderTask, RiderAnalytics, Order } from '../types';
import { Platform } from 'react-native';

export const riderService = {
  getProfile: async (id: string): Promise<{ success: boolean; data: RiderProfile }> => {
    const response = await apiClient.get(`/riders/profile/${id}`);
    return response.data;
  },

  updateProfile: async (id: string, data: Partial<RiderProfile>): Promise<{ success: boolean; data: RiderProfile }> => {
    const response = await apiClient.patch(`/riders/profile/${id}`, data);
    return response.data;
  },

  toggleActive: async (id: string): Promise<{ success: boolean; message: string; data: { isActive: boolean } }> => {
    const response = await apiClient.patch(`/riders/toggle-active/${id}`);
    return response.data;
  },

  updateSchedule: async (
    id: string,
    schedule: { workingDays?: number[]; workingHours?: { start: string; end: string } }
  ): Promise<{ success: boolean; data: RiderProfile }> => {
    const response = await apiClient.patch(`/riders/schedule/${id}`, schedule);
    return response.data;
  },

  uploadDocument: async (
    id: string,
    type: 'licenseImage' | 'vehicleImage' | 'rcDocument' | 'insuranceDoc',
    file: { uri: string; type?: string; name?: string }
  ): Promise<{ success: boolean; data: RiderProfile }> => {
    if (file.uri.startsWith('http://') || file.uri.startsWith('https://')) {
      const response = await apiClient.post(`/riders/documents/${id}`, {
        type,
        imageUrl: file.uri,
      });
      return response.data;
    }

    const formData = new FormData();
    formData.append('type', type);
    const cleanUri = Platform.OS === 'android' && !file.uri.startsWith('content://') && !file.uri.startsWith('file://')
      ? `file://${file.uri}`
      : file.uri;

    formData.append('image', {
      uri: cleanUri,
      type: file.type || 'image/jpeg',
      name: file.name || `${type}_${Date.now()}.jpg`,
    } as any);

    const response = await apiClient.post(`/riders/documents/${id}`, formData, {
      headers: {
        'Accept': 'application/json',
      },
      transformRequest: [(data) => data],
    });
    return response.data;
  },

  getTasks: async (
    status?: 'pending' | 'active' | 'completed' | string,
    params?: { page?: number; limit?: number; pageSize?: number }
  ): Promise<{
    success: boolean;
    data: RiderTask[];
    pagination?: {
      currentPage?: number;
      page?: number;
      pageSize?: number;
      limit?: number;
      totalItems?: number;
      totalPages?: number;
      hasNextPage?: boolean;
      hasPreviousPage?: boolean;
    };
  }> => {
    const queryParams: Record<string, any> = {};
    if (status && status !== 'all') {
      queryParams.status = status;
    }
    if (params?.page) {
      queryParams.page = params.page;
    }
    if (params?.limit || params?.pageSize) {
      const size = params?.pageSize || params?.limit || 20;
      queryParams.limit = size;
      queryParams.pageSize = size;
    }
    const response = await apiClient.get('/riders/tasks', { params: queryParams });
    return response.data;
  },

  respondTask: async (
    orderId: string,
    taskType: 'pickup' | 'delivery',
    responseVal: 'accepted' | 'declined'
  ): Promise<{ success: boolean; message: string; data: any }> => {
    const response = await apiClient.patch(`/riders/order/${orderId}/respond`, {
      taskType,
      response: responseVal,
    });
    return response.data;
  },

  updateTripStatus: async (
    orderId: string,
    taskType: 'pickup' | 'delivery',
    status: string
  ): Promise<{ success: boolean; message: string; data: any }> => {
    const response = await apiClient.patch(`/riders/order/${orderId}/trip-status`, {
      taskType,
      status,
    });
    return response.data;
  },

  uploadProofImage: async (
    orderId: string,
    taskType: 'pickup' | 'delivery',
    file: { uri: string; type?: string; name?: string }
  ): Promise<{ success: boolean; message: string; data: { imageUrl: string; proofImages: any } }> => {
    const formData = new FormData();
    formData.append('taskType', taskType);
    const cleanUri = Platform.OS === 'android' && !file.uri.startsWith('content://') && !file.uri.startsWith('file://') && !file.uri.startsWith('http://') && !file.uri.startsWith('https://')
      ? `file://${file.uri}`
      : file.uri;

    formData.append('image', {
      uri: cleanUri,
      type: file.type || 'image/jpeg',
      name: file.name || `proof_${taskType}_${Date.now()}.jpg`,
    } as any);

    const response = await apiClient.post(`/riders/order/${orderId}/proof-image`, formData, {
      headers: {
        'Accept': 'application/json',
      },
      transformRequest: [(data) => data],
    });
    return response.data;
  },

  getOrderDetails: async (orderId: string): Promise<{ success: boolean; data: Order }> => {
    const response = await apiClient.get(`/orders/${orderId}`);
    return response.data;
  },

  getOrderTimeline: async (orderId: string): Promise<{ success: boolean; data: any[] }> => {
    const response = await apiClient.get(`/orders/${orderId}/timeline`);
    return response.data;
  },

  getOrderHistory: async (params?: {
    page?: number;
    limit?: number;
    status?: 'all' | 'completed' | 'cancelled' | string;
    search?: string;
  }): Promise<{ success: boolean; total: number; page: number; pages: number; data: Order[] }> => {
    const response = await apiClient.get('/riders/order-history', { params });
    return response.data;
  },

  getAnalytics: async (): Promise<{ success: boolean; data: RiderAnalytics }> => {
    const response = await apiClient.get('/riders/analytics');
    return response.data;
  },

  collectCash: async (orderId: string): Promise<{
    success: boolean;
    message: string;
    data: {
      orderId: string;
      paymentStatus: string;
      amount: number;
      collectedAt: string;
    };
  }> => {
    const response = await apiClient.patch(`/riders/order/${orderId}/collect-cash`, {});
    return response.data;
  },
};

