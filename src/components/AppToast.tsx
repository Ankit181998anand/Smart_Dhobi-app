import React from 'react';
import { Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUIStore, ToastMessage } from '../store/useUIStore';
import { COLORS, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../utils/constant';

export const AppToast: React.FC = () => {
  const toasts = useUIStore((state) => state.toasts);
  const hideToast = useUIStore((state) => state.hideToast);

  if (toasts.length === 0) return null;

  return (
    <SafeAreaView edges={['top']} pointerEvents="box-none" style={styles.container}>
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onClose={() => hideToast(toast.id)} />
      ))}
    </SafeAreaView>
  );
};

const ToastItem: React.FC<{ toast: ToastMessage; onClose: () => void }> = ({ toast, onClose }) => {
  const isError = toast.type === 'error';
  const isSuccess = toast.type === 'success';
  const isWarning = toast.type === 'warning';

  const bgColor = isError
    ? COLORS.RED_50
    : isSuccess
    ? COLORS.GREEN_50
    : isWarning
    ? COLORS.AMBER_50
    : COLORS.BLUE_50;

  const borderColor = isError
    ? COLORS.RED_300
    : isSuccess
    ? COLORS.GREEN_300
    : isWarning
    ? COLORS.AMBER_300
    : COLORS.BLUE_300;

  const textColor = isError
    ? COLORS.RED_800
    : isSuccess
    ? COLORS.GREEN_800
    : isWarning
    ? COLORS.AMBER_800
    : COLORS.BLUE_800;

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onClose}
      style={[
        styles.toastCard,
        { backgroundColor: bgColor, borderColor },
      ]}
    >
      {toast.title && <Text style={[styles.toastTitle, { color: textColor }]}>{toast.title}</Text>}
      <Text style={[styles.toastMessage, { color: textColor }]}>{toast.message}</Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 99999,
    elevation: 99999,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? 10 : 8,
    gap: 8,
  },
  toastCard: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    shadowColor: COLORS.BLACK,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 5,
  },
  toastTitle: {
    fontFamily: FONT_FAMILY_SEMIBOLD,
    fontSize: 13,
    marginBottom: 2,
  },
  toastMessage: {
    fontFamily: FONT_FAMILY_MEDIUM,
    fontSize: 12,
  },
});

export default AppToast;
