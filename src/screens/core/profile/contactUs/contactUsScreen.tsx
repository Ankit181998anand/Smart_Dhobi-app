import React from 'react';
import {
    View,
    Text,
    SafeAreaView,
    StatusBar,
    TouchableOpacity,
    Linking,
    Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../../../components/Header';
import COLORS, {} from '../../../../utils/constant';
import { SvgXml } from 'react-native-svg';
import { SVG_ICON } from '../../../../assets/Svg/svgIcon';

import styles from './styles';

const ContactUsScreen = ({ navigation }: any) => {
    const insets = useSafeAreaInsets();

    const handleCall = () => {
        Linking.openURL('tel:+917558618689');
    };

    const handleEmail = () => {
        Linking.openURL('mailto:info@smartdhobi.in');
    };

    const handleWhatsApp = () => {
        Linking.openURL('whatsapp://send?phone=+917558618689');
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor={COLORS.HEADER_BG} />
            <View style={{ height: Platform.OS === 'android' ? insets.top : 0, backgroundColor: COLORS.HEADER_BG }} />

            <Header
                title="Contact Us"
                subtitle="We're here to help you"
                isLeftIcon
                onLeftPress={() => navigation.goBack()}
            />

            <View style={styles.content}>
                <View style={styles.infoCard}>
                    <Text style={styles.infoTitle}>Get in Touch</Text>
                    <Text style={styles.infoSubtitle}>Have questions or need assistance? Reach out to us through any of the following channels.</Text>

                    <TouchableOpacity style={styles.contactItem} onPress={handleCall}>
                        <View style={[styles.iconBox, { backgroundColor: COLORS.CYAN_LIGHT_BG }]}>
                            <SvgXml xml={SVG_ICON.Call_Icon(COLORS.BLUE_600)} width={24} height={24} />
                        </View>
                        <View style={styles.contactDetails}>
                            <Text style={styles.contactLabel}>Call Us</Text>
                            <Text style={styles.contactValue}>+91 7558618689</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.arrow_Right(COLORS.GRAY_300)} width={16} height={16} />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.contactItem} onPress={handleEmail}>
                        <View style={[styles.iconBox, { backgroundColor: COLORS.GREEN_LIGHT_BG }]}>
                            <SvgXml xml={SVG_ICON.mail_Icon(COLORS.GREEN_600)} width={24} height={24} />
                        </View>
                        <View style={styles.contactDetails}>
                            <Text style={styles.contactLabel}>Email Us</Text>
                            <Text style={styles.contactValue}>info@smartdhobi.in</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.arrow_Right(COLORS.GRAY_300)} width={16} height={16} />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.contactItem} onPress={handleWhatsApp}>
                        <View style={[styles.iconBox, { backgroundColor: COLORS.TEAL_LIGHT_BG }]}>
                            <SvgXml xml={SVG_ICON.Check_Circle(COLORS.GREEN_600)} width={24} height={24} />
                        </View>
                        <View style={styles.contactDetails}>
                            <Text style={styles.contactLabel}>WhatsApp</Text>
                            <Text style={styles.contactValue}>+91 7558618689</Text>
                        </View>
                        <SvgXml xml={SVG_ICON.arrow_Right(COLORS.GRAY_300)} width={16} height={16} />
                    </TouchableOpacity>
                </View>


            </View>

            <View style={styles.footer}>
                <Text style={styles.footerText}>SmartDhobi - Quality Service at Your Doorstep</Text>
            </View>
        </SafeAreaView>
    );
};

export default ContactUsScreen;
