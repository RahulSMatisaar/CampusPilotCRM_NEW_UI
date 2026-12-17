import type { CallInfo } from '../types/calling.types';

type CallStateCallback = (call: CallInfo) => void;

export type PhoneState = 'ringing' | 'offhook' | 'idle';

export interface PhoneStateEvent {
  state: PhoneState;
  phoneNumber?: string;
}

export interface CallLogEntry {
  phoneNumber: string;
  callDate: number;
  durationSeconds: number;
  direction: 'incoming' | 'outgoing';
  callStatus: 'answered' | 'missed' | 'rejected' | 'unanswered' | 'cancelled' | 'failed' | string;
  rawType: number;
  type: string;
  isAnswered: boolean;
}

export interface SimCardInfo {
  simSlotIndex: number;
  subscriptionId: number;
  displayName: string;
  carrierName: string;
  phoneNumber?: string;
  countryIso?: string;
  iccId?: string;
}

export interface NativeSimMatchResult {
  status:
    | 'MATCHED'
    | 'MISMATCH'
    | 'NUMBER_UNAVAILABLE'
    | 'NO_SIM'
    | 'PERMISSION_DENIED'
    | 'INVALID_REGISTERED_NUMBER'
    | 'ERROR';
  simSlotIndex?: number;
  subscriptionId?: number;
  carrierName?: string;
  phoneNumber?: string;
  error?: string;
}

type PhoneStateCallback = (event: PhoneStateEvent) => void;

/**
 * Safe iOS no-op stub matching the public contract of Android's `dialerService.ts`
 * without referencing `DialerModule` or Android-only permissions.
 */
class DialerService {
  async isDefaultDialer(): Promise<boolean> {
    return false;
  }

  async requestDefaultDialerRole(): Promise<boolean> {
    return false;
  }

  async requestCallScreeningRole(): Promise<boolean> {
    return false;
  }

  async isCallScreeningRoleHeld(): Promise<boolean> {
    return false;
  }

  async canRequestCallScreeningRole(): Promise<boolean> {
    return false;
  }

  async requestCallPermissions(): Promise<Record<string, boolean>> {
    return {};
  }

  async getCallPermissionStatus(): Promise<Record<string, boolean>> {
    return {};
  }

  async getDefaultDialerPackage(): Promise<string | null> {
    return null;
  }

  async getDefaultDialerName(): Promise<string> {
    return 'none';
  }

  async hasNonGoogleDialer(): Promise<boolean> {
    return false;
  }

  async canRequestDefaultDialerRole(): Promise<boolean> {
    return false;
  }

  async openDialer(_phoneNumber: string): Promise<boolean> {
    return false;
  }

  async getSimCards(): Promise<SimCardInfo[]> {
    return [];
  }

  async findMatchingSim(_registeredMobile: string): Promise<NativeSimMatchResult> {
    return { status: 'NO_SIM' };
  }

  async resolveSimSlotForNumber(_registeredNumber?: string | null): Promise<number | undefined> {
    return undefined;
  }

  async placeCall(
    _phoneNumber: string,
    _simSlotIndex?: number,
    _subscriptionId?: number,
  ): Promise<'call' | 'dial'> {
    throw new Error('Direct SIM calling is not supported on iOS.');
  }

  async showCallRequestNotification(_request: {
    requestId: string;
    phone: string;
    leadName?: string;
    leadId?: string | number;
    ackToken?: string;
    timeoutMs: number;
  }): Promise<boolean> {
    return false;
  }

  async cancelCallRequestNotification(_requestId: string): Promise<void> {
    return;
  }

  async getRecentAudioRecordings(_afterTimeMillis: number): Promise<
    Array<{
      id: string;
      displayName?: string;
      dateAdded: number;
      dateModified: number;
      duration: number;
      mimeType?: string;
      size: number;
      filePath?: string;
      contentUri?: string;
    }>
  > {
    return [];
  }

  async startPhoneStateObserver(): Promise<boolean> {
    return false;
  }

  async stopPhoneStateObserver(): Promise<boolean> {
    return false;
  }

  async isPhoneStateObserverStarted(): Promise<boolean> {
    return false;
  }

  subscribePhoneState(_callback: PhoneStateCallback): () => void {
    return () => {};
  }

  async canDrawOverlays(): Promise<boolean> {
    return false;
  }

  async requestOverlayPermission(): Promise<boolean> {
    return false;
  }

  async openAppDetailsSettings(): Promise<boolean> {
    return false;
  }

  async getDeviceManufacturer(): Promise<string> {
    return '';
  }

  async isIgnoringBatteryOptimizations(): Promise<boolean> {
    return true;
  }

  async requestIgnoreBatteryOptimizations(): Promise<boolean> {
    return false;
  }

  async openOemPermissionSettings(): Promise<boolean> {
    return false;
  }

  async showOverlay(
    _phone: string,
    _callType: string,
    _leadName?: string,
    _leadId?: string | number,
    _leadEmail?: string,
    _leadStatus?: string,
  ): Promise<boolean> {
    return false;
  }

  async updateCallState(_callState: string): Promise<boolean> {
    return false;
  }

  async hideOverlay(): Promise<boolean> {
    return false;
  }

  async getLatestCallLog(
    _phoneNumber?: string,
    _callType?: string,
  ): Promise<CallLogEntry | null> {
    return null;
  }

  async getLatestCallNumber(): Promise<string> {
    return '';
  }

  async syncAuthCredentials(
    _token: string,
    _apiUrl: string,
    _userId?: string,
  ): Promise<boolean> {
    return false;
  }

  async clearAuthCredentials(): Promise<boolean> {
    return false;
  }

  async startOverlayService(): Promise<boolean> {
    return false;
  }

  async stopOverlayService(): Promise<boolean> {
    return false;
  }

  async isOverlayServiceRunning(): Promise<boolean> {
    return false;
  }

  async getLastRegisteredLead(): Promise<{ leadId: string; phone: string } | null> {
    return null;
  }

  async getPendingOverlayAction(): Promise<any> {
    return null;
  }

  subscribeOverlayNavigate(_callback: (event: any) => void): () => void {
    return () => {};
  }

  subscribe(_callback: CallStateCallback): () => void {
    return () => {};
  }

  subscribeLeadCreatedOnOverlay(
    _callback: (event: { leadId: string; phone: string; name?: string }) => void,
  ): () => void {
    return () => {};
  }
}

export const dialerService = new DialerService();
