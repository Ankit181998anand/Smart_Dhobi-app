import React, { memo } from "react";
import { View, Text, TouchableOpacity, ActivityIndicator, Linking, StyleSheet } from "react-native";
import { SvgXml } from "react-native-svg";
import { SVG_ICON } from "../assets/Svg/svgIcon";
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from "../utils/constant";
import { RiderTask } from "../types";
import moment from "moment";

interface RiderTaskCardProps {
    task: RiderTask;
    onRespond: (task: RiderTask, resp: 'accepted' | 'declined') => void;
    onAdvanceStatus: (task: RiderTask) => void;
    actionLoadingId: string | null;
    onPressCard?: () => void;
}

export const getNextRiderStatus = (task: RiderTask): { nextStatus: string; label: string } | null => {
    const s = (task.status || '').toLowerCase().trim();
    if (task.taskType === 'pickup') {
        if (s === 'assigned' || s === 'pending') return { nextStatus: 'arrived', label: 'Mark Arrived' };
        if (s === 'arrived') return { nextStatus: 'picked_up', label: 'Mark Picked Up' };
        if (s === 'picked_up') return { nextStatus: 'dropped_at_dhobi', label: 'Mark Dropped at Dhobi' };
        return null;
    } else {
        if (s === 'assigned' || s === 'pending') return { nextStatus: 'picked_up_from_dhobi', label: 'Pick Up from Dhobi' };
        if (s === 'picked_up_from_dhobi') return { nextStatus: 'arrived', label: 'Mark Arrived' };
        if (s === 'arrived') return { nextStatus: 'delivered', label: 'Mark Delivered' };
        return null;
    }
};

const RiderTaskCard: React.FC<RiderTaskCardProps> = ({
    task,
    onRespond,
    onAdvanceStatus,
    actionLoadingId,
    onPressCard,
}) => {
    const isPickup = task.taskType === 'pickup';
    const contactName = isPickup
        ? (task.customerName || task.userName || task.name || task.dhobiName || '')
        : (task.dhobiName || task.customerName || task.userName || task.name || '');
    const contactPhone = isPickup
        ? (task.customerMobile || task.userMobile || task.mobile || task.phone || task.dhobiMobile || '')
        : (task.dhobiMobile || task.customerMobile || task.userMobile || task.mobile || task.phone || '');
    const nextObj = getNextRiderStatus(task);
    const statusLower = (task.status || '').toLowerCase().trim();
    const isCompleted = statusLower === 'dropped_at_dhobi' || statusLower === 'delivered' || statusLower === 'completed';

    const isPendingResponse = task.response === 'pending';
    const isDeclined = task.response === 'declined';
    const isLoading = actionLoadingId === task.orderId + task.taskType;

    return (
        <TouchableOpacity
            style={[styles.cardContainer, { borderColor: isPickup ? '#BFDBFE' : '#E9D5FF' }]}
            activeOpacity={onPressCard ? 0.85 : 1}
            onPress={onPressCard}
        >
            <View style={styles.headerRow}>
                <View style={styles.headerLeft}>
                    <View style={[styles.typeBadge, { backgroundColor: isPickup ? '#DBEAFE' : '#F3E8FF' }]}>
                        <Text style={[styles.typeBadgeText, { color: isPickup ? '#1E40AF' : '#6B21A8' }]}>
                            {task.taskType.toUpperCase()}
                        </Text>
                    </View>
                    <Text style={styles.orderCode} numberOfLines={1}>#{task.orderCode || task.orderId}</Text>
                </View>

                <View style={[styles.statusBadge, { backgroundColor: isCompleted ? '#DCFCE7' : '#FEF3C7' }]}>
                    <Text style={[styles.statusBadgeText, { color: isCompleted ? '#166534' : '#92400E' }]}>
                        {task.status.replace(/_/g, ' ').toUpperCase()}
                    </Text>
                </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.routeContainer}>
                <View style={styles.routeRow}>
                    <Text style={styles.routeLabel}>FROM:</Text>
                    <Text style={styles.routeText} numberOfLines={2}>{task.from || 'N/A'}</Text>
                </View>
                <View style={styles.routeRow}>
                    <Text style={styles.routeLabel}>TO:</Text>
                    <Text style={styles.routeText} numberOfLines={2}>{task.to || 'N/A'}</Text>
                </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.infoRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.infoTitle}>CONTACT</Text>
                    <Text style={styles.infoName} numberOfLines={1}>{contactName || 'N/A'}</Text>
                    {contactPhone ? (
                        <TouchableOpacity
                            onPress={() => Linking.openURL(`tel:${contactPhone}`)}
                            style={styles.phoneRow}
                            activeOpacity={0.7}
                        >
                            <SvgXml xml={SVG_ICON.Call_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                            <Text style={styles.phoneText}>{contactPhone}</Text>
                        </TouchableOpacity>
                    ) : null}
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.infoTitle}>SCHEDULED</Text>
                    <Text style={styles.infoDate}>
                        {task.scheduledAt ? moment(task.scheduledAt).format('D MMM, hh:mm a') : 'N/A'}
                    </Text>
                </View>
            </View>

            <View style={styles.divider} />

            {isPendingResponse ? (
                <View style={styles.actionRow}>
                    <TouchableOpacity
                        style={[styles.btn, styles.acceptBtn]}
                        onPress={() => onRespond(task, 'accepted')}
                        disabled={isLoading}
                        activeOpacity={0.8}
                    >
                        {isLoading ? (
                            <ActivityIndicator size="small" color={COLORS.WHITE} />
                        ) : (
                            <Text style={styles.acceptBtnText}>Accept</Text>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.btn, styles.declineBtn]}
                        onPress={() => onRespond(task, 'declined')}
                        disabled={isLoading}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.declineBtnText}>Decline</Text>
                    </TouchableOpacity>
                </View>
            ) : isDeclined ? (
                <View style={styles.declinedBanner}>
                    <Text style={styles.declinedText}>Task Declined</Text>
                </View>
            ) : isCompleted ? (
                <View style={styles.completedBanner}>
                    <View style={styles.completedLeft}>
                        <SvgXml xml={SVG_ICON.Check_Circle('#166534')} width={16} height={16} />
                        <Text style={styles.completedText}>Leg Completed</Text>
                    </View>
                </View>
            ) : nextObj ? (
                <View style={styles.actionRow}>
                    <TouchableOpacity
                        style={[
                            styles.btn,
                            styles.advanceBtn,
                            (task.taskType === 'delivery' && task.status === 'assigned' && task.orderStatus !== 'ready') && styles.disabledBtn
                        ]}
                        onPress={() => onAdvanceStatus(task)}
                        disabled={isLoading}
                        activeOpacity={0.8}
                    >
                        {isLoading ? (
                            <ActivityIndicator size="small" color={COLORS.WHITE} />
                        ) : (
                            <Text style={styles.advanceBtnText}>{nextObj.label}</Text>
                        )}
                    </TouchableOpacity>
                </View>
            ) : null}
        </TouchableOpacity>
    );
};

export default memo(RiderTaskCard);

const styles = StyleSheet.create({
    cardContainer: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 14,
        padding: 14,
        marginBottom: 12,
        borderWidth: 1.5,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        flexShrink: 1,
        marginRight: 6,
    },
    typeBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    typeBadgeText: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    orderCode: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        flexShrink: 1,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 12,
    },
    statusBadgeText: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    divider: {
        height: 1,
        backgroundColor: '#E2E8F0',
        marginVertical: 8,
    },
    routeContainer: {
        gap: 6,
    },
    routeRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    routeLabel: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_400,
        width: 45,
    },
    routeText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.BLACK,
        flex: 1,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    infoTitle: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_400,
    },
    infoName: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
        marginTop: 1,
    },
    phoneRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 2,
    },
    phoneText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
        marginLeft: 4,
    },
    infoDate: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.BLACK,
        marginTop: 2,
    },
    actionRow: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 2,
    },
    btn: {
        paddingVertical: 9,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    acceptBtn: {
        flex: 1,
        backgroundColor: '#16A34A',
    },
    acceptBtnText: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        fontSize: 12,
    },
    declineBtn: {
        flex: 1,
        backgroundColor: COLORS.WHITE,
        borderWidth: 1.5,
        borderColor: '#EF4444',
    },
    declineBtnText: {
        color: '#EF4444',
        fontFamily: FONT_FAMILY_SEMIBOLD,
        fontSize: 12,
    },
    declinedBanner: {
        padding: 8,
        backgroundColor: '#FEE2E2',
        borderRadius: 8,
        alignItems: 'center',
    },
    declinedText: {
        color: '#991B1B',
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    completedBanner: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#DCFCE7',
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
    },
    completedLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    completedText: {
        color: '#166534',
        fontFamily: FONT_FAMILY_SEMIBOLD,
        fontSize: 12,
    },
    advanceBtn: {
        flex: 1,
        backgroundColor: COLORS.PURPLE_600,
    },
    disabledBtn: {
        backgroundColor: COLORS.GRAY_400,
    },
    advanceBtnText: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        fontSize: 12,
    },
});
