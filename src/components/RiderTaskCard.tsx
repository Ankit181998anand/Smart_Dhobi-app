import React, { memo } from "react";
import { View, Text, TouchableOpacity, Linking, StyleSheet } from "react-native";
import { SvgXml } from "react-native-svg";
import { SVG_ICON } from "../assets/Svg/svgIcon";
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from "../utils/constant";
import { RiderTask } from "../types";
import moment from "moment";
import { getRiderTaskStatusColor, getRiderResponseColor, getOrderStatusColor } from "../utils/statusColors";

interface RiderTaskCardProps {
    task: RiderTask;
    onRespond?: (task: RiderTask, resp: 'accepted' | 'declined') => void;
    onAdvanceStatus?: (task: RiderTask) => void;
    actionLoadingId?: string | null;
    onPressCard?: () => void;
}

export type RiderTaskBucket = 'pending' | 'active' | 'completed' | 'declined';

export const classifyRiderTask = (task: RiderTask): RiderTaskBucket => {
    const s = (task.status || '').toLowerCase().trim();
    const resp = (task.response || '').toLowerCase().trim();
    const orderStatus = (task.orderStatus || '').toLowerCase().trim();

    if (resp === 'declined' || orderStatus === 'cancelled' || orderStatus === 'rejected') {
        return 'declined';
    }
    if (['dropped_at_dhobi', 'delivered', 'completed'].includes(s) || orderStatus === 'completed') {
        return 'completed';
    }
    if (resp === 'pending') {
        return 'pending';
    }
    return 'active';
};

export const sortRiderTasks = (tasks: RiderTask[]): RiderTask[] => {
    const bucketRank: Record<RiderTaskBucket, number> = {
        pending: 0,
        active: 1,
        completed: 2,
        declined: 3,
    };
    return [...tasks].sort((a, b) => {
        const rankDiff = bucketRank[classifyRiderTask(a)] - bucketRank[classifyRiderTask(b)];
        if (rankDiff !== 0) return rankDiff;
        const timeA = new Date(a.assignedAt || a.respondedAt || a.scheduledAt || 0).getTime();
        const timeB = new Date(b.assignedAt || b.respondedAt || b.scheduledAt || 0).getTime();
        return timeB - timeA;
    });
};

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
    const customerName = task.customerName || task.userName || task.name || '';
    const customerPhone = task.customerMobile || task.userMobile || task.mobile || task.phone || '';
    const dhobiName = task.dhobiName || '';
    const dhobiPhone = task.dhobiMobile || '';

    const fromPartyRole = isPickup ? 'FROM · CUSTOMER' : 'FROM · DHOBI';
    const fromPartyName = isPickup ? customerName : dhobiName;
    const fromPartyPhone = isPickup ? customerPhone : dhobiPhone;

    const toPartyRole = isPickup ? 'TO · DHOBI' : 'TO · CUSTOMER';
    const toPartyName = isPickup ? dhobiName : customerName;
    const toPartyPhone = isPickup ? dhobiPhone : customerPhone;

    const nextObj = getNextRiderStatus(task);
    const statusLower = (task.status || '').toLowerCase().trim();
    const orderStatusLower = (task.orderStatus || '').toLowerCase().trim();
    const isOrderCancelled = orderStatusLower === 'cancelled' || orderStatusLower === 'rejected';
    const isCompleted = !isOrderCancelled && (statusLower === 'dropped_at_dhobi' || statusLower === 'delivered' || statusLower === 'completed');
    const completedTime = (task as any).deliveredAt || (task as any).droppedAt || (task as any).completedAt || (task as any).updatedAt || task.respondedAt || task.assignedAt;
    const scheduledTime = task.scheduledAt || (isPickup ? task.pickupTime : task.deliveryTime);

    const isPendingResponse = !isOrderCancelled && task.response === 'pending';
    const isDeclined = task.response === 'declined';
    const isDeliveryWaitingReady =
        !isPickup && !isOrderCancelled && !isPendingResponse && !isDeclined && statusLower === 'assigned' && orderStatusLower !== 'ready';
    const isPickupWaitingDhobiWash =
        isPickup && isCompleted && ['accepted', 'picked_up', 'dropped_at_dhobi'].includes(orderStatusLower);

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
                            {isPickup ? 'PICKUP LEG' : 'DELIVERY LEG'}
                        </Text>
                    </View>
                    <Text style={styles.orderCode} numberOfLines={1}>#{task.orderCode || task.orderId}</Text>
                </View>

                {(() => {
                    const badgeColor = isOrderCancelled
                        ? getOrderStatusColor(task.orderStatus)
                        : getRiderTaskStatusColor(task.status);
                    const badgeLabel = isOrderCancelled
                        ? `ORDER ${(task.orderStatus || 'cancelled').replace(/_/g, ' ').toUpperCase()}`
                        : task.status.replace(/_/g, ' ').toUpperCase();
                    return (
                        <View style={[styles.statusBadge, { backgroundColor: badgeColor.background, borderColor: badgeColor.border || badgeColor.background, borderWidth: 1 }]}>
                            <Text style={[styles.statusBadgeText, { color: badgeColor.text }]}>
                                {badgeLabel}
                            </Text>
                        </View>
                    );
                })()}
            </View>

            <View style={styles.metaStripRow}>
                {task.orderStatus ? (
                    <View style={styles.metaChip}>
                        <Text style={styles.metaChipText}>Order: {task.orderStatus.replace(/_/g, ' ').toUpperCase()}</Text>
                    </View>
                ) : null}
                {typeof task.itemCount === 'number' && task.itemCount > 0 ? (
                    <View style={styles.metaChip}>
                        <Text style={styles.metaChipText}>
                            {task.itemCount} {task.itemCount === 1 ? 'item' : 'items'}
                        </Text>
                    </View>
                ) : null}
                {isOrderCancelled && task.status ? (
                    <View style={styles.metaChip}>
                        <Text style={styles.metaChipText}>Leg: {task.status.replace(/_/g, ' ').toUpperCase()}</Text>
                    </View>
                ) : null}
            </View>

            <View style={styles.divider} />

            <View style={styles.routeContainer}>
                <View style={styles.stopBlock}>
                    <View style={styles.stopHeaderRow}>
                        <Text style={styles.stopRoleLabel}>{fromPartyRole}</Text>
                        {fromPartyName ? (
                            <Text style={styles.stopPartyName} numberOfLines={1}>{fromPartyName}</Text>
                        ) : null}
                        {fromPartyPhone ? (
                            <TouchableOpacity
                                onPress={() => Linking.openURL(`tel:${fromPartyPhone}`)}
                                style={styles.inlineCallBtn}
                                activeOpacity={0.7}
                            >
                                <SvgXml xml={SVG_ICON.Call_Icon(COLORS.PURPLE_600)} width={11} height={11} />
                                <Text style={styles.inlineCallText}>{fromPartyPhone}</Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>
                    <Text style={styles.routeText} numberOfLines={2}>{task.from || 'N/A'}</Text>
                </View>

                <View style={styles.stopBlock}>
                    <View style={styles.stopHeaderRow}>
                        <Text style={styles.stopRoleLabel}>{toPartyRole}</Text>
                        {toPartyName ? (
                            <Text style={styles.stopPartyName} numberOfLines={1}>{toPartyName}</Text>
                        ) : null}
                        {toPartyPhone ? (
                            <TouchableOpacity
                                onPress={() => Linking.openURL(`tel:${toPartyPhone}`)}
                                style={styles.inlineCallBtn}
                                activeOpacity={0.7}
                            >
                                <SvgXml xml={SVG_ICON.Call_Icon(COLORS.PURPLE_600)} width={11} height={11} />
                                <Text style={styles.inlineCallText}>{toPartyPhone}</Text>
                            </TouchableOpacity>
                        ) : null}
                    </View>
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
                    <Text style={styles.infoTitle}>SCHEDULED</Text>
                    <Text style={styles.infoDate}>
                        {scheduledTime ? moment(scheduledTime).format('D MMM, hh:mm a') : 'N/A'}
                    </Text>
                </View>

                {isOrderCancelled ? (
                    <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.infoTitle, { color: COLORS.RED_600, fontFamily: FONT_FAMILY_EXTRABOLD }]}>
                            ORDER STATUS
                        </Text>
                        <Text style={[styles.infoDate, { color: COLORS.RED_600, fontFamily: FONT_FAMILY_SEMIBOLD }]}>
                            Cancelled
                        </Text>
                    </View>
                ) : isCompleted ? (
                    <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.infoTitle, { color: COLORS.GREEN_700, fontFamily: FONT_FAMILY_EXTRABOLD }]}>
                            {isPickup ? 'DROPPED AT' : 'DELIVERED AT'}
                        </Text>
                        <Text style={[styles.infoDate, { color: COLORS.GREEN_800, fontFamily: FONT_FAMILY_SEMIBOLD }]}>
                            {completedTime
                                ? moment(completedTime).format('D MMM, hh:mm a')
                                : (isPickup ? 'Dropped at Dhobi' : 'Delivered')}
                        </Text>
                    </View>
                ) : (
                    <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.infoTitle}>RIDER RESPONSE</Text>
                        <Text style={[styles.infoDate, { textTransform: 'capitalize' }]}>
                            {task.response || 'pending'}
                        </Text>
                    </View>
                )}
            </View>

            <View style={styles.divider} />

            {isOrderCancelled ? (
                <View style={[styles.declinedBanner, { backgroundColor: getOrderStatusColor('cancelled').background, borderColor: getOrderStatusColor('cancelled').border, borderWidth: 1 }]}>
                    <Text style={[styles.declinedText, { color: getOrderStatusColor('cancelled').text }]}>
                        Order Cancelled{statusLower === 'dropped_at_dhobi' ? ' · Pickup was dropped at Dhobi' : statusLower === 'delivered' ? ' · Leg was marked delivered' : ''}
                    </Text>
                </View>
            ) : isPendingResponse ? (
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
                            {isPickupWaitingDhobiWash
                                ? 'Pickup Dropped · Waiting for Dhobi to process'
                                : isPickup
                                    ? 'Pickup Completed · Dropped at Dhobi'
                                    : 'Delivery Completed to Customer'}
                        </Text>
                    </View>
                </View>
            ) : isDeliveryWaitingReady ? (
                <View style={styles.pendingActionBanner}>
                    <SvgXml xml={SVG_ICON.clock_Icon(COLORS.AMBER_600)} width={14} height={14} />
                    <Text style={styles.pendingActionText}>Waiting for Dhobi to mark Ready for Delivery</Text>
                    <SvgXml xml={SVG_ICON.arrow_Right(COLORS.AMBER_600)} width={10} height={10} />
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
    metaStripRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: 8,
    },
    metaChip: {
        backgroundColor: COLORS.GRAY_100,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    metaChipText: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_700,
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
        gap: 10,
    },
    stopBlock: {
        gap: 3,
    },
    stopHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
    },
    stopRoleLabel: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.GRAY_500,
        letterSpacing: 0.3,
    },
    stopPartyName: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
        flexShrink: 1,
    },
    inlineCallBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.PURPLE_50,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
        gap: 3,
    },
    inlineCallText: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_700,
    },
    routeText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_700,
        lineHeight: 16,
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
