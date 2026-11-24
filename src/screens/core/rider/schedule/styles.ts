import { StyleSheet } from 'react-native';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.SCREEN_BG,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
  },
  card: {
    backgroundColor: COLORS.WHITE,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.BORDER_LIGHT,
    shadowColor: COLORS.BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.BLACK,
    marginLeft: 8,
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  dayChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.SLATE_100,
    borderWidth: 1,
    borderColor: COLORS.BORDER_LIGHT,
    minWidth: 44,
    alignItems: 'center',
  },
  dayChipActive: {
    backgroundColor: COLORS.PURPLE_600,
    borderColor: COLORS.PURPLE_600,
  },
  dayChipText: {
    fontSize: 13,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.SLATE_600,
  },
  dayChipTextActive: {
    color: COLORS.WHITE,
  },
  selectedDaysSub: {
    fontSize: 13,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
    marginTop: 4,
  },
  timeInputsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timeInputBox: {
    flex: 1,
  },
  timeLabel: {
    fontSize: 12,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_600,
    marginBottom: 6,
  },
  timeInput: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.BORDER_LIGHT,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.BLACK,
    backgroundColor: COLORS.CREAM_50,
  },
});

export default styles;
