import axios from 'axios';

import baseApi from './baseApi';

import { API_ENDPOINTS } from '../../config/endpoints';

import type {
  DeviceRegistration,
  MobilePresence,
  RegisterDeviceRequest,
  RemoteCallAckStatus,
} from '../modules/calling/types/remoteCall.types';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export const registerDeviceApi = async (
  request: RegisterDeviceRequest,
): Promise<DeviceRegistration> => {
  const response =
    await baseApi.post<ApiResponse<DeviceRegistration>>(
      API_ENDPOINTS.MOBILE_DEVICES.REGISTER,
      request,
    );

  return response.data.data;
};

export const unregisterDeviceApi = (
  deviceId: string,
) => {
  return baseApi.post(
    API_ENDPOINTS.MOBILE_DEVICES.UNREGISTER,
    { deviceId },
  );
};

export const deviceHeartbeatApi = async (
  deviceId: string,
  pushToken?: string | null,
): Promise<MobilePresence> => {
  const response =
    await baseApi.post<ApiResponse<MobilePresence>>(
      API_ENDPOINTS.MOBILE_DEVICES.HEARTBEAT,
      { deviceId, pushToken: pushToken ?? null },
    );

  return response.data.data;
};

/**
 * Reports progress of a call request. Uses plain axios without the session token: it can run while
 * the app is closed (no login), and is authorised by the request's one-time ack token instead.
 */
export const acknowledgeCallRequestApi = (
  requestId: string,
  ackToken: string,
  status: RemoteCallAckStatus,
  reason?: string,
) => {
  return axios.post(
    API_ENDPOINTS.MOBILE_CALLS.ACK(requestId),
    { ackToken, status, reason: reason ?? null },
    {
      timeout: 10000,
      headers: { 'Content-Type': 'application/json' },
    },
  );
};
