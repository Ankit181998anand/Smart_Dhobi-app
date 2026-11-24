import { StyleSheet } from 'react-native';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM } from '../../../../utils/constant';

export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.GRAY_50,
    },
    avatarSection: {
        alignItems: 'center',
        marginVertical: 16,
    },
    avatarWrapper: {
        position: 'relative',
        marginBottom: 10,
    },
    avatarGradientRing: {
        width: 94,
        height: 94,
        borderRadius: 47,
        padding: 3,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: COLORS.VIOLET_500,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
    },
    avatarInner: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: COLORS.VIOLET_50,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarTextLarge: {
        fontSize: 36,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
    },
    userNameText: {
        fontSize: 20,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        marginBottom: 4,
    },
    roleBadgeContainer: {
        marginBottom: 8,
    },
    roleBadge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 20,
    },
    roleBadgeText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
        letterSpacing: 0.8,
    },
    infoText: {
        fontSize: 13,
        color: COLORS.GRAY_400,
        fontFamily: FONT_FAMILY_MEDIUM,
        textAlign: 'center',
    },
    formCard: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 16,
        padding: 16,
        borderWidth: 1,
        borderColor: COLORS.GRAY_100,
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
        elevation: 2,
        marginTop: 5,
    },
    footer: {
        padding: 20,
        backgroundColor: COLORS.WHITE,
        borderTopWidth: 1,
        borderTopColor: COLORS.GRAY_100,
    },
    saveBtn: {
        height: 52,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
    },
    saveBtnText: {
        color: COLORS.WHITE,
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
});

export default styles;
