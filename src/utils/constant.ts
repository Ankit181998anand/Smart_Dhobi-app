const COLORS = {
  PRIMARY: '#4f46e5',
  PRIMARY_HOVER: '#4338ca',
  SECONDARY: '#10b981',
  ACCENT: '#f59e0b',

  WHITE: '#ffffff',
  BLACK: '#000000',
  RED: '#e60e8c',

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

  SUCCESS: '#10b981',
  WARNING: '#f59e0b',
  ERROR: '#ef4444',
  INFO: '#3b82f6',

  RED_50: '#fef2f2',
  RED_100: '#fee2e2',
  RED_200: '#fecaca',
  RED_300: '#fca5a5',
  RED_500: '#ef4444',
  RED_600: '#dc2626',
  RED_700: '#b91c1c',
  RED_800: '#991b1b',

  ORANGE_50: '#fff7ed',
  ORANGE_100: '#ffedd5',
  ORANGE_500: '#f97316',
  ORANGE_600: '#ea580c',
  ORANGE_700: '#c2410c',
  ORANGE_800: '#9a3412',

  AMBER_50: '#fffbeb',
  AMBER_100: '#fef3c7',
  AMBER_200: '#fde68a',
  AMBER_300: '#fcd34d',
  AMBER_400: '#fbbf24',
  AMBER_500: '#f59e0b',
  AMBER_600: '#d97706',
  AMBER_700: '#b45309',
  AMBER_800: '#92400e',

  YELLOW_50: '#fefce8',
  YELLOW_100: '#fef9c3',
  YELLOW_200: '#fef08a',
  YELLOW_400: '#facc15',
  YELLOW_500: '#eab308',
  YELLOW_600: '#ca8a04',
  YELLOW_700: '#a16207',
  YELLOW_800: '#854d0e',
  YELLOW_900: '#713f12',

  GREEN_50: '#f0fdf4',
  GREEN_100: '#dcfce7',
  GREEN_200: '#bbf7d0',
  GREEN_300: '#86efac',
  GREEN_400: '#4ade80',
  GREEN_500: '#22c55e',
  GREEN_600: '#16a34a',
  GREEN_700: '#15803d',
  GREEN_800: '#166534',
  GREEN_900: '#14532d',

  EMERALD_100: '#d1fae5',
  EMERALD_500: '#10b981',
  EMERALD_600: '#059669',
  EMERALD_700: '#047857',
  EMERALD_800: '#065f46',

  CYAN_50: '#ecfeff',
  CYAN_100: '#cffafe',
  CYAN_200: '#a5f3fc',
  CYAN_500: '#06b6d4',
  CYAN_600: '#0891b2',
  CYAN_700: '#0e7490',

  SKY_50: '#f0f9ff',
  SKY_100: '#e0f2fe',
  SKY_200: '#bae6fd',
  SKY_500: '#0ea5e9',
  SKY_600: '#0284c7',
  SKY_700: '#0369a1',

  BLUE_50: '#eff6ff',
  BLUE_100: '#dbeafe',
  BLUE_200: '#bfdbfe',
  BLUE_300: '#93c5fd',
  BLUE_500: '#3b82f6',
  BLUE_600: '#2563eb',
  BLUE_700: '#1d4ed8',
  BLUE_800: '#1e40af',
  BLUE_900: '#1e3a8a',

  INDIGO_50: '#eef2ff',
  INDIGO_100: '#e0e7ff',
  INDIGO_200: '#c7d2fe',
  INDIGO_500: '#6366f1',
  INDIGO_600: '#4f46e5',
  INDIGO_700: '#4338ca',
  INDIGO_800: '#3730a3',
  INDIGO_900: '#312e81',

  VIOLET_50: '#f5f3ff',
  VIOLET_100: '#ede9fe',
  VIOLET_200: '#ddd6fe',
  VIOLET_600: '#7c3aed',
  VIOLET_700: '#6d28d9',

  PURPLE_50: '#faf5ff',
  PURPLE_100: '#f3e8ff',
  PURPLE_200: '#e9d5ff',
  PURPLE_300: '#d8b4fe',
  PURPLE_500: '#a855f7',
  PURPLE_600: '#9333ea',
  PURPLE_700: '#7e22ce',
  PURPLE_800: '#6b21a8',

  PINK_50: '#fdf2f8',
  PINK_100: '#fce7f3',
  PINK_200: '#fbcfe8',
  PINK_500: '#ec4899',
  PINK_600: '#db2777',
  PINK_700: '#be185d',

  SLATE_50: '#f8fafc',
  SLATE_100: '#f1f5f9',
  SLATE_200: '#e2e8f0',
  SLATE_300: '#cbd5e1',
  SLATE_400: '#94a3b8',
  SLATE_500: '#64748b',
  SLATE_600: '#475569',
  SLATE_700: '#334155',
  SLATE_800: '#1e293b',
  SLATE_900: '#0f172a',

  VIOLET_500: '#8b5cf6',
  PURPLE_ELECTRIC: '#8f00ff',
  PURPLE_ACCENT_BG: '#f5e8ff',
  CREAM_50: '#faf9f6',
  OFF_WHITE: '#faf9f6',
  BG_PURPLE_LIGHT: '#fafaff',
  BORDER_FAFAFF: '#e0e0f0',

  TEXT_DARK: '#333333',
  TEXT_MUTED: '#555555',
  GRAY_550: '#777777',
  GRAY_650: '#666666',
  GRAY_25: '#fafafa',
  GRAY_150: '#f2f2f2',
  GRAY_175: '#f0f0f0',
  GRAY_250: '#eeeeee',
  GRAY_CCC: '#cccccc',

  SLATE_250: '#e9ecef',
  SLATE_350: '#dee2e6',

  BLUE_VIBRANT: '#004eeb',
  BLUE_BOOTSTRAP: '#007bff',
  BLUE_BORDER_LIGHT: '#cce0ff',
  BLUE_BG_LIGHT: '#f5f8ff',
  BLUE_LIGHT_BG: '#e7f0fa',
  BLUE_ALERT_BG: '#cfe2ff',

  GREEN_BOOTSTRAP: '#28a745',
  GREEN_ALERT_BG: '#d4edda',
  GREEN_LIGHT_BG: '#f0fff4',
  TEAL_LIGHT_BG: '#e6fffa',
  CYAN_LIGHT_BG: '#ebf8ff',

  YELLOW_ALERT_BG: '#fff3cd',
  YELLOW_WARM_BG: '#fffbe5',

  RED_BADGE: '#ff4d4d',
  ROSE_50: '#fff5f5',
  ROSE_50_LIGHT: '#fff1f2',
  ROSE_200: '#fed7d7',
  ROSE_700: '#c53030',
  ROSE_900: '#742a2a',

  ICON_DEFAULT: '#1c1b1f',

  HEADER_BG: '#f6f0fc',
  LIGHT_PURPLE_BG: '#f6f0fc',
  STATUS_BAR_PURPLE: '#f6f0fc',
  SCREEN_BG: '#f8fafc',
  CARD_BG: '#ffffff',
  BORDER_LIGHT: '#e2e8f0',

  OVERLAY_BLACK_50: 'rgba(0, 0, 0, 0.5)',
  OVERLAY_BLACK_60: 'rgba(0, 0, 0, 0.6)',
  OVERLAY_SLATE_80: 'rgba(15, 23, 42, 0.8)',
  WHITE_TRANSLUCENT_25: 'rgba(255, 255, 255, 0.25)',
  WHITE_TRANSLUCENT_90: 'rgba(255, 255, 255, 0.9)',

  TRANSPARENT: 'transparent',
};

export { COLORS };
export default COLORS;

export const FONT_FAMILY_LIGHT = 'Roboto-Light';
export const FONT_FAMILY_REGULAR = 'Roboto-Regular';
export const FONT_FAMILY_MEDIUM = 'Roboto-Medium';
export const FONT_FAMILY_SEMIBOLD = 'Roboto-SemiBold';
export const FONT_FAMILY_BOLD = 'Roboto-Bold';
export const FONT_FAMILY_EXTRABOLD = 'Roboto-ExtraBold';
export const FONT_FAMILY_ITALIC = 'Roboto-Italic';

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
