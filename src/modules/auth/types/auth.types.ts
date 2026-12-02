export interface LoginFormData {
  username: string;
  password: string;
}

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
  userTypes: string[];
  permissions: string[];
  [key: string]: any;
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data: {
    loginId: number;
    personId: number | null;
    organizationId: number | null;
    tenantId?: number;
    username: string;
    fullName: string;
    email: string;
    isDraft?: boolean;
    draftId?: number | null;
    isActive?: boolean;
    personStatus?: number | null;
    statusName?: string | null;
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

export interface RefreshTokenRequest {
  refreshToken: string;
}

export type RefreshTokenResponse = LoginResponse;
