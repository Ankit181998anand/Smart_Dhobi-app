const COLORS = {
  // Brand
  PRIMARY: '#4f46e5',
  PRIMARY_HOVER: '#4338ca',
  SECONDARY: '#10b981',
  ACCENT: '#f59e0b',

  // Basic
  WHITE: '#ffffff',
  BLACK: '#000000',
  RED: '#e60e8c',

  // Grayscale
  DarkGray: '#80807F',
  DarkGrey: '#272726',
  GRAY_50: '#f9fafb',
  GRAY_100: '#f3f4f6',
  GRAY_200: '#e5e7eb',
  GRAY_300: '#d1d5db',
  GRAY_400: '#9ca3af',
  GRAY_500: '#6b7280',
  GRAY_600: '#4b5563',
  GRAY_700: '#374151',
  GRAY_800: '#1f2937',
  GRAY_900: '#111827',

  // Status
  SUCCESS: '#10b981',
  WARNING: '#f59e0b',
  ERROR: '#ef4444',
  INFO: '#3b82f6',

  // Red (using HEX fallback)
  RED_50: '#fef2f2',
  RED_100: '#fee2e2',
  RED_200: '#fecaca',
  RED_300: '#fca5a5',
  RED_500: '#ef4444',
  RED_600: '#dc2626',
  RED_700: '#b91c1c',
  RED_800: '#991b1b',

  // Orange
  ORANGE_50: '#fff7ed',
  ORANGE_100: '#ffedd5',
  ORANGE_500: '#f97316',
  ORANGE_600: '#ea580c',
  ORANGE_700: '#c2410c',
  ORANGE_800: '#9a3412',

  // Amber
  AMBER_100: '#fef3c7',
  AMBER_400: '#fbbf24',
  AMBER_500: '#f59e0b',
  AMBER_600: '#d97706',
  AMBER_800: '#92400e',

  // Yellow
  YELLOW_50: '#fefce8',
  YELLOW_100: '#fef9c3',
  YELLOW_200: '#fef08a',
  YELLOW_400: '#facc15',
  YELLOW_500: '#eab308',
  YELLOW_600: '#ca8a04',
  YELLOW_700: '#a16207',
  YELLOW_800: '#854d0e',
  YELLOW_900: '#713f12',

  // Green
  GREEN_50: '#f0fdf4',
  GREEN_100: '#dcfce7',
  GREEN_200: '#bbf7d0',
  GREEN_500: '#22c55e',
  GREEN_600: '#16a34a',
  GREEN_700: '#15803d',
  GREEN_800: '#166534',
  GREEN_900: '#14532d',

  // Emerald
  EMERALD_100: '#d1fae5',
  EMERALD_500: '#10b981',
  EMERALD_600: '#059669',
  EMERALD_700: '#047857',
  EMERALD_800: '#065f46',

  // Blue
  BLUE_50: '#eff6ff',
  BLUE_100: '#dbeafe',
  BLUE_200: '#bfdbfe',
  BLUE_500: '#3b82f6',
  BLUE_600: '#2563eb',
  BLUE_700: '#1d4ed8',
  BLUE_800: '#1e40af',
  BLUE_900: '#1e3a8a',

  // Indigo
  INDIGO_50: '#eef2ff',
  INDIGO_100: '#e0e7ff',
  INDIGO_200: '#c7d2fe',
  INDIGO_500: '#6366f1',
  INDIGO_600: '#4f46e5',
  INDIGO_700: '#4338ca',
  INDIGO_800: '#3730a3',
  INDIGO_900: '#312e81',

  // Purple
  PURPLE_50: '#faf5ff',
  PURPLE_100: '#f3e8ff',
  PURPLE_200: '#e9d5ff',
  PURPLE_300: '#d8b4fe',
  PURPLE_500: '#a855f7',
  PURPLE_600: '#9333ea',
  PURPLE_700: '#7e22ce',
  PURPLE_800: '#6b21a8',

  // Pink
  PINK_50: '#fdf2f8',
  PINK_100: '#fce7f3',
  PINK_200: '#fbcfe8',
  PINK_500: '#ec4899',
  PINK_600: '#db2777',
  PINK_700: '#be185d',

  // Other
  TRANSPARENT: 'transparent',
};

export default COLORS;


export const FONT_FAMILY_LIGHT = 'Roboto-Light';
export const FONT_FAMILY_REGULAR = 'Roboto-Regular';
export const FONT_FAMILY_MEDIUM = 'Roboto-Medium';
export const FONT_FAMILY_SEMIBOLD = 'Roboto-SemiBold';
export const FONT_FAMILY_EXTRABOLD = 'Roboto-ExtraBold';
export const FONT_FAMILY_ITALIC = 'Roboto-Italic';

/**
 * Sanitizes mobile numbers by removing non-digits, country code (+91 / 91), and leading zeros
 * ensuring clean 10-digit mobile number format for backend API payloads.
 */
export const cleanMobileNumber = (mob: string | undefined | null): string => {
    if (!mob) return '';
    let digits = String(mob).replace(/[^0-9]/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
        digits = digits.slice(2);
    } else if (digits.length > 10) {
        digits = digits.slice(-10);
    }
    return digits;
};
