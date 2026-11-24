import React, { useEffect, useState, useCallback } from 'react';
import {
    SafeAreaView,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
    ActivityIndicator,
    Platform,
    TextInput,
    
} from 'react-native';
import styles from './styles';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../../../components/Header';
import COLORS, {} from '../../../../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import GradientButton from '../../../../components/GradientButton';
import { useSelector } from 'react-redux';
import { RootState } from '../../../../redux/store';
import { riderService } from '../../../../services/riderService';
import { showToastError, showToastSuccess, showToastWarning } from '../../../../utils/toast';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../../../navigations/types';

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
          showToastWarning('Schedule Limit', 'Select at least 1 working day');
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
        showToastError('Invalid Time', 'Time must be in 24h format (e.g. 09:00, 18:00)');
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

      showToastSuccess('Schedule Updated', 'Schedule updated successfully');
      navigation.goBack();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to save schedule';
      showToastError('Save Failed', msg);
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
            loadingTitle="Saving Schedule..."
            onPress={handleSave}
            loading={saving}
            containerStyle={{ marginTop: 10 }}
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

export default RiderScheduleScreen;
