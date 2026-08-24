import apiClient from './apiClient';

export interface NotificationItem {
    _id: string;
    user?: string;
    userId?: string;
    title?: string;
    message: string;
    isRead: boolean;
    type?: string;
    orderId?: any;
    data?: any;
    createdAt?: string;
    updatedAt?: string;
}

export interface UnreadCountResponse {
    success?: boolean;
    count: number;
}

export interface PaginationInfo {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
}

export interface NotificationsListResponse {
    success?: boolean;
    data: NotificationItem[];
    notifications?: NotificationItem[];
    unreadCount?: number;
    pagination?: PaginationInfo;
}

export const notificationService = {
    // GET /notification/unread-count
    getUnreadCount: async (): Promise<UnreadCountResponse> => {
        const response = await apiClient.get('/notification/unread-count');
        const resData = response.data;
        const count = typeof resData?.data?.unreadCount === 'number'
            ? resData.data.unreadCount
            : typeof resData?.data?.count === 'number'
            ? resData.data.count
            : typeof resData?.unreadCount === 'number'
            ? resData.unreadCount
            : typeof resData?.count === 'number'
            ? resData.count
            : 0;
        return { count };
    },

    // GET /notification/?page=1&limit=20
    getNotifications: async (page = 1, limit = 10): Promise<NotificationsListResponse> => {
        const response = await apiClient.get('/notification/', {
            params: { page, limit }
        });
        return response.data;
    },

    // PATCH /notification/read-all
    markAllAsRead: async () => {
        const response = await apiClient.patch('/notification/read-all');
        return response.data;
    },

    // PATCH /notification/{id}/read
    markAsRead: async (id: string) => {
        const response = await apiClient.patch(`/notification/${id}/read`);
        return response.data;
    },

    // PATCH /users/fcm-token - Register or clear FCM token
    registerFcmToken: async (fcmToken: string): Promise<{ success: boolean; message: string; data?: any }> => {
        const response = await apiClient.patch('/users/fcm-token', { fcmToken });
        return response.data;
    },

    clearFcmToken: async (): Promise<{ success: boolean; message: string; data?: any }> => {
        const response = await apiClient.patch('/users/fcm-token', { fcmToken: null });
        return response.data;
    },
};
