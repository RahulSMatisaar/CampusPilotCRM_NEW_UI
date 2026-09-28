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

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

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
  isGoogleDialer,
  setIsGoogleDialer,
] = useState<boolean>(false);

  const [
    isOverlayMissing,
    setIsOverlayMissing,
  ] = useState<boolean>(false);

  const [
    errorMessage,
    setErrorMessage,
  ] = useState<string | null>(
    null,
  );

  /*
   * ============================================================
   * CONTINUE TO CAMPUSPILOT
   * Existing functionality preserved
   * ============================================================
   */

  const proceedToApp =
    useCallback(
      async () => {
        setStep(
          'proceeding',
        );

        try {
          await dialerService
            .requestCallPermissions();

          // Check if overlay permission ("Display over other apps") is granted
          const canOverlay =
            await dialerService.canDrawOverlays();

          if (!canOverlay) {
            setIsOverlayMissing(true);
            setErrorMessage(
              'Please grant "Display over other apps" permission so CampusPilotCRM can show caller ID over your phone dialer.',
            );
            setStep(
              'needsSwitch',
            );
            await dialerService.requestOverlayPermission();
            return;
          }

          setIsOverlayMissing(false);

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

  /*
   * ============================================================
   * DIALER CHECK
   * Existing functionality preserved
   * ============================================================
   */

  const runCheck =
  useCallback(
    async () => {
      setStep('checking');
      setErrorMessage(null);

      try {
        const canOverlay =
          await dialerService.canDrawOverlays();
        setIsOverlayMissing(!canOverlay);

        const defaultPackage =
          await dialerService.getDefaultDialerPackage();

        const isGoogleDefault =
          defaultPackage != null &&
          GOOGLE_DIALER_PACKAGES.includes(
            defaultPackage,
          );

        console.log(
          isGoogleDefault
            ? '[DialerGate] Google Phone detected.'
            : '[DialerGate] OEM/non-Google phone app detected.',
        );

        setIsGoogleDialer(
          isGoogleDefault,
        );

        // Both Google Phone and OEM dialers are allowed.
        // Do not automatically switch or block the user.
        setStep('needsSwitch');

      } catch (error) {
        console.warn(
          '[DialerGate] Failed to detect phone app:',
          error,
        );

        setIsGoogleDialer(false);

        setErrorMessage(
          'Unable to detect the current phone app. You can still continue.',
        );

        setStep('needsSwitch');
      }
    },
    [],
  );

  /*
   * ============================================================
   * CHECK WHEN SCREEN GETS FOCUS
   * ============================================================
   */

  useFocusEffect(
    useCallback(
      () => {
        runCheck();
      },
      [runCheck],
    ),
  );

  /*
   * ============================================================
   * CHANGE DEFAULT PHONE APP
   * Existing Android functionality preserved
   * ============================================================
   */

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

  /*
   * ============================================================
   * LOADING / PROCEEDING
   * ============================================================
   */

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
        <View
          style={
            styles.loadingIcon
          }
        >
          <MaterialIcons
            name="phone"
            size={28}
            color="#596AF0"
          />
        </View>

        <ActivityIndicator
          size="small"
          color="#596AF0"
        />

        <Text
          style={
            styles.loadingText
          }
        >
          {step === 'checking'
            ? 'Checking your phone app...'
            : 'Preparing CampusPilot...'}
        </Text>
      </View>
    );
  }

  /*
   * ============================================================
   * MAIN DIALER GATE UI
   * ============================================================
   */

  return (
    <View
      style={
        styles.container
      }
    >
      <View
        style={
          styles.content
        }
      >

        {/* =====================================================
            ONBOARDING-STYLE ILLUSTRATION
           ===================================================== */}

        <View
          style={
            styles.illustrationArea
          }
        >
          <View
            style={
              styles.illustrationGlow
            }
          />

          <View
            style={
              styles.phoneIllustration
            }
          >
            <View
              style={
                styles.phoneTopSpeaker
              }
            />

            <View
              style={
                styles.callIllustrationHeader
              }
            >
              <View
                style={
                  styles.smallAvatar
                }
              >
                <MaterialIcons
                  name="person"
                  size={20}
                  color="#596AF0"
                />
              </View>

              <View
                style={
                  styles.callHeaderLines
                }
              >
                <View
                  style={
                    styles.lineLarge
                  }
                />

                <View
                  style={
                    styles.lineSmall
                  }
                />
              </View>
            </View>

            <View
              style={
                styles.callWaveArea
              }
            >
              <View
                style={
                  styles.waveCircle
                }
              >
                <MaterialIcons
                  name="call"
                  size={25}
                  color="#FFFFFF"
                />
              </View>
            </View>

            <View
              style={
                styles.callButtons
              }
            >
              <View
                style={
                  styles.miniCircle
                }
              />

              <View
                style={[
                  styles.miniCircle,
                  styles.miniCircleActive,
                ]}
              >
                <MaterialIcons
                  name="mic"
                  size={14}
                  color="#596AF0"
                />
              </View>

              <View
                style={
                  styles.miniCircle
                }
              />
            </View>
          </View>

          {/* Recording indicator */}

          <View
            style={
              styles.recordingBadge
            }
          >
            <MaterialIcons
              name="mic-none"
              size={17}
              color="#596AF0"
            />

            <Text
              style={
                styles.recordingBadgeText
              }
            >
              Call recording
            </Text>
          </View>

          <View
            style={
              styles.blueDotOne
            }
          />

          <View
            style={
              styles.blueDotTwo
            }
          />
        </View>

        {/* =====================================================
            TITLE
           ===================================================== */}

        <Text
          style={
            styles.heading
          }
        >
          Continue with CampusPilot
        </Text>

        {/* =====================================================
            DESCRIPTION
           ===================================================== */}

        <Text
          style={
            styles.explanation
          }
        >
          

          You can continue using CampusPilotCRM
          with your current phone app.
        </Text>

        <Text
          style={
            styles.recordingMessage
          }
        >
          Call recording may not be available
          with your current dialer.
        </Text>

     <Text
  style={
    styles.recommendation
  }
>
  {isGoogleDialer
    ? 'Google Phone may not provide call recordings. CampusPilotCRM will still monitor calls and sync call logs.'
    : 'CampusPilotCRM will check your current phone app for an available call recording after each call.'}
</Text>

        {/* =====================================================
            ERROR
           ===================================================== */}

        {errorMessage && (
          <View
            style={
              styles.errorContainer
            }
          >
            <MaterialIcons
              name="info-outline"
              size={17}
              color="#596AF0"
            />

            <Text
              style={
                styles.errorText
              }
            >
              {errorMessage}
            </Text>
          </View>
        )}

        {isOverlayMissing && (
          <View style={styles.restrictedHelpCard}>
            <View style={styles.restrictedHelpHeader}>
              <MaterialIcons name="security" size={18} color="#EA580C" />
              <Text style={styles.restrictedHelpTitle}>
                If Android blocked permission (Preview APK):
              </Text>
            </View>
            <Text style={styles.restrictedHelpStep}>
              1. Tap the button below to open App Info
            </Text>
            <Text style={styles.restrictedHelpStep}>
              2. Tap the three dots (⋮) in the top-right corner
            </Text>
            <Text style={styles.restrictedHelpStep}>
              3. Tap &quot;Allow restricted settings&quot; &amp; confirm PIN
            </Text>
            <Text style={styles.restrictedHelpStep}>
              4. Return here and tap Continue
            </Text>

            <TouchableOpacity
              style={styles.restrictedButton}
              onPress={() => dialerService.openAppDetailsSettings()}
              activeOpacity={0.8}
            >
              <MaterialIcons name="settings" size={15} color="#FFFFFF" />
              <Text style={styles.restrictedButtonText}>
                Open App Info (Three Dots Menu)
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* =====================================================
            CHANGE PHONE APP
           ===================================================== */}

        <TouchableOpacity
          style={
            styles.primaryButton
          }
          onPress={
            handleSwitch
          }
          activeOpacity={0.85}
        >
          <MaterialIcons
            name="settings-phone"
            size={19}
            color="#FFFFFF"
          />

          <Text
            style={
              styles.primaryButtonText
            }
          >
            Change default phone app
          </Text>
        </TouchableOpacity>

        {/* =====================================================
            CONTINUE
           ===================================================== */}

        <TouchableOpacity
          style={
            styles.secondaryButton
          }
          onPress={
            proceedToApp
          }
          activeOpacity={0.8}
        >
          <Text
            style={
              styles.secondaryButtonText
            }
          >
            Continue to CampusPilot
          </Text>

          <MaterialIcons
            name="arrow-forward"
            size={18}
            color="#596AF0"
          />
        </TouchableOpacity>

        {/* =====================================================
            SMALL FOOTNOTE
           ===================================================== */}

        <Text
          style={
            styles.footerText
          }
        >
          You can change your phone app later
          from your device settings.
        </Text>

      </View>
    </View>
  );
}

/* =============================================================
   STYLES
   ============================================================= */

const styles =
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#FFFFFF',
    },

    content: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 28,
      paddingBottom: 24,
    },

    /* =========================================================
       LOADING
       ========================================================= */

    loadingIcon: {
      width: 58,
      height: 58,
      borderRadius: 20,
      backgroundColor: '#EEF0FF',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 18,
    },

    loadingText: {
      marginTop: 14,
      fontSize: 13,
      color: '#73798A',
      fontWeight: '500',
    },

    /* =========================================================
       ILLUSTRATION
       ========================================================= */

    illustrationArea: {
      width: '100%',
      height: 250,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
      position: 'relative',
    },

    illustrationGlow: {
      position: 'absolute',
      width: 205,
      height: 205,
      borderRadius: 103,
      backgroundColor: '#F1F3FF',
    },

    phoneIllustration: {
      width: 132,
      height: 205,
      borderRadius: 25,
      backgroundColor: '#FFFFFF',
      borderWidth: 2,
      borderColor: '#DDE1FF',
      alignItems: 'center',
      paddingTop: 14,

      shadowColor: '#596AF0',
      shadowOffset: {
        width: 0,
        height: 8,
      },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 5,
    },

    phoneTopSpeaker: {
      width: 34,
      height: 4,
      borderRadius: 2,
      backgroundColor: '#E4E7F4',
      marginBottom: 18,
    },

    callIllustrationHeader: {
      width: '72%',
      flexDirection: 'row',
      alignItems: 'center',
    },

    smallAvatar: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: '#EEF0FF',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 8,
    },

    callHeaderLines: {
      flex: 1,
    },

    lineLarge: {
      width: '80%',
      height: 5,
      borderRadius: 3,
      backgroundColor: '#DCE0F7',
      marginBottom: 6,
    },

    lineSmall: {
      width: '55%',
      height: 4,
      borderRadius: 2,
      backgroundColor: '#EEF0F7',
    },

    callWaveArea: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },

    waveCircle: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: '#596AF0',
      alignItems: 'center',
      justifyContent: 'center',

      shadowColor: '#596AF0',
      shadowOffset: {
        width: 0,
        height: 5,
      },
      shadowOpacity: 0.22,
      shadowRadius: 10,
      elevation: 4,
    },

    callButtons: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 15,
      gap: 12,
    },

    miniCircle: {
      width: 23,
      height: 23,
      borderRadius: 12,
      backgroundColor: '#F0F2F8',
    },

    miniCircleActive: {
      backgroundColor: '#EEF0FF',
      alignItems: 'center',
      justifyContent: 'center',
    },

    recordingBadge: {
      position: 'absolute',
      right: 8,
      bottom: 25,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#FFFFFF',
      paddingHorizontal: 11,
      paddingVertical: 8,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#E2E5F5',

      shadowColor: '#000000',
      shadowOffset: {
        width: 0,
        height: 3,
      },
      shadowOpacity: 0.06,
      shadowRadius: 7,
      elevation: 2,
    },

    recordingBadgeText: {
      marginLeft: 5,
      fontSize: 9.5,
      fontWeight: '700',
      color: '#596AF0',
    },

    blueDotOne: {
      position: 'absolute',
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: '#596AF0',
      left: 35,
      top: 58,
      opacity: 0.7,
    },

    blueDotTwo: {
      position: 'absolute',
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#596AF0',
      right: 48,
      top: 37,
      opacity: 0.45,
    },

    /* =========================================================
       TEXT
       ========================================================= */

    heading: {
      fontSize: 23,
      lineHeight: 29,
      fontWeight: '800',
      color: '#252A3A',
      textAlign: 'center',
      marginTop: 4,
      marginBottom: 12,
    },

    explanation: {
      fontSize: 13.5,
      lineHeight: 21,
      color: '#687083',
      textAlign: 'center',
      maxWidth: 340,
    },

    recordingMessage: {
      fontSize: 13.5,
      lineHeight: 20,
      fontWeight: '700',
      color: '#414858',
      textAlign: 'center',
      maxWidth: 340,
      marginTop: 9,
    },

    recommendation: {
      fontSize: 12.5,
      lineHeight: 19,
      color: '#9298A7',
      textAlign: 'center',
      maxWidth: 340,
      marginTop: 7,
      marginBottom: 22,
    },

    /* =========================================================
       ERROR
       ========================================================= */

    errorContainer: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#F4F5FF',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
      marginBottom: 10,
    },

    errorText: {
      flex: 1,
      marginLeft: 7,
      color: '#596AF0',
      fontSize: 11.5,
      lineHeight: 17,
      textAlign: 'center',
    },

    /* =========================================================
       PRIMARY BUTTON
       ========================================================= */

    primaryButton: {
      width: '100%',
      minHeight: 50,
      borderRadius: 14,
      backgroundColor: '#596AF0',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 18,

      shadowColor: '#596AF0',
      shadowOffset: {
        width: 0,
        height: 5,
      },
      shadowOpacity: 0.18,
      shadowRadius: 10,
      elevation: 3,
    },

    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
      marginLeft: 8,
    },

    /* =========================================================
       SECONDARY BUTTON
       ========================================================= */

    secondaryButton: {
      width: '100%',
      minHeight: 50,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: '#596AF0',
      backgroundColor: '#FFFFFF',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 18,
      marginTop: 10,
    },

    secondaryButtonText: {
      color: '#596AF0',
      fontSize: 14,
      fontWeight: '700',
      marginRight: 7,
    },

    /* =========================================================
       FOOTER
       ========================================================= */

    footerText: {
      marginTop: 15,
      fontSize: 10.5,
      lineHeight: 16,
      color: '#A0A5B2',
      textAlign: 'center',
    },

    restrictedHelpCard: {
      width: '100%',
      backgroundColor: '#FFF7ED',
      borderRadius: 14,
      borderWidth: 1,
      borderColor: '#FDBA74',
      padding: 12,
      marginBottom: 12,
    },

    restrictedHelpHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
    },

    restrictedHelpTitle: {
      marginLeft: 6,
      fontSize: 12,
      fontWeight: '700',
      color: '#9A3412',
    },

    restrictedHelpStep: {
      fontSize: 11,
      color: '#7C2D12',
      lineHeight: 16,
      marginLeft: 4,
    },

    restrictedButton: {
      marginTop: 8,
      backgroundColor: '#EA580C',
      borderRadius: 8,
      paddingVertical: 8,
      paddingHorizontal: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },

    restrictedButtonText: {
      color: '#FFFFFF',
      fontSize: 11.5,
      fontWeight: '700',
      marginLeft: 6,
    },
  });