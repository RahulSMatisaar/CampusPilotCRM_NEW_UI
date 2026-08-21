import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
} from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { callService } from '../services/callService';
import type { AuthStackParamList } from '../../../navigation/AuthNavigator';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'DialerGate'>;

const GOOGLE_DIALER_PACKAGES = [
  'com.google.android.dialer',
  'com.google.android.apps.dialer',
];

type Step = 'checking' | 'needsSwitch' | 'needsInstall' | 'proceeding';

export default function DialerGateScreen() {
  const navigation = useNavigation<Nav>();
  const [step, setStep] = useState<Step>('checking');
  const [currentDialerName, setCurrentDialerName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [debugInfo, setDebugInfo] = useState<string>('');

  const proceedToApp = useCallback(async () => {
    setStep('proceeding');
    try {
      await callService.requestCallPermissions();
      navigation.reset({ index: 0, routes: [{ name: 'Splash' }] });
    } catch (error) {
      console.error('Proceed error:', error);
      setErrorMessage('Failed to proceed. Please try again.');
      setStep('needsSwitch');
    }
  }, [navigation]);

  const runCheck = useCallback(async () => {
    setStep('checking');
    setErrorMessage(null);
    setDebugInfo('');

    try {
      // 1. Get default dialer package
      const defaultPackage = await callService.getDefaultDialerPackage();
      setDebugInfo(prev => prev + `Default package: ${defaultPackage}\n`);

      // 2. Check if default is Google Dialer
      const isGoogleDefault = defaultPackage != null && 
        GOOGLE_DIALER_PACKAGES.some(pkg => defaultPackage.includes(pkg));

      setDebugInfo(prev => prev + `Is Google default: ${isGoogleDefault}\n`);

      // 3. If NOT Google, proceed to login
      if (!isGoogleDefault && defaultPackage) {
        setDebugInfo(prev => prev + `✅ Non-Google dialer detected, proceeding...\n`);
        await proceedToApp();
        return;
      }

      // 4. Get the dialer name for display
      const name = await callService.getDefaultDialerName();
      setCurrentDialerName(name);
      setDebugInfo(prev => prev + `Dialer name: ${name}\n`);

      // 5. Check if there's a non-Google dialer installed
      const hasAlternative = await callService.hasNonGoogleDialer();
      setDebugInfo(prev => prev + `Has non-Google dialer: ${hasAlternative}\n`);

      // 6. Set the appropriate step
      if (hasAlternative) {
        setDebugInfo(prev => prev + `✅ Has alternative → Show "Change default"\n`);
        setStep('needsSwitch');
      } else {
        setDebugInfo(prev => prev + `❌ No alternative → Show "Install from Play Store"\n`);
        setStep('needsInstall');
      }
      
    } catch (error: any) {
      console.error('runCheck error:', error);
      setErrorMessage('Something went wrong. Please try again.');
      setDebugInfo(prev => prev + `ERROR: ${error?.message || 'unknown'}\n`);
      setStep('needsInstall');
    }
  }, [proceedToApp]);

  useFocusEffect(
    useCallback(() => {
      runCheck();
    }, [runCheck])
  );

  const handleSwitch = () => {
    if (Platform.OS === 'android') {
      Linking.sendIntent('android.settings.MANAGE_DEFAULT_APPS_SETTINGS')
        .catch(() => {
          Linking.openSettings();
        });
    }
  };

  const handleInstall = () => {
    Linking.openURL('market://search?q=dialer&c=apps').catch(() => {
      Linking.openURL('https://play.google.com/store/search?q=dialer&c=apps');
    });
  };

  const forceRefresh = async () => {
    setStep('checking');
    setErrorMessage(null);
    try {
      await callService.refreshDialerApps();
      await runCheck();
    } catch (error) {
      console.error('Force refresh error:', error);
      setErrorMessage('Refresh failed. Please try again.');
      setStep('needsInstall');
    }
  };

  if (step === 'checking') {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#FF8A3D" />
        <Text style={styles.loadingText}>Checking dialer...</Text>
        <ScrollView style={styles.debugContainer}>
          <Text style={styles.debugText}>{debugInfo}</Text>
        </ScrollView>
      </View>
    );
  }

  if (step === 'proceeding') {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#FF8A3D" />
        <Text style={styles.loadingText}>Proceeding...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>One more step</Text>
      
      <Text style={styles.explanation}>
        {currentDialerName && currentDialerName !== 'none' 
          ? `Your current phone app is ${currentDialerName}. ` 
          : ''}
        Google Dialer doesn't allow call recording, so CampusPilotCRM needs
        you to use a different phone app.
      </Text>

      {errorMessage && (
        <Text style={styles.errorText}>{errorMessage}</Text>
      )}

      {/* CASE 1: Has another dialer installed → Show "Change default" */}
      {step === 'needsSwitch' && (
        <>
          <Text style={styles.subText}>
            ✅ Another dialer app is installed. Tap below to change your default.
          </Text>
          <TouchableOpacity style={styles.button} onPress={handleSwitch}>
            <Text style={styles.buttonText}>Change default phone app</Text>
          </TouchableOpacity>
        </>
      )}

      {/* CASE 2: Only Google Dialer → Show "Install from Play Store" */}
      {step === 'needsInstall' && (
        <>
          <Text style={styles.subText}>
            ❌ No other phone app is installed. Please install one first.
          </Text>
          <TouchableOpacity style={styles.button} onPress={handleInstall}>
            <Text style={styles.buttonText}>Install a phone app from Play Store</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={handleSwitch}>
            <Text style={styles.secondaryButtonText}>I've installed one — change now</Text>
          </TouchableOpacity>
        </>
      )}

      <TouchableOpacity style={styles.secondaryButton} onPress={forceRefresh}>
        <Text style={styles.secondaryButtonText}>🔄 Refresh</Text>
      </TouchableOpacity>

      <ScrollView style={styles.debugContainer}>
        <Text style={styles.debugText}>{debugInfo}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    padding: 24, 
    backgroundColor: '#fff' 
  },
  heading: { 
    fontSize: 22, 
    fontWeight: '700', 
    marginBottom: 12, 
    textAlign: 'center' 
  },
  explanation: { 
    fontSize: 14, 
    color: '#555', 
    textAlign: 'center', 
    marginBottom: 16, 
    lineHeight: 20 
  },
  subText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#666',
  },
  debugContainer: {
    marginTop: 20,
    maxHeight: 150,
    width: '100%',
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    padding: 12,
  },
  debugText: {
    fontSize: 10,
    color: '#333',
    fontFamily: 'monospace',
  },
  button: { 
    backgroundColor: '#FF8A3D', 
    borderRadius: 8, 
    paddingVertical: 14, 
    paddingHorizontal: 20, 
    alignItems: 'center', 
    width: '100%',
    marginTop: 8,
  },
  buttonText: { 
    color: '#fff', 
    fontWeight: '600', 
    fontSize: 15 
  },
  secondaryButton: { 
    marginTop: 12, 
    paddingVertical: 10 
  },
  secondaryButtonText: { 
    color: '#FF8A3D', 
    fontWeight: '600', 
    fontSize: 14 
  },
  errorText: { 
    color: '#b91c1c', 
    fontSize: 13, 
    marginTop: 8, 
    marginBottom: 8, 
    textAlign: 'center' 
  },
});