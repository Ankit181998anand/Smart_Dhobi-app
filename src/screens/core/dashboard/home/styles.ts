import { StyleSheet, Dimensions } from "react-native";
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from "../../../../utils/constant";

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH - 42) / 2;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.WHITE,

    },
    title: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        marginBottom: 2,
        color: COLORS.BLACK
    },
    subtitle: {
        fontSize: 12,
        color: COLORS.DarkGray,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        marginBottom: 4,
    },
    rowCardContainer: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 8,
    },
    card: {
        width: CARD_WIDTH,
        minHeight: 70,
        paddingHorizontal: 10,
        paddingVertical: 10,
        borderRadius: 12,
        borderLeftWidth: 4,
        justifyContent: 'center',
    },

    cardContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },

    cardTextContainer: {
        flex: 1,
        marginRight: 6,
        justifyContent: 'center',
    },

    cardTitle: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
        letterSpacing: 0.2,
    },
    ImgIcon: {
        width: 18,
        height: 18,
        tintColor: COLORS.DarkGray
    },
    cardValue: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        marginTop: 2,
        color: COLORS.BLACK,
    },
    sectionTitle: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.BLACK
    },
    contact: {
        marginBottom: 2,
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.DarkGrey
    },
    profileContainer: {
        marginTop: 0,
    },
    profileHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8
    },
    editProfile: {
        color: COLORS.BLUE_600,
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },

    profileCard: {
        padding: 10,
        backgroundColor: COLORS.WHITE,
        borderRadius: 12,
        marginTop: 6,
        borderColor: COLORS.GRAY_300,
        borderWidth: 1,
    },

    avatar: {
        backgroundColor: COLORS.PURPLE_100,
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },

    avatarText: {
        fontSize: 18,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
    },

    profileRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },

    iconRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 4,
    },

    icon: {
        marginRight: 8,
        bottom: 1
    },
    deleteIcon: {
        width: 18,
        height: 18,
        marginRight: 8,
        resizeMode: 'contain',
        tintColor: COLORS.DarkGray
    },

    profileName: {
        fontSize: 15,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
    },

    owner: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
    },

    location: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.DarkGrey,
        flex: 1,
        flexWrap: 'wrap',
    },

    rating: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.DarkGrey
    },

    divider: {
        height: 1,
        backgroundColor: COLORS.GRAY_200,
        marginVertical: 6,
    },

    statusRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 3,
    },

    statusLabel: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_500,
    },

    activeStatus: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GREEN_600,
    },
    statusValue: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
    },

    servicesContainer: {
        paddingBottom: 8,
        paddingHorizontal: 0,
        backgroundColor: COLORS.WHITE,
    },

    servicesHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    addButton: {
        backgroundColor: COLORS.PURPLE_600,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },

    addButtonText: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        fontSize: 12,
    },
    scrollMessage: {
        fontSize: 11,
        color: COLORS.GRAY_500,
        textAlign: 'left',
        marginTop: 2,
        fontStyle: 'italic',
    },
    servicesGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },

    serviceCard: {
        width: 140,
        borderWidth: 1,
        borderColor: COLORS.GRAY_200,
        borderRadius: 8,
        padding: 8,
        backgroundColor: COLORS.WHITE,
    },

    serviceHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },

    serviceName: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
    },

    servicePrice: {
        fontSize: 14,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.PURPLE_600,
    },

    serviceIcons: {
        flexDirection: 'row',
        alignItems: 'center',
    },

    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: COLORS.WHITE,
    },
    headerSection: {
        marginBottom: 6,
        marginTop: 4,
    },
    categorySection: {
        marginTop: 6,
    },
    catCard: {
        marginRight: 10,
        width: 80,
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: COLORS.GRAY_100,
    },
    catGradient: {
        padding: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    catText: {
        fontSize: 10,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        marginTop: 4,
        color: COLORS.BLACK,
        textAlign: 'center',
    },
    promoCard: {
        borderRadius: 16,
        overflow: 'hidden',
        elevation: 3,
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
    },
    promoGradient: {
        padding: 14,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    promoTitle: {
        fontSize: 20,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
    },
    promoSubtitle: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.WHITE,
        opacity: 0.9,
    },
    promoButton: {
        backgroundColor: COLORS.WHITE,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 8,
        marginTop: 6,
        alignSelf: 'flex-start',
    },
    promoButtonText: {
        color: COLORS.PURPLE_600,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        fontSize: 11,
    },
    nearCard: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 20,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: COLORS.BORDER_LIGHT,
        shadowColor: COLORS.SLATE_900,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
        elevation: 4,
    },
    emptyText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_400,
        textAlign: 'center',
        width: '100%',
        marginTop: 10,
    },
    filterContainer: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 20,
        padding: 14,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: COLORS.BORDER_LIGHT,
        shadowColor: COLORS.SLATE_900,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
        elevation: 3,
        zIndex: 1000,
    },
    filterRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    toggleGroup: {
        flexDirection: 'row',
        backgroundColor: COLORS.SLATE_100,
        borderRadius: 14,
        padding: 3,
    },
    toggleBtn: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 11,
    },
    toggleBtnActive: {
        backgroundColor: COLORS.PRIMARY,
        elevation: 2,
        shadowColor: COLORS.PRIMARY,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
    },
    toggleText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.SLATE_500,
    },
    toggleTextActive: {
        color: COLORS.WHITE,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    dropdownWrapper: {
        position: 'relative',
    },
    label: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_500,
        marginRight: 8,
    },
    picker: {
        backgroundColor: COLORS.INDIGO_50,
        borderWidth: 1,
        borderColor: COLORS.INDIGO_200,
        borderRadius: 14,
        paddingHorizontal: 12,
        paddingVertical: 7,
        flexDirection: 'row',
        alignItems: 'center',
        minWidth: 80,
        justifyContent: 'space-between',
    },
    pickerText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.INDIGO_700,
        marginRight: 4,
    },
    actionRow: {
        flexDirection: 'row',
        justifyContent: 'flex-start',
        alignItems: 'center',
        gap: 8,
    },
    locationBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 18,
        backgroundColor: COLORS.PURPLE_50,
        marginRight: 6,
    },
    locationBtnText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.GRAY_600,
        marginLeft: 4,
    },
    findBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        backgroundColor: COLORS.PURPLE_600,
    },
    findBtnText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
        marginLeft: 4,
    },
    locationBadge: {
        backgroundColor: COLORS.BLUE_50,
        padding: 8,
        borderRadius: 8,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: COLORS.BLUE_100,
    },
    locationBadgeTitle: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLUE_800,
        marginBottom: 2,
    },
    locationBadgeText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.BLUE_600,
    },
    distanceText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.PURPLE_600,
        textAlign: 'right',
    },
    dropdownMenu: {
        position: 'absolute',
        top: 38,
        right: 0,
        backgroundColor: COLORS.WHITE,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: COLORS.BORDER_LIGHT,
        width: 120,
        elevation: 25,
        shadowColor: COLORS.BLACK,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.25,
        shadowRadius: 10,
        zIndex: 9999,
        overflow: 'hidden',
    },
    dropdownItem: {
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.SLATE_100,
    },
    dropdownItemText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.GRAY_600,
    },
    bookBtn: {
        backgroundColor: COLORS.PINK_600,
        paddingVertical: 8,
        borderRadius: 10,
        alignItems: 'center',
        marginTop: 8,
    },
    bookBtnText: {
        color: COLORS.WHITE,
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    serviceTagContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginTop: 6,
        gap: 6,
    },
    serviceTag: {
        backgroundColor: COLORS.INDIGO_50,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: COLORS.INDIGO_200,
    },
    serviceTagText: {
        fontSize: 11,
        color: COLORS.INDIGO_700,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    ownerName: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: COLORS.SLATE_500,
        marginTop: 1,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 6,
    },
    infoText: {
        fontSize: 12,
        color: COLORS.SLATE_700,
        fontFamily: FONT_FAMILY_MEDIUM,
        marginLeft: 8,
        flex: 1,
    },
    statText: {
        fontSize: 12,
        color: COLORS.SLATE_500,
        fontFamily: FONT_FAMILY_MEDIUM,
        marginLeft: 4,
    },
});

export default styles;