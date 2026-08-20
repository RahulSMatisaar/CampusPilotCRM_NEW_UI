import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  Alert,
  Platform,
  ScrollView,
} from 'react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { callService } from '../services/callService';
import type { AuthStackParamList } from '../../../navigation/AuthNavigator';

type Nav = NativeStackNavigationProp<AuthStackParamList, 'DialerGate'>;

export default function DialerGateScreen() {
  const navigation = useNavigation<Nav>();
  const [checking, setChecking] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [hasDialer, setHasDialer] = useState(false);
  const [isGoogleDialer, setIsGoogleDialer] = useState(false);
  const [hasNonGoogleDialer, setHasNonGoogleDialer] = useState(false);
  const [defaultDialerName, setDefaultDialerName] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState<string>('Checking...');
  const [debugInfo, setDebugInfo] = useState<string>('');

  const runCheck = useCallback(async () => {
    setChecking(true);
    setErrorMessage(null);
    setLoadingMessage('Checking dialer status...');
    setDebugInfo('');

    try {
      // 1. Check if ANY dialer exists on the device
      setLoadingMessage('Checking for dialer apps...');
      const dialerExists = await callService.hasDialerApp();
      setHasDialer(!!dialerExists);
      setDebugInfo(prev => prev + `Has dialer: ${dialerExists}\n`);

      if (!dialerExists) {
        setErrorMessage('No dialer app found on this device.');
        setChecking(false);
        return;
      }

      // 2. Get the current default dialer package
      setLoadingMessage('Getting default dialer...');
      const defaultPackage = await callService.getDefaultDialerPackage();
      const defaultName = await callService.getDefaultDialerName();
      setDefaultDialerName(defaultName || null);
      setDebugInfo(prev => prev + `Default package: ${defaultPackage}\n`);
      setDebugInfo(prev => prev + `Default name: ${defaultName}\n`);

      // 3. Check if default is Google Dialer
      const isGoogle = defaultPackage?.toLowerCase().includes('google') &&
                       defaultPackage?.toLowerCase().includes('dialer') || false;
      setIsGoogleDialer(!!isGoogle);
      setDebugInfo(prev => prev + `Is Google: ${isGoogle}\n`);

      // 4. Check if there's a NON-Google dialer installed
      setLoadingMessage('Checking for other dialer apps...');
      let hasNonGoogle = false;
      let installedDialers: any[] = [];
      
      try {
        installedDialers = await callService.getInstalledDialerApps();
        setDebugInfo(prev => prev + `Installed dialers count: ${installedDialers?.length || 0}\n`);
        
        if (Array.isArray(installedDialers)) {
          installedDialers.forEach((app, index) => {
            setDebugInfo(prev => prev + `  ${index + 1}. ${app?.packageName} (${app?.appName}) - Default: ${app?.isDefault}\n`);
          });
          
          for (const app of installedDialers) {
            if (!app || !app.packageName) continue;
            
            const pkg = app.packageName.toLowerCase();
            const isGoogleApp = pkg.includes('google') && pkg.includes('dialer');
            const isOurApp = pkg.includes('anonymous') || pkg.includes('campuspilot') || pkg.includes('campus');
            
            setDebugInfo(prev => prev + `  Checking: ${pkg} - isGoogle: ${isGoogleApp}, isOurApp: ${isOurApp}\n`);
            
            if (!isGoogleApp && !isOurApp) {
              hasNonGoogle = true;
              setDebugInfo(prev => prev + `  ✅ Found non-Google dialer: ${app.packageName}\n`);
              break;
            }
          }
        }
      } catch (error: any) {
        setDebugInfo(prev => prev + `Error getting installed dialers: ${error?.message || 'unknown'}\n`);
        console.log('Could not get installed dialers:', error);
        hasNonGoogle = false;
      }
      
      setHasNonGoogleDialer(hasNonGoogle);
      setDebugInfo(prev => prev + `Has non-Google dialer: ${hasNonGoogle}\n`);

      // 5. If NOT Google Dialer, proceed
      if (!isGoogle) {
        setLoadingMessage('Proceeding...');
        await callService.requestCallPermissions();
        navigation.reset({ index: 0, routes: [{ name: 'Splash' }] });
        return;
      }

      // 6. IS Google Dialer - check if we can change it
      if (isGoogle && hasNonGoogle) {
        setChecking(false);
        return;
      }

      // 7. ONLY Google Dialer - can't change, need to install another
      if (isGoogle && !hasNonGoogle) {
        setErrorMessage('You only have Google Dialer installed. Google Dialer blocks call recording. Please install another dialer app from Play Store.');
        setChecking(false);
        return;
      }

      setChecking(false);
    } catch (error: any) {
      console.error('runCheck error:', error);
      setErrorMessage('Something went wrong. Please try again.');
      setDebugInfo(prev => prev + `ERROR: ${error?.message || 'unknown'}\n`);
      setChecking(false);
    }
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      runCheck();
    }, [runCheck])
  );

  // ✅ NEW: Force refresh function
  const forceRefresh = async () => {
    setChecking(true);
    setLoadingMessage('Force refreshing...');
    try {
      await callService.refreshDialerApps();
      await runCheck();
    } catch (error) {
      console.error('Force refresh error:', error);
      setErrorMessage('Refresh failed. Please try again.');
      setChecking(false);
    }
  };

  const handleSetDefault = async () => {
    setRequesting(true);
    setErrorMessage(null);

    try {
      const accepted = await callService.requestDefaultDialerRole();

      if (accepted) {
        await callService.requestCallPermissions();
        navigation.reset({ index: 0, routes: [{ name: 'Splash' }] });
        setRequesting(false);
        return;
      }

      if (Platform.OS === 'android') {
        const intentActions = [
          'android.settings.MANAGE_DEFAULT_DIALER',
          'android.settings.MANAGE_DEFAULT_APPS_SETTINGS',
        ];

        let opened = false;
        for (const action of intentActions) {
          try {
            await Linking.sendIntent(action);
            opened = true;
            break;
          } catch (e) {
            // Continue
          }
        }

        if (!opened) {
          Alert.alert(
            'Manual Setup Required',
            'Please go to Settings → Apps → Default Apps → Phone app and select your new dialer app',
            [
              {
                text: 'Open Settings',
                onPress: () => {
                  Linking.sendIntent('android.settings.SETTINGS');
                },
              },
              { text: 'OK' },
            ]
          );
        }
      }

      setRequesting(false);
    } catch (error) {
      console.error('handleSetDefault error:', error);
      setErrorMessage('Could not open default dialer settings. Please set it manually.');
      setRequesting(false);
    }
  };

  const openPlayStoreDialerSearch = () => {
    Linking.openURL('market://search?q=dialer&c=apps').catch(() => {
      Linking.openURL('https://play.google.com/store/search?q=dialer&c=apps');
    });
  };

  if (checking) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#FF8A3D" />
        <Text style={styles.loadingText}>{loadingMessage}</Text>
        <ScrollView style={styles.debugContainer}>
          <Text style={styles.debugText}>{debugInfo}</Text>
        </ScrollView>
      </View>
    );
  }

  // Case 1: No dialer at all
  if (!hasDialer) {
    return (
      <View style={styles.container}>
        <Text style={styles.heading}>No dialer app found</Text>
        <Text style={styles.explanation}>
          No dialer app is installed on this device. Please install a dialer
          app from the Play Store first.
        </Text>
        <TouchableOpacity style={styles.button} onPress={openPlayStoreDialerSearch}>
          <Text style={styles.buttonText}>Find a dialer app on Play Store</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={forceRefresh}>
          <Text style={styles.secondaryButtonText}>🔄 Force Refresh</Text>
        </TouchableOpacity>
        <ScrollView style={styles.debugContainer}>
          <Text style={styles.debugText}>{debugInfo}</Text>
        </ScrollView>
      </View>
    );
  }

  // Case 2: Only Google Dialer (no other dialer to change to)
  if (isGoogleDialer && !hasNonGoogleDialer) {
    return (
      <View style={styles.container}>
        <Text style={styles.heading}>Google Dialer detected</Text>
        <Text style={styles.explanation}>
          Google Dialer doesn't allow call recording. Please install a 
          different dialer app from the Play Store like:
        </Text>
        
        <View style={styles.appList}>
          <Text style={styles.appListItem}>• Truecaller</Text>
          <Text style={styles.appListItem}>• Drupe</Text>
          <Text style={styles.appListItem}>• Your phone's default dialer</Text>
        </View>

        {defaultDialerName && (
          <Text style={styles.currentDialerText}>
            Current default: {defaultDialerName}
          </Text>
        )}

        {errorMessage && (
          <Text style={styles.errorText}>{errorMessage}</Text>
        )}

        <TouchableOpacity style={styles.button} onPress={openPlayStoreDialerSearch}>
          <Text style={styles.buttonText}>Find a dialer app on Play Store</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={forceRefresh}>
          <Text style={styles.secondaryButtonText}>🔄 Force Refresh</Text>
        </TouchableOpacity>

        <ScrollView style={styles.debugContainer}>
          <Text style={styles.debugText}>{debugInfo}</Text>
        </ScrollView>
      </View>
    );
  }

  // Case 3: Google Dialer is default, but there's another dialer available
  if (isGoogleDialer && hasNonGoogleDialer) {
    return (
      <View style={styles.container}>
        <Text style={styles.heading}>One more step</Text>
        <Text style={styles.explanation}>
          You're using Google Dialer, which doesn't allow apps to record calls.
          Please change your default phone app to another dialer.
        </Text>

        {defaultDialerName && (
          <Text style={styles.currentDialerText}>
            Current default: {defaultDialerName}
          </Text>
        )}

        {errorMessage && (
          <Text style={styles.errorText}>{errorMessage}</Text>
        )}

        <TouchableOpacity
          style={styles.button}
          onPress={handleSetDefault}
          disabled={requesting}
        >
          {requesting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>
              Change default phone app
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={forceRefresh}>
          <Text style={styles.secondaryButtonText}>🔄 Force Refresh</Text>
        </TouchableOpacity>

        <ScrollView style={styles.debugContainer}>
          <Text style={styles.debugText}>{debugInfo}</Text>
        </ScrollView>
      </View>
    );
  }

  // Case 4: Non-Google dialer is default - proceed
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#FF8A3D" />
      <Text style={styles.loadingText}>Proceeding...</Text>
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
    backgroundColor: '#fff',
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  explanation: {
    fontSize: 14,
    color: '#555',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 20,
  },
  appList: {
    marginBottom: 20,
    alignSelf: 'flex-start',
    paddingLeft: 20,
  },
  appListItem: {
    fontSize: 14,
    color: '#333',
    marginVertical: 4,
  },
  currentDialerText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    fontStyle: 'italic',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#666',
  },
  debugContainer: {
    marginTop: 20,
    maxHeight: 200,
    width: '100%',
    backgroundColor: '#f0f0f0',
    borderRadius: 8,
    padding: 12,
  },
  debugText: {
    fontSize: 11,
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
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
  },
  secondaryButton: {
    marginTop: 12,
    paddingVertical: 10,
  },
  secondaryButtonText: {
    color: '#FF8A3D',
    fontWeight: '600',
    fontSize: 14,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    marginTop: 10,
    marginBottom: 16,
    textAlign: 'center',
  },
});