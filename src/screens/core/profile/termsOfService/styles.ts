import { StyleSheet } from 'react-native';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_REGULAR, FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';

export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.WHITE,
    },
    scrollView: {
        flex: 1,
    },
    contentContainer: {
        padding: 20,
        paddingBottom: 40,
    },
    importantBox: {
        backgroundColor: COLORS.ROSE_50,
        padding: 15,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.ROSE_200,
        marginBottom: 30,
    },
    importantTitle: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.ROSE_700,
        marginBottom: 8,
    },
    importantText: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.ROSE_900,
        lineHeight: 20,
    },
    section: {
        marginBottom: 25,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    numberBadge: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: COLORS.PURPLE_600,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    numberText: {
        color: COLORS.WHITE,
        fontSize: 14,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    sectionTitle: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
    },
    sectionContent: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.GRAY_700,
        lineHeight: 22,
        marginLeft: 40,
    },
    contactSection: {
        marginTop: 10,
        backgroundColor: COLORS.GRAY_50,
        padding: 15,
        borderRadius: 12,
    },
    contactText: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.GRAY_600,
        lineHeight: 20,
        textAlign: 'center',
    },
    footer: {
        marginTop: 30,
        paddingTop: 20,
        borderTopWidth: 1,
        borderTopColor: COLORS.GRAY_100,
        alignItems: 'center',
    },
    footerText: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_400,
    },
});

export default styles;
