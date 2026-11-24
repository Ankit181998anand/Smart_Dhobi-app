import { StyleSheet } from 'react-native';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../utils/constant';

export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.GRAY_50,
    },
    headerRightActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    markAllBtn: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        marginRight: 8,
        borderRadius: 12,
        backgroundColor: COLORS.PURPLE_100,
    },
    markAllText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
    },
    clearAllBtn: {
        padding: 4,
    },
    loadingBox: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        padding: 16,
        paddingBottom: 40,
    },
    card: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 16,
        padding: 14,
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: COLORS.GRAY_200,
    },
    unreadCard: {
        backgroundColor: COLORS.PURPLE_50,
        borderColor: COLORS.PURPLE_200,
    },
    iconContainer: {
        position: 'relative',
        marginRight: 12,
    },
    iconCircle: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    unreadIconCircle: {
        backgroundColor: COLORS.PURPLE_600,
    },
    readIconCircle: {
        backgroundColor: COLORS.GRAY_100,
    },
    unreadDot: {
        position: 'absolute',
        top: 0,
        right: 0,
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: COLORS.PURPLE_600,
        borderWidth: 1.5,
        borderColor: COLORS.WHITE,
    },
    contentContainer: {
        flex: 1,
        marginRight: 8,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    itemTitle: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_700,
        flex: 1,
        marginRight: 6,
    },
    unreadTitle: {
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    timeText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_400,
    },
    itemMessage: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_600,
        lineHeight: 18,
    },
    deleteBtn: {
        padding: 6,
    },
    emptyContainer: {
        marginTop: 100,
        alignItems: 'center',
        paddingHorizontal: 30,
    },
    emptyIconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: COLORS.PURPLE_100,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    emptyTitle: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        marginBottom: 8,
    },
    emptySubtitle: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        textAlign: 'center',
        lineHeight: 18,
    },
});

export default styles;
