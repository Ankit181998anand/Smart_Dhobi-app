import React, { memo } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import COLORS, { FONT_FAMILY_EXTRABOLD, FONT_FAMILY_SEMIBOLD } from '../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../assets/Svg/svgIcon';

interface Props {
    title: string;
    distance: string;
    duration: string;
    rating: string;
    onBookNow: () => void;
    onCall: () => void;
}

const NearbyDhobiCard: React.FC<Props> = memo(({
    title,
    distance,
    duration,
    rating,
    onBookNow,
    onCall,
}) => {
    return (
        <View style={styles.card}>
            <View style={styles.rowSpace}>
                <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.title} numberOfLines={1}>
                        {title}
                    </Text>
                </View>

                <View style={styles.ratingContainer}>
                    <SvgXml xml={SVG_ICON.Star_Icon('#D97706')} width={14} height={14} style={{ marginRight: 4 }} />
                    <Text style={styles.ratingText}>{rating || '4.8'}</Text>
                </View>
            </View>

            <View style={[styles.row, { marginTop: 12, gap: 12 }]}>
                <View style={styles.infoRow}>
                    <View style={styles.iconCircle}>
                        <SvgXml xml={SVG_ICON.Location_Icon(COLORS.PURPLE_600)} width={12} height={12} />
                    </View>
                    <Text style={styles.infoText}>{distance}</Text>
                </View>
                <View style={styles.infoRow}>
                    <View style={[styles.iconCircle, { backgroundColor: '#F0FDF4' }]}>
                        <SvgXml xml={SVG_ICON.clock_Icon(COLORS.GREEN_600)} width={12} height={12} />
                    </View>
                    <Text style={styles.infoText}>{duration}</Text>
                </View>
            </View>

            <View style={[styles.row, { marginTop: 16 }]}>
                <TouchableOpacity onPress={onBookNow} activeOpacity={0.85} style={styles.bookBtnWrapper}>
                    <LinearGradient
                        colors={['#4F46E5', '#7C3AED']}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                        style={styles.bookBtn}
                    >
                        <Text style={styles.bookBtnText}>Book Now</Text>
                        <SvgXml xml={SVG_ICON.arrow_Right(COLORS.WHITE)} width={14} height={14} style={{ marginLeft: 4 }} />
                    </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity onPress={onCall} activeOpacity={0.7} style={styles.callBtn}>
                    <SvgXml xml={SVG_ICON.Call_Icon('#4F46E5')} width={18} height={18} />
                </TouchableOpacity>
            </View>
        </View>
    );
});

export default NearbyDhobiCard;

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.WHITE,
        borderRadius: 20,
        padding: 16,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        marginBottom: 14,
        width: '100%',
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
        elevation: 4,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    rowSpace: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    title: {
        fontSize: 16,
        color: '#0F172A',
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    ratingContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FEF3C7',
        borderRadius: 20,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderWidth: 1,
        borderColor: '#FDE68A',
    },
    ratingText: {
        fontSize: 12,
        color: '#B45309',
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconCircle: {
        width: 24,
        height: 24,
        borderRadius: 8,
        backgroundColor: '#F5F3FF',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 6,
    },
    infoText: {
        fontSize: 12,
        color: '#334155',
        fontFamily: FONT_FAMILY_SEMIBOLD,
    },
    bookBtnWrapper: {
        flex: 1,
        marginRight: 10,
    },
    bookBtn: {
        height: 44,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    bookBtnText: {
        color: COLORS.WHITE,
        fontSize: 14,
        fontFamily: FONT_FAMILY_EXTRABOLD,
    },
    callBtn: {
        width: 44,
        height: 44,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: '#E0E7FF',
        backgroundColor: '#EEF2FF',
        justifyContent: 'center',
        alignItems: 'center',
    },
});
