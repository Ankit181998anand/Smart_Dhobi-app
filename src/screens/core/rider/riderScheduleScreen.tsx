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
  TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../../components/Header';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../assets/Svg/svgIcon';
import GradientButton from '../../../components/GradientButton';
import { useSelector } from 'react-redux';
import { RootState } from '../../../redux/store';
import { riderService } from '../../../services/riderService';
import { showMessage } from 'react-native-flash-message';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../navigations/types';

type RiderScheduleScreenProps = NativeStackScreenProps<RootStackParamList, 'RiderSchedule'>;

const DAYS = [
  { id: 0, label: 'Sun', full: 'Sunday' },
  { id: 1, label: 'Mon', full: 'Monday' },
  { id: 2, label: 'Tue', full: 'Tuesday' },
  { id: 3, label: 'Wed', full: 'Wednesday' },
  { id: 4, label: 'Thu', full: 'Thursday' },
  { id: 5, label: 'Fri', full: 'Friday' },
  { id: 6, label: 'Sat', full: 'Saturday' },
];

const RiderScheduleScreen: React.FC<RiderScheduleScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useSelector((state: RootState) => state.auth);
  const riderId = user?.mainUserId || user?._id || '';

  const [selectedDays, setSelectedDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('18:00');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSchedule = useCallback(async () => {
    try {
      setLoading(true);
      if (riderId) {
        const res = await riderService.getProfile(riderId);
        const data = res.data;
        if (data) {
          if (Array.isArray(data.workingDays)) {
            setSelectedDays(data.workingDays);
          }
          if (data.workingHours) {
            setStartTime(data.workingHours.start || '09:00');
            setEndTime(data.workingHours.end || '18:00');
          }
        }
      }
    } catch (err) {
    } finally {
      setLoading(false);
    }
  }, [riderId]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const toggleDay = useCallback((dayId: number) => {
    setSelectedDays(prev => {
      if (prev.includes(dayId)) {
        if (prev.length === 1) {
          showMessage({ message: 'Select at least 1 working day', type: 'warning' });
          return prev;
        }
        return prev.filter(d => d !== dayId);
      } else {
        return [...prev, dayId].sort((a, b) => a - b);
      }
    });
  }, []);

  const handleSave = useCallback(async () => {
    try {
      setSaving(true);
      const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
      if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
        showMessage({ message: 'Time must be in 24h format (e.g. 09:00, 18:00)', type: 'danger' });
        setSaving(false);
        return;
      }

      await riderService.updateSchedule(riderId, {
        workingDays: selectedDays,
        workingHours: {
          start: startTime,
          end: endTime,
        },
      });

      showMessage({ message: 'Schedule updated successfully', type: 'success' });
      navigation.goBack();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to save schedule';
      showMessage({ message: msg, type: 'danger' });
    } finally {
      setSaving(false);
    }
  }, [startTime, endTime, riderId, selectedDays, navigation]);

  const selectedLabels = selectedDays.map(d => DAYS.find(day => day.id === d)?.label).filter(Boolean).join(', ');

  return (
    <SafeAreaView style={[styles.container, { paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 20) }]}>
      <Header title="Working Schedule" subtitle="Set your available days and working hours" isLeftIcon onLeftPress={() => navigation.goBack()} />

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.PURPLE_600} />
          <Text style={styles.loadingText}>Loading schedule...</Text>
        </View>
      ) : (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <SvgXml xml={SVG_ICON.Calendar_Icon(COLORS.PURPLE_600)} width={20} height={20} />
              <Text style={styles.sectionTitle}>Working Days</Text>
            </View>

            <View style={styles.daysRow}>
              {DAYS.map(day => {
                const isSelected = selectedDays.includes(day.id);
                return (
                  <TouchableOpacity
                    key={day.id}
                    style={[styles.dayChip, isSelected && styles.dayChipActive]}
                    onPress={() => toggleDay(day.id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.dayChipText, isSelected && styles.dayChipTextActive]}>{day.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.selectedDaysSub}>Selected: {selectedLabels || 'None'}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.sectionHeader}>
              <SvgXml xml={SVG_ICON.clock_Icon(COLORS.PURPLE_600)} width={20} height={20} />
              <Text style={styles.sectionTitle}>Working Hours (24-hour format)</Text>
            </View>

            <View style={styles.timeInputsRow}>
              <View style={styles.timeInputBox}>
                <Text style={styles.timeLabel}>Start Time (HH:MM)</Text>
                <TextInput
                  style={styles.timeInput}
                  value={startTime}
                  onChangeText={setStartTime}
                  placeholder="09:00"
                  maxLength={5}
                  keyboardType="numbers-and-punctuation"
                />
              </View>

              <View style={styles.timeInputBox}>
                <Text style={styles.timeLabel}>End Time (HH:MM)</Text>
                <TextInput
                  style={styles.timeInput}
                  value={endTime}
                  onChangeText={setEndTime}
                  placeholder="18:00"
                  maxLength={5}
                  keyboardType="numbers-and-punctuation"
                />
              </View>
            </View>
          </View>

          <GradientButton
            title="Save Schedule"
            onPress={handleSave}
            loading={saving}
            containerStyle={{ marginTop: 10 }}
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 20,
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
  card: {
    backgroundColor: COLORS.WHITE,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.BLACK,
    marginLeft: 8,
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  dayChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    minWidth: 44,
    alignItems: 'center',
  },
  dayChipActive: {
    backgroundColor: COLORS.PURPLE_600,
    borderColor: COLORS.PURPLE_600,
  },
  dayChipText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: '#475569',
  },
  dayChipTextActive: {
    color: COLORS.WHITE,
  },
  selectedDaysSub: {
    fontSize: 13,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
    marginTop: 4,
  },
  timeInputsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timeInputBox: {
    flex: 1,
  },
  timeLabel: {
    fontSize: 12,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_600,
    marginBottom: 6,
  },
  timeInput: {
    height: 48,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.BLACK,
    backgroundColor: '#FAF9F6',
  },
});

export default RiderScheduleScreen;

