import React, {
  useEffect,
  useState,
} from 'react';

import {
  verifyOtpApi,
  forgotPasswordApi,
} from '../../../api/authApi';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

import {
  Platform,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import {
  Controller,
  useForm,
} from 'react-hook-form';

import {
  zodResolver,
} from '@hookform/resolvers/zod';

import OTPInput from '../components/OTPInput';

import AuthKeyboardView from '../components/AuthKeyboardView';

import {
  otpSchema,
  OtpSchemaType,
} from '../validation/otpSchema';


export default function OtpVerificationScreen({
  navigation,
  route,
}: any) {

  const email =
    route.params?.email ?? '';

  const [seconds, setSeconds] =
    useState(30);

  const [loading, setLoading] =
    useState(false);


  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<OtpSchemaType>({
    resolver: zodResolver(
      otpSchema,
    ),

    defaultValues: {
      otp: '',
    },
  });


  useEffect(() => {

    if (seconds === 0) {
      return;
    }

    const timer =
      setInterval(() => {

        setSeconds(previous =>
          previous - 1,
        );

      }, 1000);

    return () =>
      clearInterval(timer);

  }, [seconds]);


  const onVerify = async (
    data: OtpSchemaType,
  ) => {

    try {

      setLoading(true);

      const response =
        await verifyOtpApi({
          Username: email,
          otp: data.otp,
        });

      console.log(
        'OTP Verification',
        response.data,
      );

      if (
        response.data?.success
      ) {
        void trackGoogleAnalyticsEvent('password_reset_otp_verified');

        navigation.replace(
          'ResetPassword',
          {
            email,
          },
        );
      }

    } catch (error: any) {

      console.log(
        'OTP Verification Error',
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
        OTP Verification
      </Text>


      {/* SUBTITLE */}

      <Text
        style={styles.subtitle}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        Enter the verification code sent to
      </Text>


      {/* EMAIL */}

      <Text
        style={styles.email}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {email}
      </Text>


      {/* OTP INPUT */}

      <Controller
        control={control}
        name="otp"
        render={({
          field: {
            value,
            onChange,
          },
        }) => (
          <OTPInput
            value={value}
            onChange={onChange}
          />
        )}
      />


      {/* OTP ERROR */}

      {errors.otp && (
        <Text style={styles.error}>
          {errors.otp.message}
        </Text>
      )}


      {/* TIMER / RESEND */}

      {seconds > 0 ? (

        <Text style={styles.timer}>
          Resend OTP in 00:
          {seconds
            .toString()
            .padStart(2, '0')}
        </Text>

      ) : (

        <TouchableOpacity
          hitSlop={
            Platform.OS === 'ios'
              ? { top: 10, bottom: 10, left: 16, right: 16 }
              : undefined
          }
          accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
          onPress={async () => {

            try {

              const response =
                await forgotPasswordApi({
                  Username: email,
                });

              console.log(
                'Resend OTP',
                response.data,
              );

              setSeconds(30);

            } catch (error: any) {

              console.log(
                'Resend OTP Error',
                error.response?.data ||
                  error.message,
              );
            }

          }}
        >

          <Text
            style={styles.resend}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Resend OTP
          </Text>

        </TouchableOpacity>

      )}


      {/* VERIFY BUTTON */}

      <TouchableOpacity
        style={styles.button}
        disabled={loading}
        accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
        onPress={handleSubmit(
          onVerify,
        )}
      >

        <Text
          style={styles.buttonText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {loading
            ? 'Verifying...'
            : 'Verify OTP'}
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
      marginTop: 10,
      textAlign: 'center',
      color: '#6B7280',
    },


    email: {
      marginTop: 6,
      marginBottom: 20,
      textAlign: 'center',
      color: '#596AF0',
      fontWeight: '700',
    },


    error: {
      color: '#DC2626',
      textAlign: 'center',
      marginBottom: 12,
    },


    timer: {
      textAlign: 'center',
      color: '#6B7280',
      marginBottom: 24,
    },


    resend: {
      textAlign: 'center',
      color: '#596AF0',
      fontWeight: '700',
      marginBottom: 24,
    },


    button: {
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
      fontWeight: '600',
    },

  });