import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { AppDispatch } from '../../../store';
import { loginApi } from '../../../api/authApi';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import LoginInput from '../components/LoginInput';
import { useDispatch } from 'react-redux';
import { loginSuccess } from '../../../store/slices/authSlice';

import {
  loginSchema,
  LoginSchemaType,
} from '../validation/loginSchema';


export default function LoginScreen({
  navigation,
}: any) {
const [loading, setLoading] = React.useState(false);
const [loginError, setLoginError] = React.useState('');
const [rememberMe, setRememberMe] = React.useState(false);
const dispatch = useDispatch<AppDispatch>();
  const {
    control,
    handleSubmit,
  } = useForm<LoginSchemaType>({
    resolver: zodResolver(loginSchema),
  });  

 const onLogin = async (
  data: LoginSchemaType,
) => {
  try {
    setLoading(true);
    setLoginError('');

    const response = await loginApi({
      username: data.email,
      password: data.password,
    });

    const result = response.data.data;

dispatch(
  loginSuccess({
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    user: result,
  }),
);

    console.log('Login Success');
 } catch (error: any) {
  console.log(
    'Login Error',
    error.response?.data || error.message,
  );

  if (error.response?.status === 401) {
    setLoginError('Invalid username or password.');
  } else if (error.response?.data?.message) {
    setLoginError(error.response.data.message);
  } else {
    setLoginError(
      'Unable to connect. Please try again.',
    );
  }
} finally {
    setLoading(false);
  }
};
  return (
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
      {loginError ? (
  <Text style={styles.errorText}>
    {loginError}
  </Text>
) : null}
      <View style={styles.optionsRow}>
  <TouchableOpacity
    style={styles.rememberRow}
    onPress={() =>
      setRememberMe(!rememberMe)
    }
  >
    <MaterialCommunityIcons
      name={
        rememberMe
          ? 'checkbox-marked'
          : 'checkbox-blank-outline'
      }
      size={22}
      color="#596AF0"
    />

    <Text style={styles.rememberText}>
      Remember Me
    </Text>
  </TouchableOpacity>

  <TouchableOpacity
    onPress={() => {
      navigation.navigate('ForgotPassword');
    }}
  >
    <Text style={styles.forgotText}>
      Forgot Password?
    </Text>
  </TouchableOpacity>
</View>

    <TouchableOpacity
  style={[
    styles.button,
    loading && styles.buttonDisabled,
  ]}
  disabled={loading}
  onPress={handleSubmit(onLogin)}
>
  <Text style={styles.buttonText}>
    {loading ? 'Signing In...' : 'Login'}
  </Text>
</TouchableOpacity>
      
      {/* <TouchableOpacity
  onPress={() => navigation.navigate('Settings')}
>
  <Text
    style={{
      textAlign: 'center',
      marginTop: 12,
      color: '#6B7280',
    }}
  >
    Server Settings
  </Text>
</TouchableOpacity> */}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    //justifyContent: 'top',
    backgroundColor: '#FFFFFF',
  },

  logo: {
    marginTop:180,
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
  optionsRow: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginTop: 4,
  marginBottom: 18,
},

rememberRow: {
  flexDirection: 'row',
  alignItems: 'center',
  paddingVertical: 4,
},

rememberText: {
  marginLeft: 6,
  fontSize: 14,
  color: '#4B5563',
},
buttonDisabled: {
  opacity: 0.7,
},

forgotText: {
  fontSize: 14,
  color: '#596AF0',
  fontWeight: '600',
  paddingVertical: 4,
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
  errorText: {
  color: '#DC2626',
  fontSize: 14,
  marginTop: 6,
  marginBottom: 8,
},
});