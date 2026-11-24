import React, { useState, memo, useCallback } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../utils/constant';

const WIFI_OFF_ICON_SVG = `
<svg width="100" height="100" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="50" cy="50" r="45" fill="${COLORS.RED_50}" stroke="${COLORS.RED_100}" stroke-width="2"/>
  <path d="M50 72C51.6569 72 53 70.6569 53 69C53 67.3431 51.6569 66 50 66C48.3431 66 47 67.3431 47 69C47 70.6569 48.3431 72 50 72Z" fill="${COLORS.RED_500}"/>
  <path d="M40 58.5C42.8784 55.7903 46.3503 54.25 50 54.25C53.6497 54.25 57.1216 55.7903 60 58.5" stroke="${COLORS.RED_500}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M30 48.5C35.8214 43.078 42.7886 40 50 40C57.2114 40 64.1786 43.078 70 48.5" stroke="${COLORS.RED_500}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="4 4"/>
  <path d="M22 22L78 78" stroke="${COLORS.RED_500}" stroke-width="4" stroke-linecap="round"/>
</svg>
`;

interface NoConnectionViewProps {
    onRetry?: () => Promise<void> | void;
    title?: string;
    subtitle?: string;
    style?: any;
}

export const NoConnectionView: React.FC<NoConnectionViewProps> = memo(({
    onRetry,
    title = "No connection",
    subtitle = "Please check your internet connectivity\nand try again",
    style,
}) => {
    const [isRetrying, setIsRetrying] = useState(false);

    const handleRetry = useCallback(async () => {
        if (!onRetry) return;
        setIsRetrying(true);
        try {
            await onRetry();
        } catch (error) {
        } finally {
            setIsRetrying(false);
        }
    }, [onRetry]);

    return (
        <View style={[styles.container, style]}>
            <View style={styles.illustrationWrapper}>
                <SvgXml xml={WIFI_OFF_ICON_SVG} width={100} height={100} />
            </View>

            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>

            <TouchableOpacity
                style={styles.retryBtn}
                onPress={handleRetry}
                disabled={isRetrying}
                activeOpacity={0.8}
            >
                {isRetrying ? (
                    <ActivityIndicator color={COLORS.WHITE} size="small" />
                ) : (
                    <Text style={styles.retryBtnText}>Retry</Text>
                )}
            </TouchableOpacity>
        </View>
    );
});

const styles = StyleSheet.create({
    container: {
        flex: 1,
        width: '100%',
        backgroundColor: COLORS.WHITE,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingVertical: 30,
    },
    illustrationWrapper: {
        marginBottom: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 20,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_800,
        textAlign: 'center',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 24,
    },
    retryBtn: {
        backgroundColor: COLORS.BLUE_600,
        paddingHorizontal: 36,
        paddingVertical: 11,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        minWidth: 120,
        elevation: 2,
        shadowColor: COLORS.BLUE_600,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
    },
    retryBtnText: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
    },
});

export default NoConnectionView;

