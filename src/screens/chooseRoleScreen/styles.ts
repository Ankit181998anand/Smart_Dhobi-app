import { StyleSheet } from "react-native";
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_REGULAR } from "../../utils/constant";

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.WHITE,
    },
    subContainer: {
        flex: 1,
        width: '100%',
        paddingHorizontal: 30,
        justifyContent: 'center',
        alignItems: 'center',
        paddingBottom: 40,
    },
    logo: {
        width: 220,
        height: 220,
        marginBottom: 20,
    },
    title: {
        fontSize: 30,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK,
        textAlign: 'center',
    },
    subTitle: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        textAlign: 'center',
        marginTop: 8,
        lineHeight: 24,
    },
    buttonContainer: {
        width: '100%',
        alignItems: 'stretch',
        marginTop: 50,
    },
    loginWrapper: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 30,
    },
    loginText: {
        fontSize: 15,
        color: COLORS.GRAY_400,
        fontFamily: FONT_FAMILY_MEDIUM,
    },
    loginLink: {
        fontSize: 15,
        color: COLORS.PURPLE_600,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    customerBtnWrapper: {
        width: '100%',
        height: 48,
        marginBottom: 15,
        borderRadius: 24,
        shadowColor: COLORS.PURPLE_600,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 4,
    },
    customerBtnGradient: {
        width: '100%',
        height: '100%',
        borderRadius: 24,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 22,
    },
    customerBtnText: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.WHITE,
        letterSpacing: 0.3,
        marginRight: 8,
    },
    providerBtnWrapper: {
        width: '100%',
        height: 48,
        borderRadius: 24,
        borderWidth: 1.5,
        borderColor: COLORS.PURPLE_200,
        backgroundColor: COLORS.WHITE,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 22,
    },
    providerBtnText: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_REGULAR,
        color: COLORS.PURPLE_600,
        letterSpacing: 0.3,
        marginRight: 8,
    },
});

export default styles;