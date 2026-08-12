import apiClient from './apiClient';

export interface SettlementData {
  providerId: string;
  dhobiName: string;
  phone: string;
  pendingOrders: number;
  completedOrders: number;
  totalEarnings: number;
  paidAmount: number;
  remainingAmount: number;
  lastSettlementDate: string;
  settlementStatus: string;
}

export interface SettlementResponse {
  success: boolean;
  data: SettlementData;
}

export const settlementService = {
  getMySettlement: async (): Promise<SettlementResponse> => {
    const response = await apiClient.get('/settlement/my-settlement');
    return response.data;
  },
};
