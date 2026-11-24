import React, { useEffect, useState, useCallback } from 'react';
import {
    SafeAreaView,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
    ActivityIndicator,
    Platform,
    Image,
    RefreshControl,
    
} from 'react-native';
import styles from './styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../../../components/Header';
import COLORS, {} from '../../../../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import { useSelector } from 'react-redux';
import { RootState } from '../../../../redux/store';
import { riderService } from '../../../../services/riderService';
import { showToastError, showToastSuccess } from '../../../../utils/toast';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../../navigations/types';
import ImagePickerModal, { PickedFile } from '../../../../components/ImagePickerModal';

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
      showToastSuccess('Upload Successful', 'Document uploaded successfully');
      setUploadModalVisible(false);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to upload document';
      showToastError('Upload Failed', msg);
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
                        <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_800)} width={14} height={14} />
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

export default RiderDocumentsScreen;
