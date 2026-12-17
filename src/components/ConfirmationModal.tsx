import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TouchableWithoutFeedback,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SvgXml } from 'react-native-svg';
import COLORS, {
  FONT_FAMILY_BOLD,
  FONT_FAMILY_EXTRABOLD,
  FONT_FAMILY_MEDIUM,
  FONT_FAMILY_SEMIBOLD,
} from '../utils/constant';
import { SVG_ICON } from '../assets/Svg/svgIcon';

export type ConfirmationVariant = 'primary' | 'danger' | 'warning' | 'success';

interface ConfirmationModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmationVariant;
  icon?: string;
  loading?: boolean;
  hideCancel?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

const VARIANT_CONFIG: Record<
  ConfirmationVariant,
  {
    iconBg: string;
    iconColor: string;
    gradient: [string, string];
    defaultIcon: (color: string) => string;
  }
> = {
  primary: {
    iconBg: COLORS.PURPLE_50,
    iconColor: COLORS.PURPLE_600,
    gradient: [COLORS.PURPLE_600, COLORS.PINK_600],
    defaultIcon: SVG_ICON.Check_Circle,
  },
  danger: {
    iconBg: COLORS.RED_50,
    iconColor: COLORS.RED_600,
    gradient: [COLORS.RED_600, COLORS.RED_700],
    defaultIcon: SVG_ICON.Trash_Icon,
  },
  warning: {
    iconBg: COLORS.AMBER_50,
    iconColor: COLORS.AMBER_600,
    gradient: [COLORS.AMBER_600, COLORS.AMBER_700],
    defaultIcon: SVG_ICON.secure_Icon,
  },
  success: {
    iconBg: COLORS.GREEN_50,
    iconColor: COLORS.GREEN_600,
    gradient: [COLORS.GREEN_600, COLORS.GREEN_700],
    defaultIcon: SVG_ICON.Check_Circle,
  },
};

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  visible,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'primary',
  icon,
  loading = false,
  hideCancel = false,
  onConfirm,
  onCancel,
}) => {
  const cfg = VARIANT_CONFIG[variant];
  const resolvedIcon = icon || cfg.defaultIcon(cfg.iconColor);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!loading) onCancel();
      }}
    >
      <TouchableWithoutFeedback
        onPress={() => {
          if (!loading) onCancel();
        }}
      >
        <View style={styles.overlay}>
          <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
            <View style={styles.card}>
              <View style={[styles.iconBadge, { backgroundColor: cfg.iconBg }]}>
                <SvgXml xml={resolvedIcon} width={26} height={26} />
              </View>

              <Text style={styles.title}>{title}</Text>
              <Text style={styles.message}>{message}</Text>

              <View style={styles.actionsRow}>
                {!hideCancel && (
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={onCancel}
                    disabled={loading}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.cancelBtnText}>{cancelText}</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.confirmBtnWrapper, hideCancel && { flex: 1 }]}
                  onPress={onConfirm}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={cfg.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.confirmGradient}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color={COLORS.WHITE} />
                    ) : (
                      <Text style={styles.confirmBtnText}>{confirmText}</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.WHITE,
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: 'center',
    shadowColor: COLORS.BLACK,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 12,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.GRAY_900,
    textAlign: 'center',
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_600,
    textAlign: 'center',
    marginBottom: 22,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.GRAY_200,
    backgroundColor: COLORS.GRAY_50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_700,
  },
  confirmBtnWrapper: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  confirmGradient: {
    paddingVertical: 13,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  confirmBtnText: {
    fontSize: 14,
    fontFamily: FONT_FAMILY_BOLD,
    color: COLORS.WHITE,
  },
});

export default ConfirmationModal;
