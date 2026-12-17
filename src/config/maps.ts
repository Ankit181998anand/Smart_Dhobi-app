import { Platform, UIManager } from 'react-native';

if (Platform.OS === 'android') {
  try {
    const viewConfig = UIManager.getViewManagerConfig?.('RNMapsMarker') as any;
    if (viewConfig?.directEventTypes?.topSelect) {
      delete viewConfig.directEventTypes.topSelect;
    }
  } catch {
    // Ignore when Bridgeless static view configs are active
  }
}

/**
 * Google Maps & Places configuration.
 *
 * NOTE (Guide Section 6.2, 6.3, 17.1):
 * If you separate Android/iOS restricted keys in Google Cloud Console,
 * update ANDROID_GOOGLE_MAPS_API_KEY / IOS_GOOGLE_MAPS_API_KEY below
 * as well as android/gradle.properties and ios/SmartDhobi/Info.plist.
 * Never ship server-only secrets here.
 */
export const ANDROID_GOOGLE_MAPS_API_KEY =
  'AIzaSyA3KeP9HkBCiQ88Y7UZ4cqP5T-Bl5jb2yo';

export const IOS_GOOGLE_MAPS_API_KEY =
  'AIzaSyA3KeP9HkBCiQ88Y7UZ4cqP5T-Bl5jb2yo';

export const GOOGLE_MAPS_API_KEY = Platform.select({
  android: ANDROID_GOOGLE_MAPS_API_KEY,
  ios: IOS_GOOGLE_MAPS_API_KEY,
  default: ANDROID_GOOGLE_MAPS_API_KEY,
}) as string;

/**
 * Optional platform-specific Map IDs (Guide Section 6.2/6.3/17.1).
 * The web JavaScript Map ID (`ece1fd4783cbc8a5a1b42d48`) is not applied
 * unconditionally to native MapView unless platform native Map IDs are set.
 */
export const ANDROID_GOOGLE_MAP_ID: string | undefined = undefined;
export const IOS_GOOGLE_MAP_ID: string | undefined = undefined;
export const WEB_GOOGLE_MAPS_MAP_ID = 'ece1fd4783cbc8a5a1b42d48';

export const GOOGLE_MAPS_MAP_ID = Platform.select({
  android: ANDROID_GOOGLE_MAP_ID,
  ios: IOS_GOOGLE_MAP_ID,
  default: undefined,
});
