import { StyleSheet } from "react-native";
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from "../../../utils/constant";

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
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    card: {
        width: '48%',
        height: 70,
        paddingHorizontal: 10,
        borderRadius: 12,
        borderLeftWidth: 5,
        justifyContent: 'center',
    },

    cardContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },

    cardTitle: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
    },
    ImgIcon: {
        width: 18,
        height: 18,
        tintColor: COLORS.DarkGray
    },
    cardValue: {
        fontSize: 16,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        marginTop: 4,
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
        color: '#2563EB',
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },

    profileCard: {
        padding: 10,
        backgroundColor: '#fff',
        borderRadius: 12,
        marginTop: 6,
        borderColor: '#ccc',
        borderWidth: 1,
    },

    avatar: {
        backgroundColor: '#F3E8FF',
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
        color: '#9333EA',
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
        color: '#6B7280',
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
        backgroundColor: '#E5E7EB',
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
        color: '#6B7280',
    },

    activeStatus: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: 'green',
    },
    statusValue: {
        fontSize: 13,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: COLORS.BLACK,
    },

    servicesContainer: {
        paddingBottom: 8,
        paddingHorizontal: 0,
        backgroundColor: '#fff',
    },

    servicesHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    addButton: {
        backgroundColor: '#A000F1',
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
        borderColor: '#E5E7EB',
        borderRadius: 8,
        padding: 8,
        backgroundColor: '#fff',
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
        color: '#A000F1',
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
        borderColor: '#E2E8F0',
        shadowColor: '#0F172A',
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
        borderColor: '#E2E8F0',
        shadowColor: '#0F172A',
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
        backgroundColor: '#F1F5F9',
        borderRadius: 14,
        padding: 3,
    },
    toggleBtn: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 11,
    },
    toggleBtnActive: {
        backgroundColor: '#4F46E5',
        elevation: 2,
        shadowColor: '#4F46E5',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
    },
    toggleText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#64748B',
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
        color: '#6B7280',
        marginRight: 8,
    },
    picker: {
        backgroundColor: '#EEF2FF',
        borderWidth: 1,
        borderColor: '#C7D2FE',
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
        color: '#4338CA',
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
        backgroundColor: '#FAF5FF',
        marginRight: 6,
    },
    locationBtnText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#4B5563',
        marginLeft: 4,
    },
    findBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        backgroundColor: '#A000F1',
    },
    findBtnText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_EXTRABOLD,
        color: COLORS.WHITE,
        marginLeft: 4,
    },
    locationBadge: {
        backgroundColor: '#EFF6FF',
        padding: 8,
        borderRadius: 8,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#DBEAFE',
    },
    locationBadgeTitle: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#1E40AF',
        marginBottom: 2,
    },
    locationBadgeText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: '#2563EB',
    },
    distanceText: {
        fontSize: 11,
        fontFamily: FONT_FAMILY_SEMIBOLD,
        color: '#9333EA',
        textAlign: 'right',
    },
    dropdownMenu: {
        position: 'absolute',
        top: 38,
        right: 0,
        backgroundColor: COLORS.WHITE,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        width: 120,
        elevation: 25,
        shadowColor: '#000',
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
        borderBottomColor: '#F1F5F9',
    },
    dropdownItemText: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: '#4B5563',
    },
    bookBtn: {
        backgroundColor: '#D81B60',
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
        backgroundColor: '#EEF2FF',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#C7D2FE',
    },
    serviceTagText: {
        fontSize: 11,
        color: '#4338CA',
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    ownerName: {
        fontSize: 12,
        fontFamily: FONT_FAMILY_MEDIUM,
        color: '#64748B',
        marginTop: 1,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 6,
    },
    infoText: {
        fontSize: 12,
        color: '#334155',
        fontFamily: FONT_FAMILY_MEDIUM,
        marginLeft: 8,
        flex: 1,
    },
    statText: {
        fontSize: 12,
        color: '#64748B',
        fontFamily: FONT_FAMILY_MEDIUM,
        marginLeft: 4,
    },
});

export default styles;