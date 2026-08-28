import React from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import {
  useForm,
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import LoginInput from '../components/LoginInput';
import { resetPasswordApi } from '../../../api/authApi';
import {
  resetPasswordSchema,
  ResetPasswordSchemaType,
} from '../validation/resetPasswordSchema';

export default function ResetPasswordScreen({
  navigation,
  route,
}: any) {
  const email =
    route.params?.email ?? '';
  const [loading, setLoading] =
    React.useState(false);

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
    <View style={styles.container}>
      <Text style={styles.logo}>
        CampusPilot CRM
      </Text>

      <Text style={styles.title}>
        Create New Password
      </Text>

      <Text style={styles.subtitle}>
        Your new password must be
        different from the previous
        one.
      </Text>

      <LoginInput
        control={control}
        name="password"
        label="New Password"
        secureTextEntry
      />

      <LoginInput
        control={control}
        name="confirmPassword"
        label="Confirm Password"
        secureTextEntry
      />

      <TouchableOpacity
        style={styles.button}
        disabled={loading}
        onPress={handleSubmit(
          onSubmit,
        )}
      >
        <Text
          style={styles.buttonText}
        >
          {loading
            ? 'Updating...'
            : 'Reset Password'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() =>
          navigation.goBack()
        }
      >
        <Text style={styles.back}>
          Back
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles =
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor:
        '#FFFFFF',
      padding: 24,
      justifyContent:
        'center',
    },

    logo: {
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
      marginBottom: 40,
      textAlign: 'center',
      color: '#6B7280',
      lineHeight: 22,
    },

    button: {
      marginTop: 24,
      height: 52,
      backgroundColor:
        '#FF8A3D',
      borderRadius: 12,
      justifyContent:
        'center',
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
      color: '#FF8A3D',
      fontWeight: '600',
    },
  });