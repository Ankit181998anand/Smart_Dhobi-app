import { StyleSheet } from 'react-native';
import COLORS, {
    FONT_FAMILY_BOLD,
    FONT_FAMILY_EXTRABOLD,
    FONT_FAMILY_MEDIUM,
    FONT_FAMILY_REGULAR,
    FONT_FAMILY_SEMIBOLD,
} from '../../../../utils/constant';

export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    listContent: {
        padding: 16,
        paddingBottom: 32,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    loadingText: {
        marginTop: 10,
        fontSize: 14,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_600,
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 80,
        paddingHorizontal: 24,
    },
    emptyIconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#F3E8FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    emptyTitle: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_BOLD,
        color: COLORS.GRAY_800,
        marginBottom: 6,
    },
    emptySubtitle: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.GRAY_500,
        textAlign: 'center',
        lineHeight: 18,
    },
    refundCard: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 16,
        padding: 16,
        marginBottom: 14,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 2,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    orderIdText: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_BOLD,
        color: COLORS.GRAY_800,
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        borderWidth: 1,
    },
    statusBadgeText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        letterSpacing: 0.5,
    },
    amountRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 10,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: '#F1F5F9',
        marginBottom: 10,
    },
    amountBlock: {
        flexDirection: 'column',
    },
    amountLabel: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        marginBottom: 2,
    },
    amountValue: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_BOLD,
        color: COLORS.PURPLE_700,
    },
    reasonBox: {
        backgroundColor: '#F8FAFC',
        borderRadius: 10,
        padding: 10,
        marginBottom: 10,
    },
    reasonLabel: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_600,
        marginBottom: 2,
    },
    reasonText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.GRAY_700,
        fontStyle: 'italic',
    },
    remarksBox: {
        backgroundColor: '#FEF2F2',
        borderRadius: 10,
        padding: 10,
        borderWidth: 1,
        borderColor: '#FECACA',
        marginBottom: 10,
    },
    remarksLabel: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_BOLD,
        color: COLORS.RED_700,
        marginBottom: 2,
    },
    remarksText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.RED_600,
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 2,
    },
    dateText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.GRAY_400,
    },
    viewOrderText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
    },
    footerLoader: {
        paddingVertical: 16,
        alignItems: 'center',
    },
});

export default styles;
