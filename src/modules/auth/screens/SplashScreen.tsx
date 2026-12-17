import React, { useEffect } from 'react';
import {
  Platform,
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

    let onboardingCompleted: string | null = null;
    try {
      onboardingCompleted = await SecureStore.getItemAsync(
        'onboardingCompleted',
      );
    } catch (error) {
      console.warn(
        '[SplashScreen] Failed to read onboarding state from SecureStore:',
        error,
      );
    }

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
        ...(Platform.OS === 'ios' ? { backgroundColor: '#FFFFFF' } : null),
      }}
    >
      <Text
        style={{
          fontSize: 28,
          fontWeight: '700',
          ...(Platform.OS === 'ios' ? { color: '#111827' } : null),
        }}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        LeadNest
      </Text>
    </View>
  );
}