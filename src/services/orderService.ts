import { Order, RefundHistoryResponse, TrackingSnapshot } from '../types';
import apiClient from './apiClient';

export interface OrderResponse {
  success: boolean;
  message: string;
  data: Order;
}

export interface OrderListResponse {
  success: boolean;
  message: string;
  data: Order[];
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface PaymentInitiateResponse {
  success: boolean;
  message: string;
  data: {
    razorpayOrderId: string;
    key: string;
    amount: number;
    currency: string;
    order?: {
      _id: string;
      orderId: string;
      customerName?: string;
      customerEmail?: string;
      customerContact?: string;
    };
  };
}

export interface CreateOrderPayload {
  providerId: string;
  services: {
    name: string;
    quantity: number;
    price?: number;
    serviceId?: string;
    _id?: string;
  }[];
  pickupAddress: string;
  deliveryAddress?: string;
  pickupTime: string;
  deliveryTime: string;
  amount: number;
  paymentMethod: 'online' | 'cod' | string;
  deliveryNotes?: string;
  pickupLocation?: {
    type: 'Point' | string;
    coordinates: number[];
  };
  [key: string]: any;
}

export const orderService = {
  create: async (payload: CreateOrderPayload | any): Promise<OrderResponse> => {
    const response = await apiClient.post('/orders/create', payload);
    return response.data;
  },

  initiatePayment: async (payload: { orderId: string }): Promise<PaymentInitiateResponse> => {
    const response = await apiClient.post('/orders/create-razorpay-order', payload);
    return response.data;
  },

  verifyPayment: async (payload: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }): Promise<any> => {
    const response = await apiClient.post('/orders/verify-payment', payload);
    return response.data;
  },

  getUserOrders: async (userId: string, params?: { page?: number; limit?: number }): Promise<OrderListResponse> => {
    const response = await apiClient.get(`/orders/userOrders/${userId}`, {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 10,
        ...params,
      },
    });
    return response.data;
  },

  getDhobiOrders: async (userId: string, params?: { page?: number; limit?: number }): Promise<OrderListResponse> => {
    const response = await apiClient.get(`/orders/dhobiOrders/${userId}`, {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 10,
        ...params,
      },
    });
    return response.data;
  },

  startWashing: async (id: string): Promise<OrderResponse> => {
    const response = await apiClient.post(`/orders/${id}/start-washing`);
    return response.data;
  },

  cancelOrder: async (id: string, reason?: string): Promise<OrderResponse> => {
    const response = await apiClient.post(`/orders/${id}/cancel`, reason ? { reason } : {});
    return response.data;
  },

  searchOrders: async (params?: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: string;
    customerId?: string;
    dhobiId?: string;
    riderId?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<OrderListResponse> => {
    console.log('[ORDER SERVICE] searchOrders API called with params:', JSON.stringify(params, null, 2));
    const response = await apiClient.get('/orders/search', { params });
    console.log('[ORDER SERVICE] searchOrders API response success:', response.data?.success);
    return response.data;
  },

  acceptOrder: async (id: string): Promise<OrderResponse> => {
    const response = await apiClient.post(`/orders/${id}/accept`);
    return response.data;
  },

  rejectOrder: async (id: string, reason?: string): Promise<OrderResponse> => {
    const response = await apiClient.post(`/orders/${id}/reject`, reason ? { reason } : {});
    return response.data;
  },

  markReadyForDelivery: async (id: string): Promise<OrderResponse> => {
    const response = await apiClient.post(`/orders/${id}/ready-for-delivery`);
    return response.data;
  },

  updateStatus: async (id: string, status: string): Promise<OrderResponse> => {
    const response = await apiClient.patch(`/orders/${id}/status`, { status });
    return response.data;
  },

  getDetails: async (id: string): Promise<OrderResponse> => {
    const response = await apiClient.get(`/orders/${id}`);
    return response.data;
  },

  getPaymentStatus: async (orderId: string): Promise<{
    success: boolean;
    data: {
      orderId: string;
      amount: number;
      orderStatus: string;
      paymentStatus: string;
      paidAt: string | null;
    };
  }> => {
    const response = await apiClient.get(`/orders/payment-status/${orderId}`);
    return response.data;
  },

  getTracking: async (
    orderId: string,
    taskType: 'pickup' | 'delivery'
  ): Promise<{ success: boolean; data: TrackingSnapshot }> => {
    const response = await apiClient.get(`/orders/${orderId}/tracking`, {
      params: { taskType },
    });
    return response.data;
  },

  refund: async (payload: { orderId: string; amount: string; reason: string }): Promise<any> => {
    const response = await apiClient.post('/orders/refund', payload);
    return response.data;
  },

  getTimeline: async (orderId: string): Promise<{ success: boolean; data: any[] }> => {
    const response = await apiClient.get(`/orders/${orderId}/timeline`);
    return response.data;
  },

  reviewCancellationRequest: async (
    id: string,
    payload: { decision: 'approved' | 'rejected'; remarks?: string }
  ): Promise<any> => {
    const response = await apiClient.patch(`/orders/${id}/cancellation-request`, payload);
    return response.data;
  },

  requestRefund: async (orderId: string, reason: string): Promise<any> => {
    const response = await apiClient.post(`/orders/${orderId}/refund-request`, { reason });
    return response.data;
  },

  getRefundRequest: async (orderId: string): Promise<any> => {
    const response = await apiClient.get(`/orders/${orderId}/refund-request`);
    return response.data;
  },

  getRefundHistory: async (params?: { page?: number; limit?: number }): Promise<RefundHistoryResponse> => {
    const response = await apiClient.get('/orders/refund-history', {
      params: {
        page: params?.page || 1,
        limit: params?.limit || 20,
      },
    });
    return response.data;
  },
};
