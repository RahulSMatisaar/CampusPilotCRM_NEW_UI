import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import SplashScreen from '../modules/auth/screens/SplashScreen';
import IntroScreen from '../modules/auth/screens/IntroScreen';
import LoginScreen from '../modules/auth/screens/LoginScreen';
import ForgotPasswordScreen from '../modules/auth/screens/ForgotPasswordScreen';
import OtpVerificationScreen from '../modules/auth/screens/OtpVerificationScreen';
import ResetPasswordScreen from '../modules/auth/screens/ResetPasswordScreen';

export type AuthStackParamList = {
  Splash: undefined;
  Intro: undefined;
  Login: undefined;
  ForgotPassword: undefined;

  OtpVerification: {
    email: string;
  };

  ResetPassword: {
    email: string;
  };
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

/**
 * iOS authentication navigator starting directly on Splash without Android's DialerGate onboarding.
 */
export default function AuthNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Intro" component={IntroScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="OtpVerification" component={OtpVerificationScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
    </Stack.Navigator>
  );
}
