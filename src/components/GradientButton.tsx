import React from 'react';
import {
  TouchableOpacity,
  Text,
  View,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ImageStyle,
  ActivityIndicator,
} from 'react-native';
import { FONT_FAMILY_REGULAR } from '../utils/constant';
import { SvgXml } from 'react-native-svg';

type ButtonType = 'filled' | 'outlined';

interface GradientButtonProps {
  title: string;
  onPress: () => void;
  type?: ButtonType;
  containerStyle?: ViewStyle;
  textStyle?: TextStyle;
  iconStyle?: ImageStyle;
  icon?: string;
  rightIcon?: string;
  iconColor?: string;
  rightIconColor?: string;
  loading?: boolean;
  disabled?: boolean;
  gradientColors?: string[];
}

const GradientButton: React.FC<GradientButtonProps> = ({
  title,
  icon,
  rightIcon,
  onPress,
  type = 'filled',
  containerStyle,
  textStyle,
  iconStyle,
  loading = false,
  disabled = false,
  gradientColors,
}) => {

  const content = loading ? (
    <ActivityIndicator size="small" color={type === 'outlined' ? '#6D28D9' : '#fff'} />
  ) : (
    <View style={styles.content}>
      {icon && (
        <SvgXml
          xml={icon}
          width={20}
          height={20}
          style={[styles.icon, iconStyle]}
        />
      )}
      <Text
        style={[
          styles.text,
          type === 'outlined' ? styles.outlinedText : styles.filledText,
          textStyle,
        ]}
      >
        {title}
      </Text>
      {rightIcon && (
        <SvgXml
          xml={rightIcon}
          width={18}
          height={18}
          style={styles.arrowIcon}
        />
      )}
    </View>
  );

  if (type === 'outlined') {
    return (
      <TouchableOpacity
        onPress={!loading && !disabled ? onPress : undefined}
        style={[styles.outlinedButton, containerStyle, disabled && styles.disabledBtn]}
        activeOpacity={0.8}
        disabled={loading || disabled}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={!loading && !disabled ? onPress : undefined}
      style={[
        styles.filledButton,
        { backgroundColor: disabled ? '#94A3B8' : (gradientColors ? gradientColors[0] : '#4F46E5') },
        containerStyle,
        disabled && styles.disabledBtn
      ]}
      activeOpacity={0.8}
      disabled={loading || disabled}
    >
      {content}
    </TouchableOpacity>
  );
}

export default GradientButton;

const styles = StyleSheet.create({
  filledButton: {
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 8,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlinedButton: {
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 15,
    fontFamily: FONT_FAMILY_REGULAR,
    letterSpacing: 0.3,
  },
  filledText: {
    color: '#fff',
  },
  outlinedText: {
    color: '#6D28D9',
  },
  icon: {
    width: 20,
    height: 20,
    marginRight: 10,
  },
  arrowIcon: {
    width: 16,
    height: 16,
    marginLeft: 6,
  },
});
