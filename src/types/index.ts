export interface User {
  _id: string;
  name: string;
  email: string;
  mobile: string;
  role: 'user' | 'customer' | 'dhobi' | 'rider' | 'admin';
  mainUserId?: string;
  serviceAreas?: string;
  profilePicture?: string;
  location?: {
    type?: string;
    coordinates: number[];
  };
  isVerified?: boolean;
}

export interface Service {
  _id: string;
  name: string;
  category?: string;
  price: number;
  description?: string;
  isActive?: boolean;
}

export interface Provider {
  _id: string;
  userId?: string | User;
  name: string;
  owner?: string;
  email: string;
  mobile: string;
  address?: string;
  serviceAreas?: string;
  location?: {
    type?: string;
    coordinates: number[];
  };
  commissionRate?: number;
  services: Service[];
  pricing?: Record<string, number>;
  rating?: number;
  totalReviews?: number;
  ordersCompleted?: number;
  images?: string[];
  isApproved?: 'pending' | 'approved' | 'rejected' | string;
  isActive?: boolean;
  earnings?: string | number;
  dhobiId?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrderItem {
  serviceId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  _id: string;
  orderId: string;
  userId: User | any;
  providerId: Provider | any;
  services: {
    name: string;
    quantity: number;
    price?: number;
    unitPrice?: number;
    dhobiPrice?: number;
    totalDhobiPrice?: number;
    customerPrice?: number;
    totalCustomerPrice?: number;
    totalPrice?: number;
    dealerPrice?: number;
    category?: string;
    _id?: string;
  }[];
  amount?: number | string;
  customerAmount?: number | string;
  dhobiAmount?: number | string;
  totalAmount?: number | string;
  totalPrice?: number | string;
  status: string;
  paymentStatus: string;
  pickupAddress: string;
  deliveryAddress: string;
  pickupTime: string;
  deliveryTime: string;
  deliveryNotes?: string;
  pickupLocation?: {
    type: 'Point' | string;
    coordinates: number[];
  };
  deliveryLocation?: {
    type: 'Point' | string;
    coordinates: number[];
  };
  createdAt: string;
  updatedAt: string;
  razorpayOrderId?: string;
  pickupRider?: any;
  deliveryRider?: any;
  proofImages?: {
    pickup?: string[];
    delivery?: string[];
  };
  locations?: {
    customer?: { address: string; latitude: number; longitude: number };
    dhobi?: { address: string; latitude: number; longitude: number };
  };
  route?: {
    pickup?: { from: string; to: string };
    delivery?: { from: string; to: string };
  };
  cancelledBy?: 'customer' | 'dhobi' | 'admin' | string;
  cancellationRequest?: {
    status: 'pending' | 'approved' | 'rejected' | string;
    reason?: string;
    requestedAt?: string;
    requestedBy?: string;
    reviewedAt?: string;
    reviewRemarks?: string;
  };
  paymentMethod?: 'online' | 'cod' | 'cash' | string;
  cashCollection?: {
    amount: number;
    status: 'pending' | 'cash_collected' | 'completed' | string;
    collectedAt?: string | null;
  };
  cashCollectedAt?: string;
  cashCollectedBy?: string;
  refundStatus?: 'requested' | 'processing' | 'completed' | 'rejected' | 'failed' | string;
  refundRequest?: RefundItem;
}

export interface RefundItem {
  _id: string;
  orderId: {
    _id: string;
    orderId: string;
    status: string;
    paymentStatus: string;
    refundStatus?: string;
  } | string;
  requestedAmount: number;
  refundedAmount?: number;
  refundAmount?: number;
  status: 'requested' | 'processing' | 'completed' | 'rejected' | 'failed' | string;
  refundStatus?: string;
  reason?: string;
  remarks?: string;
  requestedAt?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  razorpayRefundId?: string;
}

export interface RefundHistoryResponse {
  success: boolean;
  message?: string;
  data: RefundItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface CancellationRequest {
  status: 'pending' | 'approved' | 'rejected' | string;
  reason?: string;
  requestedAt?: string;
  requestedBy?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
}

export interface Analytics {
  totalOrders: number;
  pendingOrders?: number;
  completedOrders: number;
  cancelledOrders?: number;
  totalEarnings?: number;
  totalRevenue?: number;
  monthlyRevenue?: number | any[];
  rating: number;
  ordersCompleted?: number;
  activeServices?: number;
  statusBreakdown?: {
    pending?: number;
    accepted?: number;
    in_progress?: number;
    ready?: number;
    delivered?: number;
    cancelled?: number;
  };
}

export interface Address {
  _id: string;
  title: string;
  address: string;
  isDefault: boolean;
}

export interface SavedAddress {
  _id: string;
  label: 'home' | 'work' | 'other' | string;
  fullAddress: string;
  contactName?: string;
  contactMobile?: string;
  location: {
    type?: string;
    coordinates: [number, number];
  };
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface RiderProfile {
  _id: string;
  riderId?: number;
  userId?: string | User;
  name: string;
  email: string;
  mobile: string;
  address?: string;
  serviceAreas?: string;
  location?: {
    type?: string;
    coordinates: number[];
  };
  vehicleType?: 'bike' | 'scooter' | 'ev' | 'other' | string;
  vehicleNumber?: string;
  licenseNumber?: string;
  rating?: number;
  deliveriesCompleted?: number;
  isApproved?: 'pending' | 'approved' | 'rejected' | string;
  isActive?: boolean;
  isAvailable?: boolean;
  isDefault?: boolean;
  workingDays?: number[];
  workingHours?: {
    start: string;
    end: string;
  };
  documents?: {
    licenseImage?: string;
    vehicleImage?: string;
    rcDocument?: string;
    insuranceDoc?: string;
  };
  joinDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RiderTask {
  taskType: 'pickup' | 'delivery';
  orderId: string;
  orderCode: string;
  from: string;
  fromLocation?: {
    type: string;
    coordinates: number[];
  };
  to: string;
  toLocation?: {
    type: string;
    coordinates: number[];
  };
  customerName?: string;
  customerMobile?: string;
  userName?: string;
  userMobile?: string;
  name?: string;
  mobile?: string;
  phone?: string;
  dhobiName?: string;
  dhobiMobile?: string;
  status: 'assigned' | 'arrived' | 'picked_up' | 'dropped_at_dhobi' | 'picked_up_from_dhobi' | 'delivered';
  assignedAt?: string;
  response: 'pending' | 'accepted' | 'declined';
  respondedAt?: string | null;
  scheduledAt?: string;
  pickupTime?: string;
  deliveryTime?: string;
  orderStatus: string;
  itemCount: number;
  deliveryNotes?: string;
  deliveredAt?: string;
  droppedAt?: string;
  completedAt?: string;
  updatedAt?: string;
}

export interface RiderAnalytics {
  totalTasksAssigned: number;
  totalTasksCompleted: number;
  pickupsAssigned: number;
  pickupsDone: number;
  deliveriesAssigned: number;
  deliveriesDone: number;
  rating: number;
  deliveriesCompleted: number;
}
