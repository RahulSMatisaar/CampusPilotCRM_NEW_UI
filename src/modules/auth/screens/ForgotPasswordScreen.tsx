import React from 'react';

import {
  Platform,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import { useForm } from 'react-hook-form';

import {
  zodResolver,
} from '@hookform/resolvers/zod';

import LoginInput from '../components/LoginInput';

import AuthKeyboardView from '../components/AuthKeyboardView';

import {
  forgotPasswordApi,
} from '../../../api/authApi';

import { showToast } from '../../../components/Toast';
import { validateEmail } from '../../../utils/emailValidation';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

import {
  forgotPasswordSchema,
  ForgotPasswordSchemaType,
} from '../validation/forgotPasswordSchema';


export default function ForgotPasswordScreen({
  navigation,
}: any) {

  const [loading, setLoading] =
    React.useState(false);

  const [apiError, setApiError] =
    React.useState('');


  const {
    control,
    handleSubmit,
  } =
    useForm<ForgotPasswordSchemaType>({
      resolver: zodResolver(
        forgotPasswordSchema,
      ),
      defaultValues: {
        email: '',
      },
    });


  const onSubmit = async (
    data: ForgotPasswordSchemaType,
  ) => {

    // ─── Belt-and-suspenders email check ───
    const emailError = validateEmail(data.email);
    if (emailError) {
      setApiError(emailError);
      showToast(emailError);
      return;
    }

    const cleanEmail = data.email.trim().toLowerCase();

    try {

      setLoading(true);

      setApiError('');

      const response =
        await forgotPasswordApi({
          Username: cleanEmail,
        });

      console.log(
        'Forgot Password',
        response.data.message,
      );
      void trackGoogleAnalyticsEvent('password_reset_requested');

      navigation.navigate(
        'OtpVerification',
        {
          email: cleanEmail,
        },
      );

    } catch (error: any) {

      const message =
        error.response?.data?.message ||
        'Something went wrong';

      setApiError(message);

      console.log(
        'Forgot Password Error',
        message,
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
        Password Recovery
      </Text>


      {/* SUBTITLE */}

      <Text
        style={styles.subtitle}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        Enter your registered email
      </Text>


      {/* EMAIL */}

      <LoginInput
        control={control}
        name="email"
        label="Email"
        textContentType="emailAddress"
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={() => {
          if (!loading) {
            void handleSubmit(onSubmit)();
          }
        }}
      />


      {/* API ERROR */}

      {apiError ? (
        <Text style={styles.apiError}>
          {apiError}
        </Text>
      ) : null}


      {/* SUBMIT */}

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
            ? 'Submitting...'
            : 'Submit'}
        </Text>

      </TouchableOpacity>


      {/* BACK TO LOGIN */}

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
          Back to Login
        </Text>

      </TouchableOpacity>

    </AuthKeyboardView>
  );
}


const styles = StyleSheet.create({

  logo: {
    marginTop: 60,
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 12,
  },


  title: {
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
    color: '#111827',
  },


  subtitle: {
    textAlign: 'center',
    color: '#6B7280',
    marginTop: 8,
    marginBottom: 40,
  },


  button: {
    marginTop: 24,
    height: 52,
    backgroundColor: '#596AF0',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },


  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },


  back: {
    marginTop: 24,
    textAlign: 'center',
    color: '#596AF0',
    fontSize: 15,
    fontWeight: '600',
  },


  apiError: {
    color: '#DC2626',
    fontSize: 14,
    marginTop: -12,
    marginBottom: 12,
    marginLeft: 4,
  },

});