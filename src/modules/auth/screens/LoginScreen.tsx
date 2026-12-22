import React from 'react';

import {
  Platform,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput as RNTextInput,
} from 'react-native';

import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import type { AppDispatch } from '../../../store';

import { loginApi, getUserDetailsApi } from '../../../api/authApi';
import { AuthSessionManager } from '../../../services/cache/authSession';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import LoginInput from '../components/LoginInput';

import { useDispatch } from 'react-redux';

import { loginSuccess } from '../../../store/slices/authSlice';
import { clearPendingNavigation } from '../../../navigation/navigationService';

import AuthKeyboardView from '../components/AuthKeyboardView';

import { showToast } from '../../../components/Toast';
import { validateEmail } from '../../../utils/emailValidation';
import { trackAnalyticsEvent } from '../../../analytics/mixpanelAnalytics';

import {
  loginSchema,
  LoginSchemaType,
} from '../validation/loginSchema';


export default function LoginScreen({
  navigation,
}: any) {

  const [loading, setLoading] =
    React.useState(false);

  const [loginError, setLoginError] =
    React.useState('');

  const savedEmail =
    AuthSessionManager.getRememberedEmail() || '';

  const [rememberMe, setRememberMe] =
    React.useState<boolean>(Boolean(savedEmail));

  const passwordInputRef = React.useRef<RNTextInput | null>(null);

  const dispatch =
    useDispatch<AppDispatch>();

  const {
    control,
    handleSubmit,
    setValue,
  } = useForm<LoginSchemaType>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: savedEmail,
      password: '',
    },
  });

  useFocusEffect(
    React.useCallback(() => {
      const email = AuthSessionManager.getRememberedEmail();
      if (email) {
        setValue('email', email);
        setRememberMe(true);
      }
      setValue('password', '');
      setLoginError('');
    }, [setValue])
  );

  const onLogin = async (
    data: LoginSchemaType,
  ) => {

    // ─── Belt-and-suspenders email check (in case resolver is bypassed) ───
    const emailError = validateEmail(data.email);
    if (emailError) {
      setLoginError(emailError);
      showToast(emailError);
      return;
    }

    try {

      setLoading(true);

      setLoginError('');

      const response =
        await loginApi({
          username: data.email.trim().toLowerCase(),
          password: data.password,
        });

      const rawData = response.data;
      const result: any = rawData?.data || rawData || {};

      const accessToken =
        result?.accessToken ||
        result?.AccessToken ||
        result?.token ||
        result?.Token;

      const refreshToken =
        result?.refreshToken ||
        result?.RefreshToken;

      const accessTokenExpiry =
        result?.accessTokenExpiry ||
        result?.AccessTokenExpiry;

      const refreshTokenExpiry =
        result?.refreshTokenExpiry ||
        result?.RefreshTokenExpiry;

      if (rememberMe) {
        AuthSessionManager.saveRememberedEmail(
          data.email.trim().toLowerCase(),
        );
      } else {
        AuthSessionManager.clearRememberedEmail();
      }

      // Fetch rich user profile details (including mobileNumber & status) from /api/Users/details/{loginId}
      // Backend GET /api/Users/details/{id} queries Login.Id (`loginId`), not personId.
      let profileDetails: any = {};
      const targetUserId = result?.loginId ?? result?.id ?? result?.personId;
      if (targetUserId && accessToken) {
        try {
          const detailsResponse = await getUserDetailsApi(targetUserId, accessToken);
          if (detailsResponse?.data?.data) {
            profileDetails = detailsResponse.data.data;
          }
        } catch (detailErr) {
          console.warn('[LoginScreen] Could not fetch user details:', detailErr);
        }
      }

      // Ensure any pre-login Alerts fallback queued by startup deep links/notifications
      // does not override the default Home / Dashboard screen after login.
      clearPendingNavigation('Alerts');

      dispatch(
        loginSuccess({
          accessToken,
          refreshToken,
          user: {
            ...result,
            ...profileDetails,
            loginId: result?.loginId ?? profileDetails?.id,
            mobileNumber: profileDetails?.mobileNumber || result?.mobileNumber,
            accessToken,
            refreshToken,
            accessTokenExpiry,
            refreshTokenExpiry,
          },
        }),
      );

      console.log(
        'Login Success',
      );

    } catch (error: any) {
      const status = error?.response?.status;
      const failureCategory = status === 401
        ? 'invalid_credentials'
        : !error?.response && error?.request
          ? 'network'
          : typeof status === 'number' && status >= 500
            ? 'server'
            : 'other';
      void trackAnalyticsEvent('User Login Failed', { failure_category: failureCategory });

      console.log(
        'Login Error',
        error.response?.data ||
          error.message,
      );

      if (
        error.response?.status === 401
      ) {

        setLoginError(
          'Invalid username or password.',
        );

      } else if (
        error.response?.data?.message
      ) {

        setLoginError(
          error.response.data.message,
        );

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
    <AuthKeyboardView>

      {/* LOGO / TITLE */}

      <Text
        style={styles.logo}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        LeadNest
      </Text>


      {/* SUBTITLE */}

      <Text
        style={styles.subtitle}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        Sign in to continue
      </Text>


      {/* EMAIL */}

      <LoginInput
        control={control}
        name="email"
        label="Email"
        textContentType="emailAddress"
        autoComplete="email"
        returnKeyType="next"
        blurOnSubmit={false}
        onSubmitEditing={() => passwordInputRef.current?.focus()}
      />


      {/* PASSWORD */}

      <LoginInput
        control={control}
        name="password"
        label="Password"
        secureTextEntry
        inputRef={passwordInputRef}
        textContentType="password"
        autoComplete="password"
        returnKeyType="go"
        blurOnSubmit
        onSubmitEditing={() => {
          if (!loading) {
            void handleSubmit(onLogin)();
          }
        }}
      />


      {/* LOGIN ERROR */}

      {loginError ? (
        <Text style={styles.errorText}>
          {loginError}
        </Text>
      ) : null}


      {/* REMEMBER ME & FORGOT PASSWORD */}

      <View style={styles.optionsRow}>

        <TouchableOpacity
          style={styles.rememberRow}
          hitSlop={
            Platform.OS === 'ios'
              ? { top: 8, bottom: 8, left: 6, right: 6 }
              : undefined
          }
          accessibilityRole={Platform.OS === 'ios' ? 'checkbox' : undefined}
          accessibilityState={Platform.OS === 'ios' ? { checked: rememberMe } : undefined}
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

          <Text
            style={styles.rememberText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Remember Me
          </Text>

        </TouchableOpacity>

        <TouchableOpacity
          hitSlop={
            Platform.OS === 'ios'
              ? { top: 10, bottom: 10, left: 8, right: 8 }
              : undefined
          }
          accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
          onPress={() => {
            navigation.navigate(
              'ForgotPassword',
            );
          }}
        >

          <Text
            style={styles.forgotText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Forgot Password?
          </Text>

        </TouchableOpacity>

      </View>


      {/* LOGIN BUTTON */}

      <TouchableOpacity
        style={[
          styles.button,
          loading &&
            styles.buttonDisabled,
        ]}
        disabled={loading}
        accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
        onPress={handleSubmit(onLogin)}
      >

        <Text
          style={styles.buttonText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {loading
            ? 'Signing In...'
            : 'Login'}
        </Text>

      </TouchableOpacity>


    

    </AuthKeyboardView>
  );
}


const styles = StyleSheet.create({

  /*
   * TITLE
   */

  logo: {
    marginTop: 90,
    fontSize: 30,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },


  /*
   * SUBTITLE
   */

  subtitle: {
    textAlign: 'center',
    color: '#6B7280',
    marginBottom: 40,
  },


  /*
   * FORGOT PASSWORD ROW
   */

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


  /*
   * FORGOT PASSWORD
   */

  forgotText: {
    fontSize: 14,
    color: '#596AF0',
    fontWeight: '600',
    paddingVertical: 4,
  },


  /*
   * LOGIN BUTTON
   */

  button: {
    height: 52,
    backgroundColor: '#596AF0',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
  },


  /*
   * DISABLED LOGIN BUTTON
   */

  buttonDisabled: {
    opacity: 0.7,
  },


  /*
   * LOGIN BUTTON TEXT
   */

  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },


  /*
   * LOGIN ERROR
   */

  errorText: {
    color: '#DC2626',
    fontSize: 14,
    marginTop: 6,
    marginBottom: 8,
  },

});
