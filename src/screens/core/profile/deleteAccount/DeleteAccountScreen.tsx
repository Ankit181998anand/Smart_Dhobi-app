import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CommonActions, useIsFocused } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';
import { SvgXml } from 'react-native-svg';
import { RootState } from '../../../../redux/store';
import { logout, updateUser } from '../../../../redux/slices/authSlice';
import { userService } from '../../../../services/userService';
import { socketService } from '../../../../services/socketService';
import { riderTrackingService } from '../../../../services/riderTrackingService';
import Header from '../../../../components/Header';
import GradientButton from '../../../../components/GradientButton';
import InputField from '../../../../components/InputField';
import COLORS from '../../../../utils/constant';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';
import { emailRegex } from '../../../../utils/validationSchema';
import { showToastError, showToastSuccess, showValidationToast } from '../../../../utils/toast';
import ConfirmationModal from '../../../../components/ConfirmationModal';
import styles from './styles';

const DeleteAccountScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const isFocused = useIsFocused();
  const { user } = useSelector((state: RootState) => state.auth);

  const [email, setEmail] = useState(user?.email || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [pendingCreds, setPendingCreds] = useState<{ trimmedEmail: string; trimmedMobile: string; trimmedCode: string } | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    const nextEmail = user?.email || '';
    const nextMobile = user?.mobile || '';
    setEmail(nextEmail);
    setMobile((prev) => {
      if (prev && nextMobile && prev !== nextMobile) {
        setCodeSent(false);
        setCode('');
        setCooldown(0);
      }
      return nextMobile;
    });
  }, [user?.email, user?.mobile]);

  useEffect(() => {
    if (!isFocused) return;
    userService
      .getProfile()
      .then((res) => {
        const resolved = res?.data || res?.user;
        if (resolved) {
          dispatch(updateUser(resolved));
        }
      })
      .catch(() => {});
  }, [isFocused, dispatch]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const validateCredentials = (): { trimmedEmail: string; trimmedMobile: string } | null => {
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedMobile = mobile.trim();

    if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
      showValidationToast('Invalid Email', 'Please enter your registered email address.');
      return null;
    }

    const digitsOnly = trimmedMobile.replace(/[^0-9]/g, '');
    if (!trimmedMobile || digitsOnly.length < 10) {
      showValidationToast('Invalid Mobile Number', 'Please enter your registered mobile number.');
      return null;
    }

    return { trimmedEmail, trimmedMobile };
  };

  const handleRequestCode = async () => {
    const valid = validateCredentials();
    if (!valid) return;

    try {
      setSendingCode(true);
      const res = await userService.requestAccountDeletionCode({
        email: valid.trimmedEmail,
        mobile: valid.trimmedMobile,
      });
      setCodeSent(true);
      setCooldown(30);
      showToastSuccess(
        'Verification Code Sent',
        res?.message || 'An SMS verification code has been sent if the details match your account.'
      );
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        'Unable to send verification code. Please check your registered email and mobile number.';
      showToastError('Request Failed', msg);
    } finally {
      setSendingCode(false);
    }
  };

  const executeConfirmDeletion = async (trimmedEmail: string, trimmedMobile: string, trimmedCode: string) => {
    try {
      setConfirming(true);
      const res = await userService.confirmAccountDeletion({
        email: trimmedEmail,
        mobile: trimmedMobile,
        code: trimmedCode,
      });

      setConfirmModalVisible(false);
      riderTrackingService.stopTracking().catch(() => {});
      socketService.disconnect();
      dispatch(logout());

      showToastSuccess(
        'Account Deleted',
        res?.message || 'Your account has been permanently deleted.'
      );

      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'ChooseRole' }],
        })
      );
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        'Verification failed. Please check the SMS code and try again.';
      showToastError('Deletion Failed', msg);
    } finally {
      setConfirming(false);
    }
  };

  const handleConfirmDelete = () => {
    const valid = validateCredentials();
    if (!valid) return;

    const trimmedCode = code.trim();
    if (trimmedCode.length < 4) {
      showValidationToast('Invalid Code', 'Please enter the SMS verification code.');
      return;
    }

    setPendingCreds({
      trimmedEmail: valid.trimmedEmail,
      trimmedMobile: valid.trimmedMobile,
      trimmedCode,
    });
    setConfirmModalVisible(true);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="transparent" translucent />
      <View
        style={{
          height: Platform.OS === 'android' ? insets.top : 0,
          backgroundColor: COLORS.HEADER_BG,
        }}
      />
      <View style={styles.contentWrapper}>
        <Header
          title="Delete Account"
          subtitle="Verify your email & mobile number via SMS"
          textStyle={{ textAlign: 'center' }}
          isLeftIcon
          onLeftPress={() => navigation.goBack()}
        />

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.warningCard}>
              <View style={styles.warningTitleRow}>
                <SvgXml xml={SVG_ICON.Trash_Icon(COLORS.RED_600)} width={18} height={18} />
                <Text style={styles.warningTitle}>Permanent Account Deletion</Text>
              </View>
              <Text style={styles.warningText}>
                Deleting your account permanently removes your SmartDhobi access and applies
                associated-record cleanup. Verification code is sent only to your registered email
                and mobile number shown below.
              </Text>
            </View>

            <View style={styles.inputContainer}>
              <InputField
                label="Registered Email"
                placeholder="name@example.com"
                value={email}
                editable={false}
                containerStyle={styles.readOnlyInput}
                iconSource={SVG_ICON.mail_Icon(COLORS.GRAY_400)}
              />

              <InputField
                label="Registered Mobile Number"
                placeholder="+919876543210"
                value={mobile}
                editable={false}
                containerStyle={styles.readOnlyInput}
                iconSource={SVG_ICON.Call_Icon(COLORS.GRAY_400)}
              />

              <TouchableOpacity
                style={styles.editProfileBox}
                onPress={() => navigation.navigate('EditProfile')}
                disabled={confirming || sendingCode}
                activeOpacity={0.8}
              >
                <Text style={styles.editProfileHint}>
                  Want to receive the code on a different mobile number? Update it in your profile first.
                </Text>
                <Text style={styles.editProfileLink}>Edit Profile</Text>
              </TouchableOpacity>

              <View style={styles.actionSpacer}>
                <GradientButton
                  title={
                    cooldown > 0
                      ? `Resend Code (${cooldown}s)`
                      : codeSent
                      ? 'Resend Verification Code'
                      : 'Send SMS Verification Code'
                  }
                  onPress={handleRequestCode}
                  type="outlined"
                  loading={sendingCode}
                  loadingTitle="Sending Code..."
                  disabled={sendingCode || confirming || cooldown > 0}
                />
              </View>

              {codeSent && (
                <View style={styles.codeSection}>
                  <Text style={styles.helperNote}>
                    Enter the SMS verification code sent to your registered mobile number to
                    permanently delete your account.
                  </Text>

                  <InputField
                    label="SMS Verification Code"
                    placeholder="Enter verification code"
                    value={code}
                    onChangeText={(text) => setCode(text.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                    maxLength={8}
                    editable={!confirming}
                    iconSource={SVG_ICON.Check_Circle(COLORS.GRAY_500)}
                  />

                  <GradientButton
                    title="Delete My Account Permanently"
                    onPress={handleConfirmDelete}
                    type="filled"
                    gradientColors={[COLORS.RED_600, COLORS.RED_700]}
                    loading={confirming}
                    loadingTitle="Deleting Account..."
                    disabled={confirming || sendingCode}
                    icon={SVG_ICON.Trash_Icon(COLORS.WHITE)}
                    containerStyle={styles.deleteBtnSpacing}
                  />
                </View>
              )}

              <TouchableOpacity
                style={styles.cancelLink}
                onPress={() => navigation.goBack()}
                disabled={confirming}
              >
                <Text style={styles.cancelLinkText}>Keep My Account</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      <ConfirmationModal
        visible={confirmModalVisible}
        title="Delete Account Permanently?"
        message="This action cannot be undone. Your account and associated records will be permanently removed or cleaned up."
        confirmText="Delete Account"
        cancelText="Cancel"
        variant="danger"
        loading={confirming}
        onConfirm={() => {
          if (pendingCreds) {
            executeConfirmDeletion(
              pendingCreds.trimmedEmail,
              pendingCreds.trimmedMobile,
              pendingCreds.trimmedCode
            );
          }
        }}
        onCancel={() => {
          if (!confirming) setConfirmModalVisible(false);
        }}
      />
    </SafeAreaView>
  );
};

export default DeleteAccountScreen;
