import { Platform } from 'react-native';
import Geolocation, { GeoPosition } from 'react-native-geolocation-service';
import notifee, {
  AndroidForegroundServiceType,
  AndroidImportance,
} from '@notifee/react-native';
import { riderService } from './riderService';
import { orderService } from './orderService';
import { requestRiderTripPermissions } from '../utils/locationHelper';

const LOCATION_CHANNEL_ID = 'smartdhobi_rider_tracking';
const FOREGROUND_NOTIFICATION_ID = 'smartdhobi_rider_active_trip';
const MIN_UPLOAD_INTERVAL_MS = 5200; // >= 5s spacing per Guide Section 7.2
const SESSION_COOLDOWN_MS = 10500; // > 10s cooldown per Guide Section 7.1

export interface RiderTrackingState {
  isTracking: boolean;
  orderId: string | null;
  taskType: 'pickup' | 'delivery' | null;
  assignmentVersion: number | null;
  leaseId: string | null;
  expiresAt: string | null;
  sequence: number;
  lastSentAt: string | null;
  lastError: string | null;
}

type StateListener = (state: RiderTrackingState) => void;

let foregroundServiceRegistered = false;
let foregroundStopResolver: (() => void) | null = null;

const ensureForegroundServiceRegistered = () => {
  if (Platform.OS !== 'android' || foregroundServiceRegistered) return;
  foregroundServiceRegistered = true;
  notifee.registerForegroundService(() => {
    return new Promise<void>((resolve) => {
      foregroundStopResolver = resolve;
    });
  });
};

class RiderTrackingService {
  private state: RiderTrackingState = {
    isTracking: false,
    orderId: null,
    taskType: null,
    assignmentVersion: null,
    leaseId: null,
    expiresAt: null,
    sequence: 0,
    lastSentAt: null,
    lastError: null,
  };

  private listeners = new Set<StateListener>();
  private watchId: number | null = null;
  private lastAcceptedUploadMs = 0;
  private lastSessionOpenedMs = 0;
  private backoffUntilMs = 0;
  private isUploading = false;
  private latestPendingPosition: GeoPosition | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  getState(): RiderTrackingState {
    return { ...this.state };
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitState(patch: Partial<RiderTrackingState>) {
    this.state = { ...this.state, ...patch };
    const snapshot = this.getState();
    this.listeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch {}
    });
  }

  private async startAndroidForegroundNotification(taskType: 'pickup' | 'delivery') {
    if (Platform.OS !== 'android') return;
    try {
      ensureForegroundServiceRegistered();
      await notifee.createChannel({
        id: LOCATION_CHANNEL_ID,
        name: 'Active Delivery Tracking',
        importance: AndroidImportance.LOW,
        vibration: false,
      });

      await notifee.displayNotification({
        id: FOREGROUND_NOTIFICATION_ID,
        title: `SmartDhobi ${taskType === 'pickup' ? 'Pickup' : 'Delivery'} Trip Active`,
        body: 'Sharing live GPS location for this order.',
        android: {
          channelId: LOCATION_CHANNEL_ID,
          asForegroundService: true,
          foregroundServiceTypes: [
            AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_LOCATION,
          ],
          ongoing: true,
          smallIcon: 'ic_launcher',
          pressAction: { id: 'default' },
        },
      });
    } catch (err) {
      console.warn('[RiderTracking] Foreground notification notice:', err);
    }
  }

  private async stopAndroidForegroundNotification() {
    if (Platform.OS !== 'android') return;
    try {
      if (foregroundStopResolver) {
        foregroundStopResolver();
        foregroundStopResolver = null;
      }
      await notifee.stopForegroundService();
      await notifee.cancelNotification(FOREGROUND_NOTIFICATION_ID);
    } catch {}
  }

  private hasValidLeaseFor(
    orderId: string,
    taskType: 'pickup' | 'delivery',
    assignmentVersion: number
  ): boolean {
    if (
      !this.state.leaseId ||
      this.state.orderId !== orderId ||
      this.state.taskType !== taskType ||
      this.state.assignmentVersion !== assignmentVersion
    ) {
      return false;
    }
    if (!this.state.expiresAt) return false;
    return new Date(this.state.expiresAt).getTime() - Date.now() > 60000;
  }

  async ensureSession(
    orderId: string,
    taskType: 'pickup' | 'delivery',
    assignmentVersion: number,
    forceNew = false
  ): Promise<boolean> {
    if (!forceNew && this.hasValidLeaseFor(orderId, taskType, assignmentVersion)) {
      return true;
    }

    const now = Date.now();
    const waitMs = SESSION_COOLDOWN_MS - (now - this.lastSessionOpenedMs);
    if (waitMs > 0) {
      this.emitState({
        lastError: `Please wait ${Math.ceil(waitMs / 1000)}s before rotating location session.`,
      });
      return false;
    }

    try {
      this.lastSessionOpenedMs = Date.now();
      const res = await riderService.openLocationSession(
        orderId,
        taskType,
        assignmentVersion
      );
      if (res?.success && res.data?.leaseId) {
        this.emitState({
          orderId,
          taskType,
          assignmentVersion: res.data.assignmentVersion ?? assignmentVersion,
          leaseId: res.data.leaseId,
          expiresAt: res.data.expiresAt,
          sequence: 0,
          lastError: null,
        });
        return true;
      }
      return false;
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message || err?.message || 'Unable to open location session';
      this.emitState({ lastError: msg });
      if (status === 401 || status === 403 || status === 404 || status === 409) {
        await this.stopTracking();
      }
      return false;
    }
  }

  async startTracking(
    orderId: string,
    taskType: 'pickup' | 'delivery',
    assignmentVersion: number
  ): Promise<boolean> {
    const perm = await requestRiderTripPermissions();
    if (perm !== true) {
      this.emitState({
        lastError:
          perm === 'BLOCKED'
            ? 'Location permission is blocked in settings.'
            : 'Precise location permission is required for live tracking.',
      });
      return false;
    }

    // Reuse existing valid lease if same order/leg/version and already watching
    if (
      this.state.isTracking &&
      this.hasValidLeaseFor(orderId, taskType, assignmentVersion) &&
      this.watchId !== null
    ) {
      return true;
    }

    // Stop any previous different order tracking before starting new one
    if (
      this.state.isTracking &&
      (this.state.orderId !== orderId ||
        this.state.taskType !== taskType ||
        this.state.assignmentVersion !== assignmentVersion)
    ) {
      await this.stopTracking();
    }

    const sessionOk = await this.ensureSession(orderId, taskType, assignmentVersion);
    if (!sessionOk) {
      return false;
    }

    await this.startAndroidForegroundNotification(taskType);
    this.emitState({ isTracking: true, lastError: null });

    if (this.watchId !== null) {
      Geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }

    this.watchId = Geolocation.watchPosition(
      (position) => {
        this.handlePosition(position);
      },
      (error) => {
        this.emitState({ lastError: error?.message || 'GPS signal unavailable' });
      },
      {
        enableHighAccuracy: true,
        distanceFilter: 0,
        interval: 5000,
        fastestInterval: 3000,
        forceRequestLocation: true,
        showLocationDialog: true,
        showsBackgroundLocationIndicator: true,
      }
    );

    return true;
  }

  async stopTracking() {
    if (this.watchId !== null) {
      Geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.latestPendingPosition = null;
    this.isUploading = false;
    this.lastAcceptedUploadMs = 0;
    this.backoffUntilMs = 0;

    await this.stopAndroidForegroundNotification();

    this.emitState({
      isTracking: false,
      orderId: null,
      taskType: null,
      assignmentVersion: null,
      leaseId: null,
      expiresAt: null,
      sequence: 0,
      lastError: null,
    });
  }

  private handlePosition(position: GeoPosition) {
    if (!this.state.isTracking) return;
    this.latestPendingPosition = position;
    this.scheduleFlush();
  }

  private scheduleFlush() {
    if (this.isUploading || !this.latestPendingPosition || !this.state.isTracking) {
      return;
    }

    const now = Date.now();
    const earliestAllowed = Math.max(
      this.lastAcceptedUploadMs + MIN_UPLOAD_INTERVAL_MS,
      this.backoffUntilMs
    );
    const delay = earliestAllowed - now;

    if (delay <= 0) {
      this.flushLatestPosition();
    } else if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flushTimer = null;
        this.flushLatestPosition();
      }, delay);
    }
  }

  private async flushLatestPosition() {
    if (this.isUploading || !this.state.isTracking) return;
    const position = this.latestPendingPosition;
    this.latestPendingPosition = null;
    if (!position) return;

    const { orderId, taskType, assignmentVersion, leaseId, sequence } = this.state;
    if (!orderId || !taskType || assignmentVersion === null || !leaseId) return;

    // Renew lease proactively if near expiry
    if (!this.hasValidLeaseFor(orderId, taskType, assignmentVersion)) {
      const renewed = await this.ensureSession(orderId, taskType, assignmentVersion, true);
      if (!renewed) return;
    }

    const { latitude, longitude, accuracy } = position.coords;
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      !Number.isFinite(accuracy) ||
      accuracy <= 0 ||
      accuracy > 10000
    ) {
      return;
    }

    // Discard stale fixes > 55s old so server doesn't reject with 400 (60s limit)
    const fixMs = typeof position.timestamp === 'number' ? position.timestamp : Date.now();
    if (Date.now() - fixMs > 55000) {
      return;
    }

    const nextSeq = sequence + 1;
    const recordedAt = new Date(fixMs).toISOString();

    this.isUploading = true;
    try {
      const res = await riderService.submitLocation(orderId, {
        taskType,
        assignmentVersion: this.state.assignmentVersion ?? assignmentVersion,
        leaseId: this.state.leaseId ?? leaseId,
        sequence: nextSeq,
        latitude,
        longitude,
        accuracyM: Number(accuracy.toFixed(1)),
        recordedAt,
      });

      this.emitState({ sequence: nextSeq, lastError: null });
      if (res?.data?.accepted) {
        this.lastAcceptedUploadMs = Date.now();
        this.emitState({
          lastSentAt: res.data.serverReceivedAt || new Date().toISOString(),
        });
      }
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = err?.response?.data?.message || err?.message || 'Location upload error';

      if (status === 429) {
        this.backoffUntilMs = Date.now() + 8000;
        this.emitState({ lastError: 'Rate limited; slowing GPS updates.' });
      } else if (status === 401 || status === 403 || status === 404) {
        this.emitState({ lastError: msg });
        await this.stopTracking();
      } else if (status === 409) {
        // Guide Section 7.2: Fetch order detail, verify role/leg/version/accepted/active/handoff,
        // only open new lease if eligible; otherwise stop uploading.
        await this.reconcileConflict(orderId, taskType);
      } else {
        this.emitState({ lastError: msg });
      }
    } finally {
      this.isUploading = false;
      if (this.latestPendingPosition && this.state.isTracking) {
        this.scheduleFlush();
      }
    }
  }

  private async reconcileConflict(orderId: string, taskType: 'pickup' | 'delivery') {
    try {
      const res = await orderService.getDetails(orderId);
      const order = res?.data;
      if (!order) {
        await this.stopTracking();
        return;
      }

      const orderStatus = (order.status || '').toLowerCase();
      if (['cancelled', 'delivered', 'completed'].includes(orderStatus)) {
        await this.stopTracking();
        return;
      }

      const leg = taskType === 'pickup' ? order.pickupRider : order.deliveryRider;
      const { store } = require('../redux/store');
      const user = store.getState()?.auth?.user;
      const myRiderId = String(user?.mainUserId || user?._id || '').trim();
      const legRiderId =
        typeof leg?.riderId === 'object' ? leg?.riderId?._id : leg?.riderId;

      const isMine =
        Boolean(legRiderId) && String(legRiderId).trim() === myRiderId;
      const isAccepted = leg?.response === 'accepted';
      const isTerminalLeg =
        leg?.status === 'dropped_at_dhobi' ||
        leg?.status === 'delivered' ||
        leg?.status === 'unassigned';
      const hasHandoff = Boolean(leg?.handoffRequired);

      if (!isMine || !isAccepted || isTerminalLeg || hasHandoff) {
        await this.stopTracking();
        return;
      }

      const freshVersion =
        typeof leg?.assignmentVersion === 'number' ? leg.assignmentVersion : 0;
      await this.ensureSession(orderId, taskType, freshVersion, true);
    } catch {
      await this.stopTracking();
    }
  }
}

export const riderTrackingService = new RiderTrackingService();
