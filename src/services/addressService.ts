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
  getAll: async (): Promise<AddressListResponse> => {
    const response = await apiClient.get('/addresses');
    return response.data;
  },

  create: async (payload: {
    label: string;
    fullAddress: string;
    contactName?: string;
    contactMobile?: string;
    location: {
      coordinates: [number, number];
    };
    isDefault?: boolean;
  }): Promise<AddressResponse> => {
    const response = await apiClient.post('/addresses', payload);
    return response.data;
  },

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

  setDefault: async (id: string): Promise<AddressResponse> => {
    const response = await apiClient.patch(`/addresses/${id}/default`);
    return response.data;
  },

  delete: async (id: string): Promise<{ success: boolean; message: string }> => {
    const response = await apiClient.delete(`/addresses/${id}`);
    return response.data;
  },
};

