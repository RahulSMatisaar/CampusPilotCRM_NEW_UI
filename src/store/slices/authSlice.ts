import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AuthSessionManager } from '../../services/cache/authSession';

export interface User {
  loginId: number;
  personId: number;
  organizationId: number;
  username: string;
  fullName: string;
  email: string;

  accessToken: string;
  refreshToken: string;
  accessTokenExpiry: string;
  refreshTokenExpiry: string;

  roles: string[];
  userTypes: string[];
  permissions: string[];
}

export interface AuthState {
  isAuthenticated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
}

// Synchronously restore valid session from persistent cache on startup
const savedSession = AuthSessionManager.getValidSession();

const initialState: AuthState = savedSession
  ? {
      isAuthenticated: true,
      accessToken: savedSession.accessToken,
      refreshToken: savedSession.refreshToken,
      user: savedSession.user,
    }
  : {
      isAuthenticated: false,
      accessToken: null,
      refreshToken: null,
      user: null,
    };

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginSuccess: (
      state,
      action: PayloadAction<{
        accessToken: string;
        refreshToken: string;
        user: User;
      }>
    ) => {
      state.isAuthenticated = true;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.user = action.payload.user;
      AuthSessionManager.saveSession(action.payload);
    },

    logout: (state) => {
      state.isAuthenticated = false;
      state.accessToken = null;
      state.refreshToken = null;
      state.user = null;
      AuthSessionManager.clearSession();
    },
  },
});

export const { loginSuccess, logout } = authSlice.actions;

export default authSlice.reducer;