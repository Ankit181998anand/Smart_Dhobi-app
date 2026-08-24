import { SavedAddress } from '../types';
import apiClient from './apiClient';

export interface AddressResponse {
  success: boolean;
  message?: string;
  data: SavedAddress;
}

export interface AddressListResponse {
  success: boolean;
  message?: string;
  data: SavedAddress[];
}

export const addressService = {
  // 1. GET /api/addresses
  getAll: async (): Promise<AddressListResponse> => {
    const response = await apiClient.get('/addresses');
    return response.data;
  },

  // 2. POST /api/addresses
  create: async (payload: {
    label: string;
    fullAddress: string;
    contactName?: string;
    contactMobile?: string;
    location: {
      coordinates: [number, number]; // [longitude, latitude]
    };
    isDefault?: boolean;
  }): Promise<AddressResponse> => {
    const response = await apiClient.post('/addresses', payload);
    return response.data;
  },

  // 3. PATCH /api/addresses/:id
  update: async (id: string, payload: Partial<{
    label: string;
    fullAddress: string;
    contactName?: string;
    contactMobile?: string;
    location: {
      coordinates: [number, number];
    };
    isDefault?: boolean;
  }>): Promise<AddressResponse> => {
    const response = await apiClient.patch(`/addresses/${id}`, payload);
    return response.data;
  },

  // 4. PATCH /api/addresses/:id/default
  setDefault: async (id: string): Promise<AddressResponse> => {
    const response = await apiClient.patch(`/addresses/${id}/default`);
    return response.data;
  },

  // 5. DELETE /api/addresses/:id
  delete: async (id: string): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.delete(`/addresses/${id}`);
    return response.data;
  },
};
