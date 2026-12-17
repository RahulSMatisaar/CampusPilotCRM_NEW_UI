import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../navigation/AuthNavigator';

type Nav = NativeStackNavigationProp<AuthStackParamList>;

/**
 * iOS shim for DialerGateScreen: redirects immediately to Splash since iOS
 * does not use Android default-dialer or overlay permission gating.
 */
export default function DialerGateScreen() {
  const navigation = useNavigation<Nav>();

  useEffect(() => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'Splash' }],
    });
  }, [navigation]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="small" color="#596AF0" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
});
