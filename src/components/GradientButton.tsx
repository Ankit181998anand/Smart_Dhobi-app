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
import COLORS, { FONT_FAMILY_REGULAR } from '../utils/constant';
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
  loadingTitle?: string;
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
  loadingTitle,
  disabled = false,
  gradientColors,
}) => {
  const displayTitle = loading ? (loadingTitle || title) : title;

  const content = (
    <View style={styles.content}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={type === 'outlined' ? COLORS.VIOLET_700 : COLORS.WHITE}
          style={styles.loadingSpinner}
        />
      ) : (
        icon && (
          <SvgXml
            xml={icon}
            width={20}
            height={20}
            style={[styles.icon, iconStyle]}
          />
        )
      )}
      <Text
        style={[
          styles.text,
          type === 'outlined' ? styles.outlinedText : styles.filledText,
          textStyle,
        ]}
      >
        {displayTitle}
      </Text>
      {!loading && rightIcon && (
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
        style={[styles.outlinedButton, containerStyle, (disabled || loading) && styles.disabledBtn]}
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
        { backgroundColor: (disabled || loading) ? COLORS.SLATE_400 : (gradientColors ? gradientColors[0] : COLORS.INDIGO_600) },
        containerStyle,
        (disabled || loading) && styles.disabledBtn,
      ]}
      activeOpacity={0.8}
      disabled={loading || disabled}
    >
      {content}
    </TouchableOpacity>
  );
};

export default GradientButton;

const styles = StyleSheet.create({
  filledButton: {
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 10,
    backgroundColor: COLORS.INDIGO_600,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlinedButton: {
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.BORDER_LIGHT,
    backgroundColor: COLORS.SCREEN_BG,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.7,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingSpinner: {
    marginRight: 8,
  },
  text: {
    fontSize: 15,
    fontFamily: FONT_FAMILY_REGULAR,
    letterSpacing: 0.3,
  },
  filledText: {
    color: COLORS.WHITE,
  },
  outlinedText: {
    color: COLORS.VIOLET_700,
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

