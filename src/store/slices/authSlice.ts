import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AuthSessionManager } from '../../services/cache/authSession';
import { CacheManager } from '../../services/cache/cacheManager';

export interface User {
  loginId: number;
  personId?: number | null;
  organizationId?: number | null;
  tenantId?: number;
  username: string;
  fullName: string;
  email: string;
  mobile?: string;
  mobileNumber?: string;
  mobileNo?: string;
  phoneNumber?: string;
  phone?: string;
  contactNumber?: string;
  contactNo?: string;
  isDraft?: boolean;
  draftId?: number | null;
  isActive?: boolean;
  personStatus?: number | null;
  status?: number | null;
  statusName?: string | null;

  accessToken?: string;
  refreshToken?: string;
  accessTokenExpiry?: string;
  refreshTokenExpiry?: string;

  roles: string[];
  roleNames?: string[];
  systemRoles?: string[];
  userTypes: string[];
  permissions: string[];
  [key: string]: any;
}

export interface AuthState {
  isAuthenticated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  user: User | null;
}

// Synchronously restore valid 7-day session from persistent cache on startup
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
      }>,
    ) => {
      state.isAuthenticated = true;
      state.accessToken = action.payload.accessToken;
      state.refreshToken = action.payload.refreshToken;
      state.user = action.payload.user;
      AuthSessionManager.saveSession(action.payload);
    },

    tokenRefreshed: (
      state,
      action: PayloadAction<{
        accessToken: string;
        refreshToken?: string;
        accessTokenExpiry?: string;
        refreshTokenExpiry?: string;
        user?: Partial<User>;
      }>,
    ) => {
      state.accessToken = action.payload.accessToken;
      if (action.payload.refreshToken) {
        state.refreshToken = action.payload.refreshToken;
      }
      if (state.user) {
        const cleanUserUpdates: Record<string, any> = {};
        if (action.payload.user && typeof action.payload.user === 'object') {
          for (const [key, val] of Object.entries(action.payload.user)) {
            if (val !== undefined && val !== null) {
              cleanUserUpdates[key] = val;
            }
          }
        }

        state.user = {
          ...state.user,
          accessToken: action.payload.accessToken,
          ...(action.payload.refreshToken
            ? { refreshToken: action.payload.refreshToken }
            : {}),
          ...(action.payload.accessTokenExpiry
            ? { accessTokenExpiry: action.payload.accessTokenExpiry }
            : {}),
          ...(action.payload.refreshTokenExpiry
            ? { refreshTokenExpiry: action.payload.refreshTokenExpiry }
            : {}),
          ...cleanUserUpdates,
        };
      }
      AuthSessionManager.updateTokens({
        accessToken: action.payload.accessToken,
        refreshToken: action.payload.refreshToken || state.refreshToken || undefined,
        accessTokenExpiry: action.payload.accessTokenExpiry,
        refreshTokenExpiry: action.payload.refreshTokenExpiry,
      });
    },

    userProfileUpdated: (state, action: PayloadAction<Partial<User>>) => {
      if (state.user) {
        state.user = {
          ...state.user,
          ...action.payload,
        };
      }
      AuthSessionManager.updateUser(action.payload);
    },

    logout: (state) => {
      state.isAuthenticated = false;
      state.accessToken = null;
      state.refreshToken = null;
      state.user = null;
      AuthSessionManager.clearSession();
      CacheManager.clearAll();
    },
  },
});

export const { loginSuccess, tokenRefreshed, userProfileUpdated, logout } = authSlice.actions;

export default authSlice.reducer;