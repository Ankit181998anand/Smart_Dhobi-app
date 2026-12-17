import { io, Socket } from 'socket.io-client';
import { SOCKET_ORIGIN } from '../utils/Base_URL';
import { TrackingSnapshot } from '../types';

export interface TrackingLocationEvent extends TrackingSnapshot {
  orderId?: string;
}

export interface TrackingStoppedEvent {
  orderId: string;
  taskType: 'pickup' | 'delivery';
  available: false;
  location: null;
  stale?: boolean;
  assignmentVersion?: number;
  recordedAt?: string | null;
  serverReceivedAt?: string | null;
  distanceMeters?: number | null;
  distanceType?: string;
  etaSeconds?: number | null;
  journeyStartedAt?: string | null;
}

export interface OrderTrackingHandlers {
  onSnapshot?: (snapshot: TrackingSnapshot) => void;
  onLocation?: (event: TrackingLocationEvent) => void;
  onTrackingStopped?: (event: TrackingStoppedEvent) => void;
  onUnavailable?: (message: string) => void;
  onReconnect?: () => void;
}

interface ActiveSubscription {
  key: string;
  orderId: string;
  taskType: 'pickup' | 'delivery';
  handlers: Set<OrderTrackingHandlers>;
}

const MAX_SUBSCRIPTIONS_PER_SOCKET = 6;

const decodeJwtExpSeconds = (token: string): number | null => {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const atobFn = (globalThis as { atob?: (data: string) => string }).atob;
    const jsonStr =
      typeof atobFn === 'function'
        ? atobFn(padded)
        : decodeBase64Fallback(padded);
    const parsed = JSON.parse(jsonStr);
    return typeof parsed?.exp === 'number' && Number.isFinite(parsed.exp)
      ? parsed.exp
      : null;
  } catch {
    return null;
  }
};

const decodeBase64Fallback = (input: string): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let output = '';
  let i = 0;
  const clean = input.replace(/[^A-Za-z0-9+/=]/g, '');
  while (i < clean.length) {
    const enc1 = chars.indexOf(clean.charAt(i++));
    const enc2 = chars.indexOf(clean.charAt(i++));
    const enc3 = chars.indexOf(clean.charAt(i++));
    const enc4 = chars.indexOf(clean.charAt(i++));
    const chr1 = (enc1 << 2) | (enc2 >> 4);
    const chr2 = ((enc2 & 15) << 4) | (enc3 >> 2);
    const chr3 = ((enc3 & 3) << 6) | enc4;
    output += String.fromCharCode(chr1);
    if (enc3 !== 64) output += String.fromCharCode(chr2);
    if (enc4 !== 64) output += String.fromCharCode(chr3);
  }
  return output;
};

class SocketService {
  private socket: Socket | null = null;
  private currentToken: string | null = null;
  private subscriptions = new Map<string, ActiveSubscription>();
  private notificationListeners = new Set<(notification: any) => void>();
  private seenNotificationIds = new Set<string>();
  private authWatcherInitialized = false;

  private isTokenValid(token: string | null): boolean {
    if (!token) return false;
    const exp = decodeJwtExpSeconds(token);
    if (exp === null) return true;
    const nowSec = Math.floor(Date.now() / 1000);
    return exp > nowSec + 5;
  }

  initAuthWatcher() {
    if (this.authWatcherInitialized) return;
    this.authWatcherInitialized = true;

    const { store } = require('../redux/store');
    const syncWithAuth = () => {
      const state = store.getState();
      const token: string | null = state?.auth?.token || null;
      const isAuth: boolean = Boolean(state?.auth?.isAuthenticated);
      if (isAuth && token && this.isTokenValid(token)) {
        this.connect(token);
      } else {
        this.disconnect();
      }
    };

    syncWithAuth();
    store.subscribe(syncWithAuth);
  }

  connect(token: string) {
    if (!this.isTokenValid(token)) {
      this.disconnect();
      return;
    }

    if (this.socket && this.currentToken === token) {
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return;
    }

    this.disconnect();
    this.currentToken = token;

    const socket = io(SOCKET_ORIGIN, {
      path: '/socket.io/',
      transports: ['websocket', 'polling'],
      auth: { token },
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 15000,
      autoConnect: true,
    });

    socket.on('connect', () => {
      // Re-subscribe all active screen tracking keys on connect/reconnect
      for (const sub of this.subscriptions.values()) {
        this.emitSubscribe(sub);
        sub.handlers.forEach((h) => h.onReconnect?.());
      }
    });

    socket.on('connect_error', (err: any) => {
      const msg = String(err?.message || '');
      if (
        msg.toLowerCase().includes('invalid or expired authentication') ||
        !this.isTokenValid(this.currentToken)
      ) {
        // Guide Section 8.1: Do not infinitely reconnect with an expired token
        this.disconnect();
      }
    });

    socket.on('disconnect', (reason: string) => {
      if (reason === 'io server disconnect' && !this.isTokenValid(this.currentToken)) {
        this.disconnect();
      }
    });

    socket.on('order:location', (payload: TrackingLocationEvent) => {
      if (!payload?.orderId || !payload?.taskType) return;
      const key = `${payload.orderId}:${payload.taskType}`;
      const sub = this.subscriptions.get(key);
      if (!sub) return;
      sub.handlers.forEach((h) => h.onLocation?.(payload));
    });

    socket.on('order:tracking-stopped', (payload: TrackingStoppedEvent) => {
      if (!payload?.orderId || !payload?.taskType) return;
      const key = `${payload.orderId}:${payload.taskType}`;
      const sub = this.subscriptions.get(key);
      if (!sub) return;
      sub.handlers.forEach((h) => h.onTrackingStopped?.(payload));
    });

    socket.on('receive-notification', (notification: any) => {
      const notifId = notification?._id ? String(notification._id) : null;
      if (notifId) {
        if (this.seenNotificationIds.has(notifId)) return;
        this.seenNotificationIds.add(notifId);
        if (this.seenNotificationIds.size > 200) {
          const first = this.seenNotificationIds.values().next().value;
          if (first) this.seenNotificationIds.delete(first);
        }
      }
      this.notificationListeners.forEach((cb) => {
        try {
          cb(notification);
        } catch {}
      });
    });

    this.socket = socket;
  }

  disconnect() {
    if (this.socket) {
      try {
        for (const sub of this.subscriptions.values()) {
          if (this.socket.connected) {
            this.socket.emit('order:unsubscribe', {
              orderId: sub.orderId,
              taskType: sub.taskType,
            });
          }
        }
        this.socket.removeAllListeners();
        this.socket.disconnect();
      } catch {}
      this.socket = null;
    }
    this.currentToken = null;
  }

  private emitSubscribe(sub: ActiveSubscription) {
    if (!this.socket || !this.socket.connected) return;
    this.socket.emit(
      'order:subscribe',
      { orderId: sub.orderId, taskType: sub.taskType },
      (ack: any) => {
        if (ack?.success && ack?.data) {
          sub.handlers.forEach((h) => h.onSnapshot?.(ack.data));
        } else if (ack && ack.success === false) {
          sub.handlers.forEach((h) =>
            h.onUnavailable?.(ack.message || 'Tracking subscription unavailable')
          );
        }
      }
    );
  }

  subscribeOrderTracking(
    orderId: string,
    taskType: 'pickup' | 'delivery',
    handlers: OrderTrackingHandlers
  ): () => void {
    this.initAuthWatcher();
    const key = `${orderId}:${taskType}`;
    let sub = this.subscriptions.get(key);

    if (!sub) {
      if (this.subscriptions.size >= MAX_SUBSCRIPTIONS_PER_SOCKET) {
        // Evict oldest subscription to respect server cap of 6 per socket
        const oldestKey = this.subscriptions.keys().next().value;
        if (oldestKey) {
          const old = this.subscriptions.get(oldestKey);
          if (old && this.socket?.connected) {
            this.socket.emit('order:unsubscribe', {
              orderId: old.orderId,
              taskType: old.taskType,
            });
          }
          this.subscriptions.delete(oldestKey);
        }
      }
      sub = {
        key,
        orderId,
        taskType,
        handlers: new Set([handlers]),
      };
      this.subscriptions.set(key, sub);
      this.emitSubscribe(sub);
    } else {
      sub.handlers.add(handlers);
      if (this.socket?.connected) {
        this.emitSubscribe(sub);
      }
    }

    return () => {
      const existing = this.subscriptions.get(key);
      if (!existing) return;
      existing.handlers.delete(handlers);
      if (existing.handlers.size === 0) {
        this.subscriptions.delete(key);
        if (this.socket?.connected) {
          this.socket.emit('order:unsubscribe', { orderId, taskType });
        }
      }
    };
  }

  onNotification(listener: (notification: any) => void): () => void {
    this.initAuthWatcher();
    this.notificationListeners.add(listener);
    return () => {
      this.notificationListeners.delete(listener);
    };
  }
}

export const socketService = new SocketService();
