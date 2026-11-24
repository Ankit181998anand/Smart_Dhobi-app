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

    getNotifications: async (page = 1, limit = 10): Promise<NotificationsListResponse> => {
        const response = await apiClient.get('/notification/', {
            params: { page, limit }
        });
        return response.data;
    },

    markAllAsRead: async () => {
        const response = await apiClient.patch('/notification/read-all');
        return response.data;
    },

    markAsRead: async (id: string) => {
        const response = await apiClient.patch(`/notification/${id}/read`);
        return response.data;
    },

    registerFcmToken: async (fcmToken: string, customToken?: string): Promise<{ success: boolean; message: string; data?: any }> => {
        const config: any = {};
        if (customToken) {
            config.headers = {
                Authorization: `Bearer ${customToken}`,
            };
        }
        const response = await apiClient.patch('/users/fcm-token', { fcmToken }, config);
        return response.data;
    },

    clearFcmToken: async (customToken?: string): Promise<{ success: boolean; message: string; data?: any }> => {
        const config: any = {};
        if (customToken) {
            config.headers = {
                Authorization: `Bearer ${customToken}`,
            };
        }
        const response = await apiClient.patch('/users/fcm-token', { fcmToken: null }, config);
        return response.data;
    },
};

