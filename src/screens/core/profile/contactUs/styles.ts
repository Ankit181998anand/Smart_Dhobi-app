import { StyleSheet } from 'react-native';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_REGULAR, FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';

export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.WHITE,
    },
    content: {
        flex: 1,
        padding: 20,
    },
    infoCard: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 20,
        padding: 20,
        elevation: 4,
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        marginBottom: 25,
    },
    infoTitle: {
        fontSize: 20,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        marginBottom: 8,
    },
    infoSubtitle: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.GRAY_500,
        lineHeight: 20,
        marginBottom: 20,
    },
    contactItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.GRAY_50,
    },
    iconBox: {
        width: 48,
        height: 48,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    contactDetails: {
        flex: 1,
    },
    contactLabel: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_400,
        marginBottom: 2,
    },
    contactValue: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    supportBox: {
        borderRadius: 20,
        overflow: 'hidden',
    },
    supportGradient: {
        padding: 20,
        alignItems: 'center',
    },
    supportTitle: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
        marginBottom: 8,
    },
    supportText: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.WHITE_TRANSLUCENT_90,
        textAlign: 'center',
        lineHeight: 20,
    },
    footer: {
        padding: 20,
        alignItems: 'center',
    },
    footerText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_300,
    },
});

export default styles;
