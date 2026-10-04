import React, { memo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../assets/Svg/svgIcon';
import COLORS, {
  FONT_FAMILY_EXTRABOLD,
  FONT_FAMILY_MEDIUM,
  FONT_FAMILY_SEMIBOLD,
} from '../utils/constant';

import { showMessage } from 'react-native-flash-message';

export interface PickedFile {
  uri: string;
  type: string;
  name: string;
}

interface ImagePickerModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  onFileSelected: (file: PickedFile) => void;
  onUseSample?: () => void;
  loading?: boolean;
}

const ImagePickerModal: React.FC<ImagePickerModalProps> = memo(({
  visible,
  title,
  subtitle = 'Select photo from your phone camera or gallery',
  onClose,
  onFileSelected,
  onUseSample,
  loading = false,
}) => {
  const handleCamera = useCallback(async () => {
    try {
      const res = await launchCamera({
        mediaType: 'photo',
        quality: 0.8,
        saveToPhotos: false,
      });

      if (res.didCancel) return;
      if (res.errorCode) {
        showMessage({ message: res.errorMessage || 'Camera access error', type: 'danger' });
        return;
      }

      if (res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        if (asset.uri) {
          onFileSelected({
            uri: asset.uri,
            type: asset.type || 'image/jpeg',
            name: asset.fileName || `photo_${Date.now()}.jpg`,
          });
        }
      }
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg.includes('null') || msg.includes('undefined')) {
        showMessage({
          message: 'Rebuilding Native App',
          description: 'Installing native camera module into APK. Please wait a few seconds or use Demo Sample Photo.',
          type: 'warning',
        });
      } else {
        showMessage({ message: msg, type: 'danger' });
      }
    }
  }, [onFileSelected]);

  const handleGallery = useCallback(async () => {
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        selectionLimit: 1,
      });

      if (res.didCancel) return;
      if (res.errorCode) {
        showMessage({ message: res.errorMessage || 'Gallery access error', type: 'danger' });
        return;
      }

      if (res.assets && res.assets.length > 0) {
        const asset = res.assets[0];
        if (asset.uri) {
          onFileSelected({
            uri: asset.uri,
            type: asset.type || 'image/jpeg',
            name: asset.fileName || `photo_${Date.now()}.jpg`,
          });
        }
      }
    } catch (err: any) {
      const msg = err?.message || String(err);
      if (msg.includes('null') || msg.includes('undefined')) {
        showMessage({
          message: 'Rebuilding Native App',
          description: 'Installing native gallery module into APK. Please wait a few seconds or use Demo Sample Photo.',
          type: 'warning',
        });
      } else {
        showMessage({ message: msg, type: 'danger' });
      }
    }
  }, [onFileSelected]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={loading ? undefined : onClose}
      >
        <TouchableOpacity style={styles.container} activeOpacity={1}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} disabled={loading} style={styles.closeBtn}>
              <SvgXml xml={SVG_ICON.Cancel_Icon(COLORS.GRAY_600)} width={20} height={20} />
            </TouchableOpacity>
          </View>

          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
              <Text style={styles.loadingText}>Uploading image...</Text>
            </View>
          ) : (
            <View style={styles.optionsContainer}>
              <TouchableOpacity
                style={styles.optionCard}
                onPress={handleCamera}
                activeOpacity={0.7}
              >
                <View style={[styles.iconCircle, { backgroundColor: '#EFF6FF' }]}>
                  <SvgXml xml={SVG_ICON.Camera_Icon ? SVG_ICON.Camera_Icon(COLORS.BLUE_600) : SVG_ICON.Upload_Icon(COLORS.BLUE_600)} width={22} height={22} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>Take Photo</Text>
                  <Text style={styles.optionSub}>Use camera to capture document or proof</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionCard}
                onPress={handleGallery}
                activeOpacity={0.7}
              >
                <View style={[styles.iconCircle, { backgroundColor: '#FAF5FF' }]}>
                  <SvgXml xml={SVG_ICON.Upload_Icon(COLORS.PURPLE_600)} width={22} height={22} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>Choose from Gallery</Text>
                  <Text style={styles.optionSub}>Select image from phone photo library</Text>
                </View>
              </TouchableOpacity>

              {onUseSample ? (
                <TouchableOpacity
                  style={styles.sampleBtn}
                  onPress={onUseSample}
                  activeOpacity={0.7}
                >
                  <Text style={styles.sampleBtnText}>⚡ Use Demo Sample Photo</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
});

export default ImagePickerModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: COLORS.WHITE,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 18,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.BLACK,
  },
  closeBtn: {
    padding: 4,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_500,
    marginBottom: 16,
  },
  optionsContainer: {
    gap: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionTitle: {
    fontSize: 14,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.BLACK,
  },
  optionSub: {
    fontSize: 11,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_500,
    marginTop: 2,
  },
  sampleBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    marginTop: 4,
  },
  sampleBtnText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.PURPLE_600,
  },
  loadingContainer: {
    paddingVertical: 30,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.PURPLE_600,
  },
});

