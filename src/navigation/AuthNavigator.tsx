import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import DialerGateScreen from '../modules/calling/screens/DialerGateScreen';
import SplashScreen from '../modules/auth/screens/SplashScreen';
import IntroScreen from '../modules/auth/screens/IntroScreen';
import LoginScreen from '../modules/auth/screens/LoginScreen';
import LoadingScreen from '../modules/auth/screens/LoadingScreen';
import SettingsScreen from '../modules/auth/screens/SettingsScreen';
import ForgotPasswordScreen from '../modules/auth/screens/ForgotPasswordScreen';
import OtpVerificationScreen from '../modules/auth/screens/OtpVerificationScreen';
import ResetPasswordScreen from '../modules/auth/screens/ResetPasswordScreen';

export type AuthStackParamList = {
  DialerGate: undefined;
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

  Loading: undefined;
  Settings: undefined;
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

export default function AuthNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="DialerGate"
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="DialerGate" component={DialerGateScreen} />      
      <Stack.Screen name="Intro" component={IntroScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Loading" component={LoadingScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="OtpVerification" component={OtpVerificationScreen} />
      <Stack.Screen name="ResetPassword" component={ResetPasswordScreen}/>
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
}