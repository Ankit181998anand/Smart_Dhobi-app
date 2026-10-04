import React, { useEffect, useState, useCallback } from 'react';
import {
  SafeAreaView,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
  ActivityIndicator,
  Platform,
  Image,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../../components/Header';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import { useSelector } from 'react-redux';
import { RootState } from '../../../redux/store';
import { riderService } from '../../../services/riderService';
import { showMessage } from 'react-native-flash-message';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';
import ImagePickerModal, { PickedFile } from '../../../components/ImagePickerModal';

type RiderDocumentsScreenProps = NativeStackScreenProps<RootStackParamList, 'RiderDocuments'>;

interface DocConfig {
  key: 'licenseImage' | 'vehicleImage' | 'rcDocument' | 'insuranceDoc';
  title: string;
  subtitle: string;
  icon: string;
}

const DOC_TYPES: DocConfig[] = [
  {
    key: 'licenseImage',
    title: 'Driving License',
    subtitle: 'Max 5MB, JPG/PNG/PDF',
    icon: SVG_ICON.Document_Icon(COLORS.PURPLE_600),
  },
  {
    key: 'vehicleImage',
    title: 'Vehicle Image',
    subtitle: 'Max 5MB, JPG/PNG/PDF',
    icon: SVG_ICON.Bike_Icon(COLORS.PURPLE_600),
  },
  {
    key: 'rcDocument',
    title: 'RC Document',
    subtitle: 'Max 5MB, JPG/PNG/PDF',
    icon: SVG_ICON.secure_Icon(COLORS.PURPLE_600),
  },
  {
    key: 'insuranceDoc',
    title: 'Insurance Document',
    subtitle: 'Max 5MB, JPG/PNG/PDF',
    icon: SVG_ICON.secure_Icon(COLORS.PURPLE_600),
  },
];

const RiderDocumentsScreen: React.FC<RiderDocumentsScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useSelector((state: RootState) => state.auth);
  const riderId = user?.mainUserId || user?._id || '';

  const [documents, setDocuments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [activeDocKey, setActiveDocKey] = useState<DocConfig['key'] | null>(null);
  const [uploading, setUploading] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      if (riderId) {
        const res = await riderService.getProfile(riderId);
        if (res?.data?.documents) {
          setDocuments(res.data.documents || {});
        }
      }
    } catch (err) {
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [riderId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchProfile();
  }, [fetchProfile]);

  const handleOpenUpload = useCallback((key: DocConfig['key']) => {
    setActiveDocKey(key);
    setUploadModalVisible(true);
  }, []);

  const handleFileSelected = useCallback(async (file: PickedFile) => {
    if (!activeDocKey) return;

    try {
      setUploading(true);
      const res = await riderService.uploadDocument(riderId, activeDocKey, file);

      if (res.data && res.data.documents) {
        setDocuments(res.data.documents);
      }
      showMessage({ message: 'Document uploaded successfully', type: 'success' });
      setUploadModalVisible(false);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to upload document';
      showMessage({ message: msg, type: 'danger' });
    } finally {
      setUploading(false);
    }
  }, [activeDocKey, riderId]);

  const handleUseSample = useCallback(() => {
    handleFileSelected({
      uri: 'https://res.cloudinary.com/smartdhobi/image/upload/v1/sample_doc.jpg',
      type: 'image/jpeg',
      name: 'sample_doc.jpg',
    });
  }, [handleFileSelected]);

  return (
    <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 20) }]}>
      <Header
        title="Documents"
        subtitle="Upload and manage your rider documents"
        isLeftIcon
        onLeftPress={() => navigation.goBack()}
        isRightIcon
        rightIconSource={SVG_ICON.Refresh_Icon(COLORS.BLACK)}
        onRightPress={onRefresh}
      />

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
          <Text style={styles.loadingText}>Loading documents...</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <View style={styles.grid}>
            {DOC_TYPES.map(item => {
              const url = documents[item.key];
              const isUploaded = !!url;

              return (
                <TouchableOpacity
                  key={item.key}
                  style={[styles.docCard, isUploaded && styles.docCardUploaded]}
                  onPress={() => handleOpenUpload(item.key)}
                  activeOpacity={0.8}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.iconCircle}>{<SvgXml xml={item.icon} width={20} height={20} />}</View>
                    {isUploaded && (
                      <View style={styles.uploadedBadge}>
                        <SvgXml xml={SVG_ICON.Check_Circle('#166534')} width={14} height={14} />
                        <Text style={styles.uploadedText}>Uploaded</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.docTitle}>{item.title}</Text>
                  <Text style={styles.docSub}>{item.subtitle}</Text>

                  {isUploaded && url ? (
                    <View style={styles.imagePreviewWrapper}>
                      <Image source={{ uri: url }} style={styles.imagePreview} resizeMode="cover" />
                      <Text style={styles.tapToChange}>Tap to update photo</Text>
                    </View>
                  ) : (
                    <View style={styles.dropZone}>
                      <SvgXml xml={SVG_ICON.Upload_Icon(COLORS.GRAY_400)} width={24} height={24} />
                      <Text style={styles.clickUploadText}>Click to upload</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      )}

      <ImagePickerModal
        visible={uploadModalVisible}
        title={`Upload ${DOC_TYPES.find(d => d.key === activeDocKey)?.title || 'Document'}`}
        subtitle="Take a photo with your camera or select from your gallery"
        onClose={() => setUploadModalVisible(false)}
        onFileSelected={handleFileSelected}
        onUseSample={handleUseSample}
        loading={uploading}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  docCard: {
    width: '47.5%',
    backgroundColor: COLORS.WHITE,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    minHeight: 180,
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  docCardUploaded: {
    borderColor: '#BBF7D0',
    backgroundColor: '#F0FDF4',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FAF5FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 3,
  },
  uploadedText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: '#166534',
  },
  docTitle: {
    fontSize: 14,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.BLACK,
  },
  docSub: {
    fontSize: 10,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
    marginTop: 2,
    marginBottom: 10,
  },
  dropZone: {
    height: 80,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  clickUploadText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_600,
    marginTop: 4,
  },
  imagePreviewWrapper: {
    alignItems: 'center',
  },
  imagePreview: {
    width: '100%',
    height: 80,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  tapToChange: {
    fontSize: 10,
    color: COLORS.PURPLE_600,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    marginTop: 4,
  },
});

export default RiderDocumentsScreen;

