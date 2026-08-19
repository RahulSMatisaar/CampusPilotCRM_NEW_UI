export interface LoginFormData {
  username: string;
  password: string;
}

export interface User {
  loginId: number;
  personId: number;
  organizationId: number;
  username: string;
  fullName: string;
  email: string;
  roles: string[];
  userTypes: string[];
  permissions: string[];
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data: {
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
  };
  errors: any;
}