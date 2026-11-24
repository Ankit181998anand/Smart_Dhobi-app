import React from 'react';
import {
    Modal,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    StyleSheet,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';

export interface ReasonActionModalProps {
    visible: boolean;
    title: string;
    subtitle: string;
    iconSvg?: string;
    presetReasons?: string[];
    placeholder?: string;
    reason: string;
    onChangeReason: (text: string) => void;
    onDismiss: () => void;
    onConfirm: () => void;
    isLoading?: boolean;
    confirmText?: string;
    dismissText?: string;
    confirmBtnColor?: string;
    maxLength?: number;
}

export const ReasonActionModal: React.FC<ReasonActionModalProps> = ({
    visible,
    title,
    subtitle,
    iconSvg,
    presetReasons = [],
    placeholder = 'Enter reason (Required)',
    reason,
    onChangeReason,
    onDismiss,
    onConfirm,
    isLoading = false,
    confirmText = 'Confirm',
    dismissText = 'Keep Order',
    confirmBtnColor = COLORS.RED_600,
    maxLength = 500,
}) => {
    const isConfirmDisabled = isLoading || !reason.trim();

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={() => !isLoading && onDismiss()}
        >
            <View style={styles.modalOverlay}>
                <View style={styles.modalContainer}>
                    <View style={styles.modalIconCircle}>
                        <SvgXml
                            xml={iconSvg || SVG_ICON.Cancel_Icon(COLORS.RED_600)}
                            width={28}
                            height={28}
                        />
                    </View>
                    <Text style={styles.modalTitle}>{title}</Text>
                    <Text style={styles.modalSubtitle}>{subtitle}</Text>

                    <Text style={styles.inputLabel}>
                        Reason <Text style={{ color: COLORS.RED_600 }}>*</Text>
                    </Text>

                    {presetReasons.length > 0 && (
                        <View style={styles.presetChipContainer}>
                            {presetReasons.map((preset) => {
                                const isSelected = reason === preset;
                                return (
                                    <TouchableOpacity
                                        key={preset}
                                        onPress={() => onChangeReason(preset)}
                                        style={[
                                            styles.presetChip,
                                            isSelected && styles.presetChipSelected,
                                        ]}
                                        activeOpacity={0.7}
                                    >
                                        <Text
                                            style={[
                                                styles.presetChipText,
                                                isSelected && styles.presetChipTextSelected,
                                            ]}
                                        >
                                            {preset}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    )}

                    <View style={styles.inputBox}>
                        <TextInput
                            style={styles.textInput}
                            placeholder={placeholder}
                            placeholderTextColor={COLORS.GRAY_400}
                            value={reason}
                            onChangeText={(text) => {
                                if (text.length <= maxLength) onChangeReason(text);
                            }}
                            multiline
                            numberOfLines={3}
                            maxLength={maxLength}
                            textAlignVertical="top"
                        />
                        <Text style={styles.charCount}>
                            {reason.length}/{maxLength}
                        </Text>
                    </View>

                    <View style={styles.btnRow}>
                        <TouchableOpacity
                            style={styles.dismissBtn}
                            onPress={onDismiss}
                            disabled={isLoading}
                            activeOpacity={0.7}
                        >
                            <Text style={styles.dismissText}>{dismissText}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[
                                styles.confirmBtn,
                                { backgroundColor: confirmBtnColor },
                                isConfirmDisabled && { opacity: 0.5 },
                            ]}
                            onPress={onConfirm}
                            disabled={isConfirmDisabled}
                            activeOpacity={0.8}
                        >
                            {isLoading ? (
                                <ActivityIndicator color={COLORS.WHITE} size="small" />
                            ) : (
                                <Text style={styles.confirmText}>{confirmText}</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContainer: {
        width: '100%',
        backgroundColor: COLORS.WHITE,
        borderRadius: 24,
        padding: 22,
        alignItems: 'center',
    },
    modalIconCircle: {
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: '#FEE2E2',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 14,
    },
    modalTitle: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: '#0F172A',
        textAlign: 'center',
        marginBottom: 8,
    },
    modalSubtitle: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: '#64748B',
        textAlign: 'center',
        marginBottom: 16,
        lineHeight: 18,
    },
    inputLabel: {
        alignSelf: 'flex-start',
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#334155',
        marginBottom: 6,
    },
    presetChipContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: 10,
        alignSelf: 'stretch',
    },
    presetChip: {
        backgroundColor: COLORS.GRAY_100,
        borderColor: COLORS.GRAY_300,
        borderWidth: 1,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 16,
    },
    presetChipSelected: {
        backgroundColor: COLORS.PURPLE_100,
        borderColor: COLORS.PURPLE_600,
    },
    presetChipText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_700,
    },
    presetChipTextSelected: {
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_700,
    },
    inputBox: {
        width: '100%',
        borderWidth: 1.5,
        borderColor: '#E2E8F0',
        borderRadius: 14,
        backgroundColor: '#F8FAFC',
        padding: 10,
        marginBottom: 18,
    },
    textInput: {
        minHeight: 70,
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: '#0F172A',
        lineHeight: 18,
        padding: 0,
    },
    charCount: {
        alignSelf: 'flex-end',
        fontSize: 10.5,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: '#94A3B8',
        marginTop: 4,
    },
    btnRow: {
        flexDirection: 'row',
        gap: 10,
        width: '100%',
    },
    dismissBtn: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 14,
        backgroundColor: '#F1F5F9',
        alignItems: 'center',
        justifyContent: 'center',
    },
    dismissText: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#475569',
    },
    confirmBtn: {
        flex: 1.3,
        paddingVertical: 14,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    confirmText: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
    },
});

export default ReasonActionModal;
