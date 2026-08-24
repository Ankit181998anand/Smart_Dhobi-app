import React, { useState, useEffect } from 'react';
import {
    Modal,
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    Linking,
    Dimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SvgXml } from 'react-native-svg';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../utils/constant';

const { width } = Dimensions.get('window');

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.smartdhobi&pcampaignid=web_share';
const MARKET_URL = 'market://details?id=com.smartdhobi';

const UPDATE_ROCKET_ICON = `
<svg width="56" height="56" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M12 2C12 2 16.5 3.5 18 8C19.5 12.5 17.5 16 17.5 16L15 13.5L12 16.5L10.5 15L13.5 12L11 9.5C11 9.5 7.5 11.5 3 10C-1.5 8.5 2 2 2 2" stroke="#7C3AED" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M14.5 9.5C14.5 10.0523 14.0523 10.5 13.5 10.5C12.9477 10.5 12.5 10.0523 12.5 9.5C12.5 8.94772 12.9477 8.5 13.5 8.5C14.0523 8.5 14.5 8.94772 14.5 9.5Z" fill="#7C3AED"/>
<path d="M4.5 19.5L7.5 16.5" stroke="#7C3AED" stroke-width="2" stroke-linecap="round"/>
<path d="M2.5 21.5L4.5 19.5" stroke="#7C3AED" stroke-width="2" stroke-linecap="round"/>
</svg>
`;

const CHECK_ICON = `
<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M20 6L9 17L4 12" stroke="#059669" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;

// @ts-ignore
import VersionCheck from 'react-native-version-check';

interface AppUpdateModalProps {
    visible?: boolean;
    forceUpdate?: boolean;
    testMode?: boolean;
    onDismiss?: () => void;
}

export const AppUpdateModal = ({
    visible = false,
    forceUpdate = false,
    testMode = false,
    onDismiss,
}: AppUpdateModalProps) => {
    const [modalVisible, setModalVisible] = useState(visible || testMode);
    const [isDismissed, setIsDismissed] = useState(false);

    useEffect(() => {
        const checkAppVersion = async () => {
            try {
                const currentVersion = VersionCheck.getCurrentVersion();
                const latestVersion = await VersionCheck.getLatestVersion({
                    provider: 'playStore',
                    packageName: 'com.smartdhobi',
                }).catch(() => null);

                console.log('[VERSION CHECK] Current Local Version:', currentVersion);
                console.log('[VERSION CHECK] PlayStore Version:', latestVersion);

                const res = await VersionCheck.needUpdate({
                    packageName: 'com.smartdhobi',
                });
                console.log('[VERSION CHECK RESULT]', res);

                if ((res && res.isNeeded) || testMode) {
                    setModalVisible(true);
                }
            } catch (err) {
                console.log('[VERSION CHECK ERROR]', err);
                if (testMode) {
                    setModalVisible(true);
                }
            }
        };

        checkAppVersion();
    }, [testMode]);

    const handleUpdate = async () => {
        try {
            const canOpenMarket = await Linking.canOpenURL(MARKET_URL);
            if (canOpenMarket) {
                await Linking.openURL(MARKET_URL);
            } else {
                await Linking.openURL(PLAY_STORE_URL);
            }
        } catch (error) {
            Linking.openURL(PLAY_STORE_URL);
        }
    };

    const handleDismiss = () => {
        setIsDismissed(true);
        setModalVisible(false);
        if (onDismiss) onDismiss();
    };

    const isVisible = (visible || modalVisible) && !isDismissed;

    if (!isVisible) return null;

    return (
        <Modal
            transparent
            visible={isVisible}
            animationType="slide"
            statusBarTranslucent
        >
            <View style={styles.overlay}>
                <View style={styles.cardContainer}>
                    {/* Top Pill Badge */}
                    <View style={styles.badgeChip}>
                        <Text style={styles.badgeText}>NEW UPDATE AVAILABLE</Text>
                    </View>

                    {/* Rocket Icon Box */}
                    <View style={styles.iconCircle}>
                        <SvgXml xml={UPDATE_ROCKET_ICON} width={52} height={52} />
                    </View>

                    <Text style={styles.title}>Update Smart Dhobi</Text>
                    <Text style={styles.subtitle}>
                        A new and improved version is now available on Google Play Store with enhanced features and performance improvements.
                    </Text>

                    {/* Feature Highlights */}
                    <View style={styles.featuresContainer}>
                        <View style={styles.featureRow}>
                            <SvgXml xml={CHECK_ICON} width={16} height={16} />
                            <Text style={styles.featureText}>Faster order tracking & live updates</Text>
                        </View>
                        <View style={styles.featureRow}>
                            <SvgXml xml={CHECK_ICON} width={16} height={16} />
                            <Text style={styles.featureText}>Enhanced security & bug fixes</Text>
                        </View>
                    </View>

                    {/* Primary Update Button */}
                    <TouchableOpacity
                        style={styles.updateBtnWrapper}
                        onPress={handleUpdate}
                        activeOpacity={0.85}
                    >
                        <LinearGradient
                            colors={[COLORS.PURPLE_600, COLORS.PINK_600]}
                            style={styles.btnGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                        >
                            <Text style={styles.updateBtnText}>Update Now</Text>
                        </LinearGradient>
                    </TouchableOpacity>

                    {/* Optional Dismiss Button */}
                    {!forceUpdate && (
                        <TouchableOpacity
                            style={styles.dismissBtn}
                            onPress={handleDismiss}
                            activeOpacity={0.7}
                        >
                            <Text style={styles.dismissBtnText}>Maybe Later</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.8)',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 22,
    },
    cardContainer: {
        width: width - 44,
        backgroundColor: COLORS.WHITE,
        borderRadius: 28,
        padding: 26,
        alignItems: 'center',
        elevation: 16,
        shadowColor: '#7C3AED',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.25,
        shadowRadius: 20,
    },
    badgeChip: {
        backgroundColor: '#FAF5FF',
        paddingHorizontal: 14,
        paddingVertical: 5,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#F3E8FF',
        marginBottom: 16,
    },
    badgeText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
        letterSpacing: 0.5,
    },
    iconCircle: {
        width: 86,
        height: 86,
        borderRadius: 43,
        backgroundColor: '#FAF5FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 18,
        borderWidth: 1.5,
        borderColor: '#E9D5FF',
    },
    title: {
        fontSize: 22,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        textAlign: 'center',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        textAlign: 'center',
        lineHeight: 19,
        marginBottom: 18,
    },
    featuresContainer: {
        width: '100%',
        backgroundColor: '#F9FAFB',
        borderRadius: 14,
        padding: 14,
        marginBottom: 22,
        gap: 8,
    },
    featureRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    featureText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_700,
    },
    updateBtnWrapper: {
        width: '100%',
        borderRadius: 15,
        overflow: 'hidden',
    },
    btnGradient: {
        paddingVertical: 15,
        justifyContent: 'center',
        alignItems: 'center',
    },
    updateBtnText: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
    },
    dismissBtn: {
        marginTop: 14,
        paddingVertical: 8,
    },
    dismissBtnText: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_400,
    },
});

export default AppUpdateModal;
