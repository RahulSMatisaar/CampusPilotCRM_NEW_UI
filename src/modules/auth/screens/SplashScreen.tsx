import React, { useEffect } from 'react';
import {
  View,
  Text,
} from 'react-native';

import * as SecureStore from 'expo-secure-store';

export default function SplashScreen({
  navigation,
}: any) {
 useEffect(() => {
  const initializeApp = async () => {
    await new Promise(resolve =>
      setTimeout(resolve, 2000),
    );

    const onboardingCompleted =
      await SecureStore.getItemAsync(
        'onboardingCompleted',
      );

    if (onboardingCompleted === 'true') {
      navigation.replace('Login');
    } else {
      navigation.replace('Intro');
    }
  };

  initializeApp();
}, [navigation]);
  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Text
        style={{
          fontSize: 28,
          fontWeight: '700',
        }}
      >
        CampusPilot CRM
      </Text>
    </View>
  );
}