import React, { useEffect } from "react";
import { StatusBar, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RootStackParamList } from "../../navigations/types";
import FastImage from "react-native-fast-image";
import LinearGradient from "react-native-linear-gradient";
import { SvgXml } from "react-native-svg";
import COLORS from "../../utils/constant";
import { SVG_ICON } from "../../assets/Svg/svgIcon";
import styles from "./styles";

type ChooseRoleScreenProps = {
    navigation: NativeStackNavigationProp<RootStackParamList, 'ChooseRole'>;
};

const ChooseRoleScreen = ({ navigation }: ChooseRoleScreenProps) => {
    useEffect(() => {
        StatusBar.setBarStyle('dark-content');
        StatusBar.setBackgroundColor('transparent');
        StatusBar.setTranslucent(true);
    }, []);

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.subContainer}>
                <FastImage
                    source={require('../../assets/images/logo-DckSDQYh.png')}
                    style={styles.logo}
                    resizeMode={FastImage.resizeMode.contain}
                />

                <Text style={styles.title}>Smart Dhobi</Text>
                <Text style={styles.subTitle}>
                    Clean Clothes, Happy Life.{"\n"}Select your journey to begin.
                </Text>

                <View style={styles.buttonContainer}>
                    <TouchableOpacity
                        onPress={() => navigation.navigate('CustomerRegister')}
                        activeOpacity={0.8}
                        style={styles.customerBtnWrapper}
                    >
                        <LinearGradient
                            colors={[COLORS.PURPLE_600, COLORS.PINK_600]}
                            style={styles.customerBtnGradient}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                        >
                            <Text style={styles.customerBtnText}>Register as Customer</Text>
                            <SvgXml xml={SVG_ICON.arrow_Right(COLORS.WHITE)} width={18} height={18} />
                        </LinearGradient>
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={() => navigation.navigate('DhobiRegistration')}
                        activeOpacity={0.8}
                        style={styles.providerBtnWrapper}
                    >
                        <Text style={styles.providerBtnText}>Become a Service Provider</Text>
                        <SvgXml xml={SVG_ICON.arrow_Right(COLORS.PURPLE_600)} width={18} height={18} />
                    </TouchableOpacity>
                </View>

                <View style={styles.loginWrapper}>
                    <Text style={styles.loginText}>Already have an account? </Text>
                    <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                        <Text style={styles.loginLink}>Sign In</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
};

export default ChooseRoleScreen;