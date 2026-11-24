import { useUIStore, ToastMessage } from '../store/useUIStore';

export const showToast = (toast: Omit<ToastMessage, 'id'>) => {
  useUIStore.getState().showToast(toast);
};

export const showToastError = (titleOrMessage: string, message?: string, _options?: any) => {
  useUIStore.getState().showToast({
    type: 'error',
    title: message ? titleOrMessage : undefined,
    message: message || titleOrMessage,
  });
};

export const showToastSuccess = (titleOrMessage: string, message?: string, _options?: any) => {
  useUIStore.getState().showToast({
    type: 'success',
    title: message ? titleOrMessage : undefined,
    message: message || titleOrMessage,
  });
};

export const showToastWarning = (titleOrMessage: string, message?: string, _options?: any) => {
  useUIStore.getState().showToast({
    type: 'warning',
    title: message ? titleOrMessage : undefined,
    message: message || titleOrMessage,
  });
};

export const showToastInfo = (titleOrMessage: string, message?: string, _options?: any) => {
  useUIStore.getState().showToast({
    type: 'info',
    title: message ? titleOrMessage : undefined,
    message: message || titleOrMessage,
  });
};

export const showValidationToast = (
  customTitle: string = 'Required Fields Missing',
  description: string = 'Please fill all mandatory fields to proceed.'
) => {
  showToastWarning(customTitle, description);
};
