import { StyleSheet } from 'react-native';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_MEDIUM, FONT_FAMILY_SEMIBOLD } from '../../../../utils/constant';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.SCREEN_BG,
  },
  scrollContent: {
    padding: 16,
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  docCard: {
    width: '47.5%',
    backgroundColor: COLORS.WHITE,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.BORDER_LIGHT,
    minHeight: 180,
    justifyContent: 'space-between',
    shadowColor: COLORS.BLACK,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  docCardUploaded: {
    borderColor: COLORS.GREEN_200,
    backgroundColor: COLORS.GREEN_50,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.PURPLE_50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.GREEN_100,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 3,
  },
  uploadedText: {
    fontSize: 10,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GREEN_800,
  },
  docTitle: {
    fontSize: 14,
    fontFamily: FONT_FAMILY_EXTRABOLD,
    color: COLORS.BLACK,
  },
  docSub: {
    fontSize: 10,
    color: COLORS.GRAY_500,
    fontFamily: FONT_FAMILY_MEDIUM,
    marginTop: 2,
    marginBottom: 10,
  },
  dropZone: {
    height: 80,
    borderWidth: 1.5,
    borderColor: COLORS.SLATE_300,
    borderStyle: 'dashed',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.SCREEN_BG,
  },
  clickUploadText: {
    fontSize: 11,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_600,
    marginTop: 4,
  },
  imagePreviewWrapper: {
    alignItems: 'center',
  },
  imagePreview: {
    width: '100%',
    height: 80,
    borderRadius: 10,
    backgroundColor: COLORS.BORDER_LIGHT,
  },
  tapToChange: {
    fontSize: 10,
    color: COLORS.PURPLE_600,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    marginTop: 4,
  },
});

export default styles;
