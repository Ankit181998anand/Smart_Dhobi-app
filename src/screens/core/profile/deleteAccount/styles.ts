import { StyleSheet } from 'react-native';
import COLORS, {
  FONT_FAMILY_BOLD,
  FONT_FAMILY_MEDIUM,
  FONT_FAMILY_REGULAR,
  FONT_FAMILY_SEMIBOLD,
} from '../../../../utils/constant';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.WHITE,
  },
  contentWrapper: {
    flex: 1,
    paddingHorizontal: 20,
  },
  warningCard: {
    backgroundColor: COLORS.RED_50,
    borderColor: COLORS.RED_200,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
    marginBottom: 18,
  },
  warningTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  warningTitle: {
    fontSize: 15,
    fontFamily: FONT_FAMILY_BOLD,
    color: COLORS.RED_700,
  },
  warningText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: FONT_FAMILY_REGULAR,
    color: COLORS.RED_800,
  },
  inputContainer: {
    marginBottom: 16,
  },
  readOnlyInput: {
    opacity: 0.85,
  },
  editProfileBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.PURPLE_50,
    borderWidth: 1,
    borderColor: COLORS.PURPLE_200,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    gap: 10,
  },
  editProfileHint: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_700,
  },
  editProfileLink: {
    fontSize: 12.5,
    fontFamily: FONT_FAMILY_BOLD,
    color: COLORS.PURPLE_600,
  },
  actionSpacer: {
    marginTop: 6,
  },
  codeSection: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 1,
    borderTopColor: COLORS.GRAY_200,
  },
  helperNote: {
    fontSize: 12,
    fontFamily: FONT_FAMILY_MEDIUM,
    color: COLORS.GRAY_600,
    marginBottom: 14,
    lineHeight: 18,
  },
  deleteBtnSpacing: {
    marginTop: 20,
  },
  cancelLink: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 10,
  },
  cancelLinkText: {
    fontSize: 14,
    fontFamily: FONT_FAMILY_SEMIBOLD,
    color: COLORS.GRAY_600,
  },
});

export default styles;
