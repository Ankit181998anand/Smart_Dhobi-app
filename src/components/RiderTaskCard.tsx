import React, { memo } from "react";
import { View, Text, TouchableOpacity, Linking, StyleSheet } from "react-native";
import { SvgXml } from "react-native-svg";
import { SVG_ICON } from "../assets/Svg/svgIcon";
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from "../utils/constant";
import { RiderTask } from "../types";
import moment from "moment";
import { getRiderTaskStatusColor, getRiderResponseColor } from "../utils/statusColors";

interface RiderTaskCardProps {
    task: RiderTask;
    onRespond?: (task: RiderTask, resp: 'accepted' | 'declined') => void;
    onAdvanceStatus?: (task: RiderTask) => void;
    actionLoadingId?: string | null;
    onPressCard?: () => void;
}

export const getNextRiderStatus = (task: { taskType: string; status: string }): { nextStatus: string; label: string } | null => {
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
    const completedTime = (task as any).deliveredAt || (task as any).droppedAt || (task as any).completedAt || (task as any).updatedAt || task.respondedAt || task.assignedAt;
    const scheduledTime = task.scheduledAt || (isPickup ? task.pickupTime : task.deliveryTime);

    const isPendingResponse = task.response === 'pending';
    const isDeclined = task.response === 'declined';

    return (
        <TouchableOpacity
            style={[styles.cardContainer, { borderColor: isPickup ? COLORS.BLUE_200 : COLORS.PURPLE_200 }]}
            activeOpacity={onPressCard ? 0.85 : 1}
            onPress={onPressCard}
        >
            <View style={styles.headerRow}>
                <View style={styles.headerLeft}>
                    <View style={[styles.typeBadge, { backgroundColor: isPickup ? COLORS.BLUE_100 : COLORS.PURPLE_100 }]}>
                        <Text style={[styles.typeBadgeText, { color: isPickup ? COLORS.BLUE_800 : COLORS.PURPLE_800 }]}>
                            {task.taskType.toUpperCase()}
                        </Text>
                    </View>
                    <Text style={styles.orderCode} numberOfLines={1}>#{task.orderCode || task.orderId}</Text>
                </View>

                {(() => {
                    const taskColor = getRiderTaskStatusColor(task.status);
                    return (
                        <View style={[styles.statusBadge, { backgroundColor: taskColor.background, borderColor: taskColor.border || taskColor.background, borderWidth: 1 }]}>
                            <Text style={[styles.statusBadgeText, { color: taskColor.text }]}>
                                {task.status.replace(/_/g, ' ').toUpperCase()}
                            </Text>
                        </View>
                    );
                })()}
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

            {((task as any).deliveryNotes || task.deliveryNotes) ? (
                <View style={styles.riderNotesBox}>
                    <SvgXml xml={SVG_ICON.Document_Icon(COLORS.PURPLE_600)} width={12} height={12} style={{ marginTop: 2 }} />
                    <Text style={styles.riderNotesText} numberOfLines={2}>
                        Note: "{(task as any).deliveryNotes || task.deliveryNotes}"
                    </Text>
                </View>
            ) : null}

            {((task as any).cashCollection?.amount !== undefined || (task as any).paymentMethod === 'cod' || Boolean((task as any).cashCollectedAt)) ? (() => {
                const codAmt = (task as any).cashCollection?.amount;
                const codStatus = (((task as any).cashCollection?.status) || '').toLowerCase();
                const isPaid = codStatus === 'completed' || (task as any).paymentStatus === 'completed' || codStatus === 'paid' || (task as any).paymentStatus === 'paid';
                const isCollected = codStatus === 'cash_collected' || (task as any).paymentStatus === 'cash_collected' || Boolean((task as any).cashCollectedAt);

                return (
                    <View style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: isPaid ? '#DCFCE7' : isCollected ? '#EFF6FF' : '#FFFBEB',
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        marginTop: 8,
                        borderWidth: 1,
                        borderColor: isPaid ? '#86EFAC' : isCollected ? '#BFDBFE' : '#FDE68A',
                    }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <SvgXml
                                xml={SVG_ICON.Cash_Icon(isPaid ? '#15803D' : isCollected ? '#1D4ED8' : '#92400E')}
                                width={14}
                                height={14}
                                style={{ marginRight: 6 }}
                            />
                            <Text style={{
                                fontSize: 11,
                                fontFamily: FONT_FAMILY_SEMIBOLD,
                                color: isPaid ? '#15803D' : isCollected ? '#1D4ED8' : '#92400E',
                            }}>
                                {isPaid ? 'Cash Verified' : isCollected ? 'Cash Collected' : 'Cash to Collect (COD)'}
                            </Text>
                        </View>
                        {codAmt !== undefined && codAmt !== null ? (
                            <Text style={{
                                fontSize: 13,
                                fontFamily: FONT_FAMILY_EXTRABOLD,
                                color: isPaid ? '#15803D' : isCollected ? '#1D4ED8' : '#92400E',
                            }}>
                                ₹{codAmt}
                            </Text>
                        ) : null}
                    </View>
                );
            })() : null}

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

                {isCompleted ? (
                    <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.infoTitle, { color: COLORS.GREEN_700, fontFamily: FONT_FAMILY_EXTRABOLD }]}>
                            {isPickup ? 'DROPPED AT' : 'DELIVERED AT'}
                        </Text>
                        <Text style={[styles.infoDate, { color: COLORS.GREEN_800, fontFamily: FONT_FAMILY_SEMIBOLD }]}>
                            {completedTime
                                ? moment(completedTime).format('D MMM, hh:mm a')
                                : (isPickup ? 'Dropped at Dhobi' : 'Delivered')}
                        </Text>
                        {scheduledTime ? (
                            <Text style={{ fontSize: 10, fontFamily: FONT_FAMILY_MEDIUM, color: COLORS.GRAY_500, marginTop: 1 }}>
                                Scheduled: {moment(scheduledTime).format('D MMM, hh:mm a')}
                            </Text>
                        ) : null}
                    </View>
                ) : (
                    <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.infoTitle}>SCHEDULED</Text>
                        <Text style={styles.infoDate}>
                            {scheduledTime ? moment(scheduledTime).format('D MMM, hh:mm a') : 'N/A'}
                        </Text>
                    </View>
                )}
            </View>

            <View style={styles.divider} />

            {isPendingResponse ? (
                <View style={styles.pendingActionBanner}>
                    <SvgXml xml={SVG_ICON.clock_Icon(COLORS.AMBER_600)} width={14} height={14} />
                    <Text style={styles.pendingActionText}>Response Pending • Tap to view & respond</Text>
                    <SvgXml xml={SVG_ICON.arrow_Right(COLORS.AMBER_600)} width={10} height={10} />
                </View>
            ) : isDeclined ? (
                <View style={[styles.declinedBanner, { backgroundColor: getRiderResponseColor('declined').background, borderColor: getRiderResponseColor('declined').border, borderWidth: 1 }]}>
                    <Text style={[styles.declinedText, { color: getRiderResponseColor('declined').text }]}>Task Declined</Text>
                </View>
            ) : isCompleted ? (
                <View style={styles.completedBanner}>
                    <View style={styles.completedLeft}>
                        <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_800)} width={16} height={16} />
                        <Text style={styles.completedText}>
                            {isPickup
                                ? 'Pickup Completed · Dropped at Dhobi'
                                : 'Delivery Completed to Customer'}
                        </Text>
                    </View>
                </View>
            ) : nextObj ? (
                <View style={styles.taskFooterRow}>
                    <View style={styles.nextStepChip}>
                        <Text style={styles.nextStepChipLabel}>Next step:</Text>
                        <Text style={styles.nextStepChipValue}>{nextObj.label}</Text>
                    </View>
                    <View style={styles.viewDetailsRow}>
                        <Text style={styles.viewDetailsText}>View Details</Text>
                        <SvgXml xml={SVG_ICON.arrow_Right(COLORS.PURPLE_600)} width={10} height={10} />
                    </View>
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
        shadowColor: COLORS.BLACK,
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
        backgroundColor: COLORS.BORDER_LIGHT,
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
    riderNotesBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        backgroundColor: '#FAF5FF',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#E9D5FF',
        marginTop: 8,
        gap: 6,
    },
    riderNotesText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: '#475569',
        flex: 1,
        lineHeight: 15,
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
        backgroundColor: COLORS.GREEN_600,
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
        borderColor: COLORS.ERROR,
    },
    declineBtnText: {
        color: COLORS.ERROR,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        fontSize: 12,
    },
    declinedBanner: {
        padding: 8,
        backgroundColor: COLORS.RED_100,
        borderRadius: 8,
        alignItems: 'center',
    },
    declinedText: {
        color: COLORS.RED_800,
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    completedBanner: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: COLORS.GREEN_100,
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
        color: COLORS.GREEN_800,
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
    pendingActionBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFBEB',
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#FDE68A',
        gap: 6,
    },
    pendingActionText: {
        color: '#92400E',
        fontFamily: FONT_FAMILY_SEMIBOLD,
        fontSize: 11,
        flex: 1,
    },
    taskFooterRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 2,
    },
    nextStepChip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FAF5FF',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: '#E9D5FF',
        gap: 4,
        flex: 1,
        marginRight: 8,
    },
    nextStepChipLabel: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.PURPLE_600,
    },
    nextStepChipValue: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_700,
    },
    viewDetailsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    viewDetailsText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
    },
});
