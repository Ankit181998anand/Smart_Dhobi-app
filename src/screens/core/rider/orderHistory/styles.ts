import { StyleSheet } from 'react-native';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.SCREEN_BG,
  },
  filterSection: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: COLORS.WHITE,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.BORDER_LIGHT,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.SLATE_100,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.BLACK,
    marginLeft: 8,
  },
  statusChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.SLATE_100,
    borderWidth: 1,
    borderColor: COLORS.BORDER_LIGHT,
  },
  filterChipActive: {
    backgroundColor: COLORS.PURPLE_600,
    borderColor: COLORS.PURPLE_600,
  },
  filterChipText: {
    fontSize: 12,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.SLATE_600,
  },
  filterChipTextActive: {
    color: COLORS.WHITE,
  },
  listContent: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
  },
  emptyText: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_SEMIBOLD,
  },
  orderCard: {
    backgroundColor: COLORS.WHITE,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.BORDER_LIGHT,
    shadowColor: COLORS.BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  orderCode: {
    fontSize: 15,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.BLACK,
  },
  orderDate: {
    fontSize: 11,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY_SEMIBOLD,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.SLATE_100,
    marginVertical: 12,
  },
  partiesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  partyBox: {
    flex: 1,
  },
  partyLabel: {
    fontSize: 10,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_400,
    textTransform: 'uppercase',
  },
  partyName: {
    fontSize: 13,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.BLACK,
    marginTop: 2,
  },
  partySub: {
    fontSize: 11,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
    marginTop: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.SCREEN_BG,
  },
  amountLabel: {
    fontSize: 12,
    color: COLORS.GRAY_600,
    fontFamily: FONT_FAMILY_MEDIUM,
  },
  amountVal: {
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.PURPLE_700,
  },
});

export default styles;
