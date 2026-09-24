import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import LoginInput from '../components/LoginInput';

import {
  loginSchema,
  LoginSchemaType,
} from '../validation/loginSchema';

export default function LoginScreen({ navigation }: any) {
  const { control, handleSubmit } =
    useForm<LoginSchemaType>({
      resolver: zodResolver(loginSchema),
    });

  const onLogin = (data: LoginSchemaType) => {
    console.log(data);
    navigation.replace('Loading');
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : 'height'
        }
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContainer}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <Text style={styles.logo}>
              CampusPilot CRM
            </Text>

            <Text style={styles.subtitle}>
              Sign in to continue
            </Text>

            <LoginInput
              control={control}
              name="email"
              label="Email"
            />

            <LoginInput
              control={control}
              name="password"
              label="Password"
              secureTextEntry
            />

            <TouchableOpacity
              style={styles.button}
              onPress={handleSubmit(onLogin)}
            >
              <Text style={styles.buttonText}>
                Login
              </Text>
            </TouchableOpacity>

            <TouchableOpacity>
              <Text style={styles.forgot}>
                Forgot Password?
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

 scrollContainer: {
  flexGrow: 1,
  justifyContent: 'center',
},
  container: {
  padding: 24,
  backgroundColor: '#FFFFFF',
},

  logo: {
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },

  subtitle: {
    textAlign: 'center',
    color: '#6B7280',
    marginBottom: 40,
  },

  button: {
    height: 52,
    backgroundColor: '#596AF0',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  forgot: {
    textAlign: 'center',
    marginTop: 20,
    color: '#596AF0',
  },
});