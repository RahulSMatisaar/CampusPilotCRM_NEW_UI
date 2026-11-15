/**
 * Contracts for the mobile call trigger (web CRM "Call" -> this app).
 * They mirror the Lead API DTOs in EduCore.Application.DTOs.MobileCalling.
 */

/** A call request, delivered as FCM data or as the CallingHub "TriggerCall" event. All values are strings. */
export interface RemoteCallRequest {
  type: 'call.trigger';
  requestId: string;
  leadId: string;
  leadName: string;
  phone: string;
  /** ISO-8601 UTC. */
  expiresAt: string;
  /** One-time token that authorises this device's progress reports for the request. */
  ackToken: string;
}

/** Progress reported back to the Lead API (POST /mobile-calls/{id}/ack). */
export type RemoteCallAckStatus =
  | 'Received'
  | 'AwaitingUser'
  | 'Dialing'
  | 'Failed'
  | 'Expired';

/** Where the request was picked up, which decides whether the app may start the call by itself. */
export type RemoteCallSource =
  | 'foreground'
  | 'background'
  | 'notification-tap';

export interface MobilePresence {
  isAvailable: boolean;
  isOnline: boolean;
  lastSeenAt: string | null;
}

export interface DeviceRegistration {
  id: string;
  deviceId: string;
  pushEnabled: boolean;
  heartbeatIntervalSeconds: number;
  presence: MobilePresence;
}

export interface RegisterDeviceRequest {
  deviceId: string;
  platform: 'android' | 'ios';
  pushToken: string | null;
  appVersion?: string;
  osVersion?: string;
  deviceModel?: string;
}
