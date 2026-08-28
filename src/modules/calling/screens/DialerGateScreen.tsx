import React, {
  useCallback,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';

import type {
  NativeStackNavigationProp,
} from '@react-navigation/native-stack';

import {
  useFocusEffect,
  useNavigation,
} from '@react-navigation/native';

import {
  dialerService,
} from '../services/dialerService';

import type {
  AuthStackParamList,
} from '../../../navigation/AuthNavigator';

type Nav =
  NativeStackNavigationProp<
    AuthStackParamList,
    'DialerGate'
  >;

const GOOGLE_DIALER_PACKAGES = [
  'com.google.android.dialer',
  'com.google.android.apps.dialer',
];

type Step =
  | 'checking'
  | 'needsSwitch'
  | 'needsInstall'
  | 'proceeding';

export default function DialerGateScreen() {
  const navigation =
    useNavigation<Nav>();

  const [
    step,
    setStep,
  ] = useState<Step>(
    'checking',
  );

  const [
    currentDialerName,
    setCurrentDialerName,
  ] = useState<string>('');

  const [
    errorMessage,
    setErrorMessage,
  ] = useState<string | null>(
    null,
  );

  

  const proceedToApp =
    useCallback(
      async () => {
        setStep(
          'proceeding',
        );

        try {
          await dialerService
            .requestCallPermissions();

          const started =
            await dialerService
              .startPhoneStateObserver();

          if (!started) {
            throw new Error(
              'Phone-state observer could not be started.',
            );
          }

          navigation.reset({
            index: 0,
            routes: [
              {
                name: 'Splash',
              },
            ],
          });

        } catch (error) {
          console.warn(
            '[DialerGate] Failed to start phone-state observer:',
            error,
          );

          setErrorMessage(
            'Failed to initialize call monitoring. Please try again.',
          );

          setStep(
            'needsSwitch',
          );
        }
      },
      [navigation],
    );

  const runCheck =
    useCallback(
      async () => {
        setStep(
          'checking',
        );

        setErrorMessage(
          null,
        );

        try {
          const defaultPackage =
            await dialerService
              .getDefaultDialerPackage();

          const isGoogleDefault =
            defaultPackage != null &&
            GOOGLE_DIALER_PACKAGES.includes(
              defaultPackage,
            );

          if (
            !isGoogleDefault &&
            defaultPackage
          ) {
            await proceedToApp();
            return;
          }

          const name =
            await dialerService
              .getDefaultDialerName();

          setCurrentDialerName(
            name,
          );

          const hasAlternative =
            await dialerService
              .hasNonGoogleDialer();

          setStep(
            hasAlternative
              ? 'needsSwitch'
              : 'needsInstall',
          );

        } catch (error) {
          console.warn(
            '[DialerGate] Dialer check failed:',
            error,
          );

          setErrorMessage(
            'Something went wrong. Please try again.',
          );

          setStep(
            'needsInstall',
          );
        }
      },
      [proceedToApp],
    );

  useFocusEffect(
    useCallback(
      () => {
        runCheck();
      },
      [runCheck],
    ),
  );

  const handleSwitch =
    () => {
      Linking
        .sendIntent(
          'android.settings.MANAGE_DEFAULT_APPS_SETTINGS',
        )
        .catch(() => {
          Linking.openSettings();
        });
    };

  const handleInstall =
    () => {
      Linking
        .openURL(
          'market://details?id=com.nll.cb',
        )
        .catch(() => {
          Linking.openURL(
            'https://play.google.com/store/apps/details?id=com.nll.cb&hl=en_IN',
          );
        });
    };

  const handleRefresh =
    () => {
      runCheck();
    };

  if (
    step === 'checking' ||
    step === 'proceeding'
  ) {
    return (
      <View
        style={
          styles.container
        }
      >
        <ActivityIndicator
          size="large"
          color="#FF8A3D"
        />

        <Text
          style={
            styles.loadingText
          }
        >
          {step === 'checking'
            ? 'Checking dialer...'
            : 'Proceeding...'}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={
        styles.container
      }
    >
      <Text
        style={
          styles.heading
        }
      >
        One more step
      </Text>

      <Text
        style={
          styles.explanation
        }
      >
        {currentDialerName &&
        currentDialerName !== 'none'
          ? `Your current phone app is ${currentDialerName}. `
          : ''}

        Google's dialer doesn't allow call recording, so CampusPilotCRM needs
        you to switch to a different phone app before logging in.
      </Text>

      {errorMessage && (
        <Text
          style={
            styles.errorText
          }
        >
          {errorMessage}
        </Text>
      )}

      {step === 'needsSwitch' && (
        <TouchableOpacity
          style={
            styles.button
          }
          onPress={
            handleSwitch
          }
        >
          <Text
            style={
              styles.buttonText
            }
          >
            Change default phone app
          </Text>
        </TouchableOpacity>
      )}

      {step === 'needsInstall' && (
        <>
          <Text
            style={
              styles.errorText
            }
          >
            No other phone app is installed on this device yet.
          </Text>

          <TouchableOpacity
            style={
              styles.button
            }
            onPress={
              handleInstall
            }
          >
            <Text
              style={
                styles.buttonText
              }
            >
              Install a phone app from Play Store
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={
              styles.secondaryButton
            }
            onPress={
              handleSwitch
            }
          >
            <Text
              style={
                styles.secondaryButtonText
              }
            >
              I've installed one — change now
            </Text>
          </TouchableOpacity>
        </>
      )}

      <TouchableOpacity
        style={
          styles.secondaryButton
        }
        onPress={
          handleRefresh
        }
      >
        <Text
          style={
            styles.secondaryButtonText
          }
        >
          🔄 Refresh
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles =
  StyleSheet.create({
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
      marginBottom: 24,
      lineHeight: 20,
    },

    loadingText: {
      marginTop: 16,
      fontSize: 14,
      color: '#666',
    },

    button: {
      backgroundColor: '#FF8A3D',
      borderRadius: 8,
      paddingVertical: 14,
      paddingHorizontal: 20,
      alignItems: 'center',
      width: '100%',
      marginTop: 12,
    },

    buttonText: {
      color: '#fff',
      fontWeight: '600',
      fontSize: 15,
    },

    errorText: {
      color: '#b91c1c',
      fontSize: 13,
      textAlign: 'center',
      marginTop: 8,
    },

    secondaryButton: {
      marginTop: 12,
      paddingVertical: 8,
    },

    secondaryButtonText: {
      color: '#FF8A3D',
      fontWeight: '600',
      fontSize: 14,
    },
  });