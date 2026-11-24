import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { FONT_FAMILY_SEMIBOLD } from '../utils/constant';
import {
  getOrderStatusColor,
  getRiderTaskStatusColor,
  getRiderResponseColor,
  getPaymentStatusColor,
  getApprovalStatusColor,
  getActiveDutyColor,
  getSettlementStatusColor,
  StatusColorPair,
} from '../utils/statusColors';

export type StatusCategory =
  | 'order'
  | 'riderTask'
  | 'riderResponse'
  | 'payment'
  | 'approval'
  | 'activeDuty'
  | 'settlement';

interface StatusBadgeProps {
  status: string | boolean | undefined | null;
  category?: StatusCategory;
  label?: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
  size?: 'sm' | 'md' | 'lg';
}

const resolveColors = (status: string | boolean | undefined | null, category: StatusCategory): StatusColorPair => {
  if (category === 'activeDuty') {
    return getActiveDutyColor(Boolean(status));
  }
  const s = status ? String(status) : '';
  switch (category) {
    case 'order':
      return getOrderStatusColor(s);
    case 'riderTask':
      return getRiderTaskStatusColor(s);
    case 'riderResponse':
      return getRiderResponseColor(s);
    case 'payment':
      return getPaymentStatusColor(s);
    case 'approval':
      return getApprovalStatusColor(s);
    case 'settlement':
      return getSettlementStatusColor(s);
    default:
      return getOrderStatusColor(s);
  }
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  category = 'order',
  label,
  style,
  textStyle,
  size = 'md',
}) => {
  const colors = resolveColors(status, category);

  const displayLabel = label || (
    category === 'activeDuty'
      ? (status ? 'ONLINE' : 'OFFLINE')
      : String(status || 'UNKNOWN').replace(/_/g, ' ').toUpperCase()
  );

  const sizeStyle = size === 'sm' ? styles.sizeSm : size === 'lg' ? styles.sizeLg : styles.sizeMd;
  const textSizeStyle = size === 'sm' ? styles.textSm : size === 'lg' ? styles.textLg : styles.textMd;

  return (
    <View
      style={[
        styles.badge,
        sizeStyle,
        {
          backgroundColor: colors.background,
          borderColor: colors.border || colors.background,
        },
        style,
      ]}
    >
      <Text style={[styles.text, textSizeStyle, { color: colors.text }, textStyle]}>
        {displayLabel}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sizeSm: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sizeMd: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sizeLg: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  text: {
    fontFamily: FONT_FAMILY_SEMIBOLD,
    textAlign: 'center',
  },
  textSm: {
    fontSize: 10,
    letterSpacing: 0.3,
  },
  textMd: {
    fontSize: 11,
    letterSpacing: 0.4,
  },
  textLg: {
    fontSize: 12,
    letterSpacing: 0.5,
  },
});

export default StatusBadge;
