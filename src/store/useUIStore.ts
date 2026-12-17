import { create } from 'zustand';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title?: string;
  message: string;
  duration?: number;
}

export interface MapPickerResultPayload {
  targetKey: string;
  address: string;
  latitude: number;
  longitude: number;
  city?: string;
  timestamp: number;
}

interface UIState {
  globalLoading: boolean;
  toasts: ToastMessage[];
  mapPickerResult: MapPickerResultPayload | null;

  setGlobalLoading: (loading: boolean) => void;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  hideToast: (id: string) => void;
  clearToasts: () => void;
  setMapPickerResult: (result: MapPickerResultPayload) => void;
  clearMapPickerResult: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  globalLoading: false,
  toasts: [],
  mapPickerResult: null,

  setGlobalLoading: (globalLoading) => set({ globalLoading }),

  showToast: (toast) => {
    const id = Date.now().toString() + Math.random().toString().slice(2, 6);
    const newToast: ToastMessage = { ...toast, id, duration: toast.duration || 3500 };

    set((state) => ({ toasts: [...state.toasts, newToast] }));

    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, newToast.duration);
  },

  hideToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  clearToasts: () => set({ toasts: [] }),

  setMapPickerResult: (mapPickerResult) => set({ mapPickerResult }),

  clearMapPickerResult: () => set({ mapPickerResult: null }),
}));
