import React from 'react';
import {
    View,
    Text,
    ScrollView,
    SafeAreaView,
    StatusBar,
    Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../../../components/Header';
import COLORS, {} from '../../../../utils/constant';

import styles from './styles';

const PrivacyPolicyScreen = ({ navigation }: any) => {
    const insets = useSafeAreaInsets();

    const sections = [
        {
            id: '1',
            title: 'Introduction',
            content: 'SmartDhobi ("we," "us," "our") is committed to protecting your privacy and ensuring reliable data handling on smartdhobi.in and our mobile app.'
        },
        {
            id: '2',
            title: 'Data Collected',
            content: '● User info: Name, contact, address, delivery details\n● Order data: Service type, dates, payment method\n● Payment data: Transaction IDs via Paytm or cash receipts\n● Device data: App usage, device model, OS, IP address, and location'
        },
        {
            id: '3',
            title: 'Usage of Data',
            content: '● To process bookings, assign Dhobis, and track orders\n● For communication: notifications, reminders, and support\n● To improve our services, analytics, and marketing efforts'
        },
        {
            id: '4',
            title: 'Data Sharing',
            content: '● With Dhobis: Only delivery essentials\n● Third parties: Payment gateways (e.g. Paytm), cloud or analytics providers\n● Legal reasons: If required by law or to protect rights'
        },
        {
            id: '5',
            title: 'Security',
            content: 'We use industry-standard SSL encryption and secure storage practices. Access to personal data is restricted.'
        },
        {
            id: '6',
            title: 'Cookies & Tracking',
            content: 'Our website may use cookies and similar tools to personalize content and usage.'
        },
        {
            id: '7',
            title: 'Data Retention',
            content: 'We retain data as long as needed for business purposes or until legally required.'
        },
        {
            id: '8',
            title: 'Your Rights',
            content: 'You can request access, correction, deletion of personal data by contacting us.'
        },
        {
            id: '9',
            title: 'Privacy Updates',
            content: 'Policy updates will be posted here with a new effective date.'
        },
        {
            id: '10',
            title: 'Contact Us',
            content: 'For privacy questions, reach us at info@smartdhobi.in.'
        }
    ];

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor={COLORS.HEADER_BG} />
            <View style={{ height: Platform.OS === 'android' ? insets.top : 0, backgroundColor: COLORS.HEADER_BG }} />

            <Header
                title="Privacy Policy"
                subtitle="Our Commitment to Your Privacy"
                isLeftIcon
                onLeftPress={() => navigation.goBack()}
            />

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.contentContainer}
                showsVerticalScrollIndicator={false}
            >
                <Text style={styles.introText}>
                    At SmartDhobi, we understand the importance of your personal information. We are committed to protecting your privacy and ensuring reliable data handling across smartdhobi.in and our mobile app. This policy outlines how we collect, use, share, and protect your data.
                </Text>

                {sections.map((section) => (
                    <View key={section.id} style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <View style={styles.numberBadge}>
                                <Text style={styles.numberText}>{section.id}</Text>
                            </View>
                            <Text style={styles.sectionTitle}>{section.title}</Text>
                        </View>
                        <Text style={styles.sectionContent}>{section.content}</Text>
                    </View>
                ))}

                <View style={styles.footer}>
                    <Text style={styles.footerText}>Effective Date: May 12, 2026</Text>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

export default PrivacyPolicyScreen;
