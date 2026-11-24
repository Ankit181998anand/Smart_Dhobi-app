import React, { useState } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInputProps,
  Image,
  ActivityIndicator,
  ViewStyle,
} from 'react-native';
import COLORS, { FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../utils/constant';
import { SvgXml } from 'react-native-svg';

interface InputFieldProps extends TextInputProps {
  label?: string;
  isPassword?: boolean;
  iconSource?: string;
  placeholderTextColor?: string;
  numberOfLines?: number;
  keyboardType?: any;
  onIconPress?: () => void;
  loading?: boolean;
  containerStyle?: ViewStyle;
  preventSpaces?: boolean;
  preventLeadingSpace?: boolean;
  error?: string;
  touched?: boolean;
}

const InputField: React.FC<InputFieldProps> = ({
  label,
  isPassword = false,
  iconSource,
  value,
  onChangeText,
  placeholder,
  placeholderTextColor = COLORS.GRAY_400,
  numberOfLines = 1,
  keyboardType = 'default',
  onIconPress,
  loading = false,
  containerStyle,
  preventSpaces = false,
  preventLeadingSpace = true,
  error,
  touched,
  onBlur,
  ...rest
}) => {
  const [secure, setSecure] = useState(isPassword);
  const [isFocused, setIsFocused] = useState(false);

  const handleTextChange = (text: string) => {
    if (!onChangeText) return;
    let cleaned = text;
    if (
      preventSpaces ||
      isPassword ||
      keyboardType === 'email-address' ||
      keyboardType === 'number-pad' ||
      keyboardType === 'numeric' ||
      keyboardType === 'phone-pad'
    ) {
      cleaned = cleaned.replace(/\s+/g, '');
    } else if (preventLeadingSpace) {
      cleaned = cleaned.replace(/^\s+/, '');
    }
    onChangeText(cleaned);
  };

  const hasError = !!error && !!touched;

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputBox,
          isFocused && styles.inputBoxFocused,
          hasError && styles.inputBoxError,
        ]}
      >
        {iconSource && (
          <TouchableOpacity onPress={onIconPress} disabled={loading}>
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.PURPLE_500} />
            ) : (
              <SvgXml
                xml={iconSource}
                width={18}
                height={18}
                style={styles.icon}
              />
            )}
          </TouchableOpacity>
        )}

        <TextInput
          style={styles.input}
          value={value}
          onChangeText={handleTextChange}
          placeholder={placeholder}
          placeholderTextColor={placeholderTextColor}
          numberOfLines={numberOfLines}
          secureTextEntry={secure}
          keyboardType={keyboardType}
          onFocus={() => setIsFocused(true)}
          onBlur={(e) => {
            setIsFocused(false);
            if (onBlur) onBlur(e);
          }}
          {...rest}
        />

        {isPassword && (
          <TouchableOpacity onPress={() => setSecure(!secure)}>
            <Image
              source={
                secure
                  ? require('../assets/icons/visibility_off.png')
                  : require('../assets/icons/visibility_on.png')
              }
              style={styles.eyeIcon}
              resizeMode="contain"
            />
          </TouchableOpacity>
        )}
      </View>

      {hasError && (
        <Text style={styles.errorText}>{error}</Text>
      )}
    </View>
  );
};

export default InputField;

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    marginBottom: 5,
    color: COLORS.GRAY_700,
    fontFamily: FONT_FAMILY_SEMIBOLD,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.BORDER_LIGHT,
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: 12,
    backgroundColor: COLORS.WHITE,
    minHeight: 48,
  },
  inputBoxFocused: {
    borderColor: COLORS.VIOLET_600,
    backgroundColor: COLORS.WHITE,
  },
  inputBoxError: {
    borderColor: COLORS.ERROR,
    backgroundColor: COLORS.RED_50,
  },
  icon: {
    marginRight: 10,
  },
  eyeIcon: {
    width: 18,
    height: 18,
    marginLeft: 8,
  },
  input: {
    flex: 1,
    color: COLORS.SLATE_800,
    fontFamily: FONT_FAMILY_MEDIUM,
    fontSize: 14,
    paddingVertical: 8,
  },
  errorText: {
    color: COLORS.RED_600,
    fontSize: 11.5,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    marginTop: 4,
    marginLeft: 2,
  },
});
