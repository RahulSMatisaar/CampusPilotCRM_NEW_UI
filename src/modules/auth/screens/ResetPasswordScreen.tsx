import React from 'react';

import {
  Platform,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput as RNTextInput,
} from 'react-native';

import {
  useForm,
} from 'react-hook-form';

import {
  zodResolver,
} from '@hookform/resolvers/zod';

import LoginInput from '../components/LoginInput';

import {
  resetPasswordApi,
} from '../../../api/authApi';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

import {
  resetPasswordSchema,
  ResetPasswordSchemaType,
} from '../validation/resetPasswordSchema';

import AuthKeyboardView from '../components/AuthKeyboardView';


export default function ResetPasswordScreen({
  navigation,
  route,
}: any) {

  const email =
    route.params?.email ?? '';

  const [loading, setLoading] =
    React.useState(false);

  const confirmPasswordInputRef =
    React.useRef<RNTextInput | null>(null);


  const {
    control,
    handleSubmit,
  } =
    useForm<ResetPasswordSchemaType>({
      resolver:
        zodResolver(
          resetPasswordSchema,
        ),
    });


  const onSubmit = async (
    data: ResetPasswordSchemaType,
  ) => {

    try {

      setLoading(true);

      const response =
        await resetPasswordApi({
          Username: email,
          newPassword:
            data.password,
          confirmPassword:
            data.confirmPassword,
        });

      console.log(
        'Reset Password',
        response.data,
      );
      void trackGoogleAnalyticsEvent('password_reset_completed');

      navigation.popToTop();

    } catch (error: any) {

      console.log(
        'Reset Password Error',
        error.response?.data ||
          error.message,
      );

    } finally {

      setLoading(false);
    }
  };


  return (
    <AuthKeyboardView>

      {/* LOGO */}

      <Text
        style={styles.logo}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        LeadNest
      </Text>


      {/* TITLE */}

      <Text
        style={styles.title}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        Create New Password
      </Text>


      {/* SUBTITLE */}

      <Text
        style={styles.subtitle}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        Your new password must be
        different from the previous
        one.
      </Text>


      {/* NEW PASSWORD */}

      <LoginInput
        control={control}
        name="password"
        label="New Password"
        secureTextEntry
        textContentType="newPassword"
        autoComplete="password-new"
        returnKeyType="next"
        blurOnSubmit={false}
        onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
      />


      {/* CONFIRM PASSWORD */}

      <LoginInput
        control={control}
        name="confirmPassword"
        label="Confirm Password"
        secureTextEntry
        inputRef={confirmPasswordInputRef}
        textContentType="newPassword"
        autoComplete="password-new"
        returnKeyType="done"
        blurOnSubmit
        onSubmitEditing={() => {
          if (!loading) {
            void handleSubmit(onSubmit)();
          }
        }}
      />


      {/* RESET PASSWORD BUTTON */}

      <TouchableOpacity
        style={styles.button}
        disabled={loading}
        accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
        onPress={handleSubmit(
          onSubmit,
        )}
      >

        <Text
          style={styles.buttonText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {loading
            ? 'Updating...'
            : 'Reset Password'}
        </Text>

      </TouchableOpacity>


      {/* BACK */}

      <TouchableOpacity
        hitSlop={
          Platform.OS === 'ios'
            ? { top: 10, bottom: 10, left: 16, right: 16 }
            : undefined
        }
        accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
        onPress={() =>
          navigation.goBack()
        }
      >

        <Text
          style={styles.back}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Back
        </Text>

      </TouchableOpacity>

    </AuthKeyboardView>
  );
}


const styles =
  StyleSheet.create({

    /*
     * LOGO
     */

    logo: {
      marginTop: 60,
      fontSize: 30,
      fontWeight: '700',
      textAlign: 'center',
      marginBottom: 12,
    },


    /*
     * TITLE
     */

    title: {
      fontSize: 28,
      fontWeight: '700',
      textAlign: 'center',
      color: '#111827',
    },


    /*
     * SUBTITLE
     */

    subtitle: {
      marginTop: 10,
      marginBottom: 40,
      textAlign: 'center',
      color: '#6B7280',
      lineHeight: 22,
    },


    /*
     * RESET PASSWORD BUTTON
     */

    button: {
      marginTop: 24,
      height: 52,
      backgroundColor: '#596AF0',
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },


    /*
     * BUTTON TEXT
     */

    buttonText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
    },


    /*
     * BACK BUTTON
     */

    back: {
      marginTop: 24,
      textAlign: 'center',
      color: '#596AF0',
      fontWeight: '600',
    },

  });