import { StyleSheet } from 'react-native';
import COLORS from '../../../../utils/constant';

export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.WHITE,
    },
    rightSection: {
        flex: 1,
        paddingHorizontal: 20,
    },
    inputContainer: {
        marginBottom: 16,
    },
});

export default styles;
