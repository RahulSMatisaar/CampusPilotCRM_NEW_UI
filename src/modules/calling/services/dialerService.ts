import {
  NativeEventEmitter,
  NativeModules,
  Platform,
} from 'react-native';

import {
  PERMISSIONS,
  RESULTS,
  requestMultiple,
  checkMultiple,
} from 'react-native-permissions';

import type {
  CallInfo,
} from '../types/calling.types';

const {
  DialerModule,
} = NativeModules;

type CallStateCallback = (
  call: CallInfo,
) => void;

export type PhoneState =
  | 'ringing'
  | 'offhook'
  | 'idle';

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

type PhoneStateCallback = (
  event: PhoneStateEvent,
) => void;

function getStoragePermission() {
  if (
    Platform.OS === 'android' &&
    Platform.Version >= 33
  ) {
    return PERMISSIONS.ANDROID.READ_MEDIA_AUDIO;
  }

  return PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE;
}

function getDialerPermissions() {
  const perms = [
    PERMISSIONS.ANDROID.READ_PHONE_STATE,
    PERMISSIONS.ANDROID.READ_PHONE_NUMBERS,
    PERMISSIONS.ANDROID.CALL_PHONE,
    PERMISSIONS.ANDROID.ANSWER_PHONE_CALLS,
    PERMISSIONS.ANDROID.READ_CALL_LOG,
    getStoragePermission(),
  ];

  if (Platform.OS === 'android' && Platform.Version >= 33) {
    perms.push('android.permission.POST_NOTIFICATIONS' as any);
  }

  return perms;
}

class DialerService {
  private nativeEventEmitter =
    DialerModule
      ? new NativeEventEmitter(
          DialerModule,
        )
      : null;

  // ============================================================
  // EXISTING DIALER METHODS
  // ============================================================

  async isDefaultDialer(): Promise<boolean> {
    if (!DialerModule) {
      return false;
    }

    try {
      return await DialerModule.isDefaultDialer();
    } catch {
      return false;
    }
  }

  async requestDefaultDialerRole(): Promise<boolean> {
    if (!DialerModule) {
      return false;
    }

    return DialerModule.requestDefaultDialerRole();
  }

  async requestCallScreeningRole(): Promise<boolean> {
    if (!DialerModule?.requestCallScreeningRole) {
      return false;
    }

    try {
      return await DialerModule.requestCallScreeningRole();
    } catch {
      return false;
    }
  }

  async isCallScreeningRoleHeld(): Promise<boolean> {
    if (!DialerModule?.isCallScreeningRoleHeld) {
      return false;
    }

    try {
      return await DialerModule.isCallScreeningRoleHeld();
    } catch {
      return false;
    }
  }

  async canRequestCallScreeningRole(): Promise<boolean> {
    if (!DialerModule?.canRequestCallScreeningRole) {
      return false;
    }

    try {
      return await DialerModule.canRequestCallScreeningRole();
    } catch {
      return false;
    }
  }

  async requestCallPermissions(): Promise<
    Record<string, boolean>
  > {
    const permissions =
      getDialerPermissions();

    const results =
      await requestMultiple(
        permissions,
      );

    const grants: Record<
      string,
      boolean
    > = {};

    (
      Object.keys(results) as Array<
        keyof typeof results
      >
    ).forEach(key => {
      grants[key as string] =
        results[key] === RESULTS.GRANTED;
    });

    if (Platform.OS === 'android' && Number(Platform.Version) < 33) {
      grants['android.permission.POST_NOTIFICATIONS'] = true;
    }

    return grants;
  }

  async getCallPermissionStatus(): Promise<
    Record<string, boolean>
  > {
    const permissions =
      getDialerPermissions();

    const results =
      await checkMultiple(
        permissions,
      );

    const grants: Record<
      string,
      boolean
    > = {};

    (
      Object.keys(results) as Array<
        keyof typeof results
      >
    ).forEach(key => {
      grants[key as string] =
        results[key] === RESULTS.GRANTED;
    });

    if (Platform.OS === 'android' && Number(Platform.Version) < 33) {
      grants['android.permission.POST_NOTIFICATIONS'] = true;
    }

    return grants;
  }

  async getDefaultDialerPackage(): Promise<
    string | null
  > {
    if (!DialerModule) {
      return null;
    }

    try {
      return await DialerModule
        .getDefaultDialerPackage();
    } catch {
      return null;
    }
  }

  async getDefaultDialerName(): Promise<string> {
    if (!DialerModule) {
      return 'none';
    }

    try {
      return await DialerModule
        .getDefaultDialerName();
    } catch {
      return 'none';
    }
  }

  async hasNonGoogleDialer(): Promise<boolean> {
    if (!DialerModule) {
      return false;
    }

    try {
      return await DialerModule
        .hasNonGoogleDialer();
    } catch {
      return false;
    }
  }

  async canRequestDefaultDialerRole(): Promise<boolean> {
    if (!DialerModule) {
      return false;
    }

    try {
      return await DialerModule
        .canRequestDefaultDialerRole();
    } catch {
      return false;
    }
  }

  // ============================================================
  // OPEN ANDROID DIALER
  // ============================================================

  async openDialer(
    phoneNumber: string,
  ): Promise<boolean> {
    if (!DialerModule) {
      return false;
    }

    try {
      return await DialerModule.openDialer(
        phoneNumber,
      );
    } catch (error) {
      console.warn(
        '[DialerService] Failed to open dialer:',
        error,
      );

      return false;
    }
  }
  // ============================================================
  // SIM MANAGEMENT
  // ============================================================

  async getSimCards(): Promise<SimCardInfo[]> {
    if (!DialerModule || Platform.OS !== 'android') {
      return [];
    }

    try {
      const sims = await DialerModule.getSimCards();
      return Array.isArray(sims) ? sims : [];
    } catch (error) {
      console.warn('[DialerService] Failed to get SIM cards:', error);
      return [];
    }
  }

  /**
   * Queries native Android SubscriptionManager to find the SIM subscription
   * matching the user's registered mobile number.
   */
  async findMatchingSim(
    registeredMobile: string,
  ): Promise<NativeSimMatchResult> {
    if (!DialerModule || Platform.OS !== 'android') {
      return { status: 'NO_SIM' };
    }

    try {
      if (typeof DialerModule.findMatchingSim === 'function') {
        return await DialerModule.findMatchingSim(registeredMobile);
      }
      return { status: 'NUMBER_UNAVAILABLE' };
    } catch (error: any) {
      console.warn('[DialerService] findMatchingSim failed:', error);
      return { status: 'ERROR', error: error?.message };
    }
  }

  /**
   * Resolves the SIM slot index (0 for SIM 1, 1 for SIM 2) that corresponds
   * to the registered logged-in phone number.
   * If matched, returns the matching simSlotIndex.
   * If single SIM is active, returns that SIM's slot.
   * If multiple SIMs are present but no exact number match can be determined,
   * returns undefined so Android uses the system default voice SIM or native dialer.
   */
  async resolveSimSlotForNumber(
    registeredNumber?: string | null,
  ): Promise<number | undefined> {
    const sims = await this.getSimCards();
    if (!sims || sims.length === 0) {
      return undefined;
    }

    if (sims.length === 1) {
      return sims[0].simSlotIndex;
    }

    const cleanRegistered = (registeredNumber || '').replace(/\D/g, '');
    if (cleanRegistered.length >= 10) {
      const reg10 = cleanRegistered.slice(-10);

      // 1. Direct match on SIM phone number
      for (const sim of sims) {
        const simClean = (sim.phoneNumber || '').replace(/\D/g, '');
        if (simClean.length >= 10) {
          const sim10 = simClean.slice(-10);
          if (sim10 === reg10) {
            return sim.simSlotIndex;
          }
        }
      }

      // 2. Check if SIM display name or carrier contains the registered 10-digit number
      for (const sim of sims) {
        const displayClean = `${sim.displayName || ''} ${sim.carrierName || ''}`.replace(/\D/g, '');
        if (displayClean.includes(reg10)) {
          return sim.simSlotIndex;
        }
      }
    }

    return undefined;
  }

  // ============================================================
  // REMOTE CALL (web CRM "Call" -> this phone)
  // ============================================================

  /**
   * Places an outgoing phone call directly (ACTION_CALL) strictly through the verified registered SIM.
   * Throws if calling is not supported or if the matching SIM subscription cannot be resolved.
   * NEVER falls back to default SIM.
   */
  async placeCall(
    phoneNumber: string,
    simSlotIndex?: number,
    subscriptionId?: number,
  ): Promise<'call' | 'dial'> {
    if (!DialerModule) {
      throw new Error('Calling is not supported on this device.');
    }

    if (
      typeof simSlotIndex !== 'number' &&
      typeof subscriptionId !== 'number'
    ) {
      throw new Error(
        'Outgoing call blocked: A verified registered SIM subscription is required.',
      );
    }

    const slotIndex = typeof simSlotIndex === 'number' ? simSlotIndex : -1;
    const subId = typeof subscriptionId === 'number' ? subscriptionId : -1;

    if (typeof DialerModule.placeCallWithSubscription === 'function') {
      return DialerModule.placeCallWithSubscription(
        phoneNumber,
        slotIndex,
        subId,
      );
    }

    if (typeof DialerModule.placeCallWithSim === 'function') {
      return DialerModule.placeCallWithSim(
        phoneNumber,
        slotIndex,
        subId,
      );
    }

    throw new Error('Direct calling with registered SIM is not supported on this device.');
  }

  /** Heads-up "Tap to call" notification; tapping it emits overlay action "RemoteCall". */
  async showCallRequestNotification(request: {
    requestId: string;
    phone: string;
    leadName?: string;
    leadId?: string | number;
    ackToken?: string;
    timeoutMs: number;
  }): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }

    try {
      return await DialerModule.showCallRequestNotification(
        request.requestId,
        request.phone,
        request.leadName != null ? String(request.leadName) : null,
        request.leadId != null ? String(request.leadId) : null,
        request.ackToken || null,
        request.timeoutMs,
      );
    } catch (error) {
      console.warn('[DialerService] Failed to show call request notification:', error);
      return false;
    }
  }

  async cancelCallRequestNotification(
    requestId: string,
  ): Promise<void> {
    if (!DialerModule || Platform.OS !== 'android') {
      return;
    }

    try {
      await DialerModule.cancelCallRequestNotification(
        requestId,
      );
    } catch {
      // Already gone.
    }
  }

    async getRecentAudioRecordings(
  afterTimeMillis: number,
): Promise<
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
  if (!DialerModule) {
    return [];
  }

  try {
    return await DialerModule
      .getRecentAudioRecordings(
        afterTimeMillis,
      );
  } catch (error) {
    console.warn(
      '[DialerService] Failed to get recent audio recordings:',
      error,
    );

    return [];
  }
}

  // ============================================================
  // PHONE STATE OBSERVER
  // ============================================================

  async startPhoneStateObserver(): Promise<boolean> {
    if (!DialerModule) {
      return false;
    }

    try {
      return await DialerModule
        .startPhoneStateObserver();
    } catch (error) {
      console.warn(
        '[DialerService] Failed to start phone-state observer:',
        error,
      );

      return false;
    }
  }

  async stopPhoneStateObserver(): Promise<boolean> {
    if (!DialerModule) {
      return false;
    }

    try {
      return await DialerModule
        .stopPhoneStateObserver();
    } catch (error) {
      console.warn(
        '[DialerService] Failed to stop phone-state observer:',
        error,
      );

      return false;
    }
  }

  async isPhoneStateObserverStarted(): Promise<boolean> {
    if (!DialerModule) {
      return false;
    }

    try {
      return await DialerModule
        .isPhoneStateObserverStarted();
    } catch {
      return false;
    }
  }

  subscribePhoneState(
    callback: PhoneStateCallback,
  ): () => void {
    if (!this.nativeEventEmitter) {
      return () => {};
    }

    const subscription =
      this.nativeEventEmitter.addListener(
        'phone-state-changed',
        (
          event: PhoneStateEvent,
        ) => {
          console.log(
            '[PHONE STATE OBSERVER]',
            JSON.stringify(event),
          );

          callback(event);
        },
      );

    return () => {
      subscription.remove();
    };
  }

  // ============================================================
  // OVERLAY MANAGEMENT & PERMISSIONS
  // ============================================================

  async canDrawOverlays(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.canDrawOverlays();
    } catch {
      return false;
    }
  }

  async requestOverlayPermission(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.requestOverlayPermission();
    } catch {
      return false;
    }
  }

  async openAppDetailsSettings(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.openAppDetailsSettings();
    } catch {
      return false;
    }
  }

  async getDeviceManufacturer(): Promise<string> {
    if (!DialerModule || Platform.OS !== 'android') {
      return '';
    }
    try {
      return await DialerModule.getDeviceManufacturer();
    } catch {
      return '';
    }
  }

  async isIgnoringBatteryOptimizations(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return true;
    }
    try {
      return await DialerModule.isIgnoringBatteryOptimizations();
    } catch {
      return false;
    }
  }

  async requestIgnoreBatteryOptimizations(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.requestIgnoreBatteryOptimizations();
    } catch {
      return false;
    }
  }

  async openOemPermissionSettings(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.openOemPermissionSettings();
    } catch {
      return false;
    }
  }

  async showOverlay(
    phone: string,
    callType: string,
    leadName?: string,
    leadId?: string | number,
    leadEmail?: string,
    leadStatus?: string,
  ): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.showOverlay(
        String(phone ?? ''),
        String(callType ?? 'outgoing'),
        leadName != null ? String(leadName) : null,
        leadId != null ? String(leadId) : null,
        leadEmail != null ? String(leadEmail) : null,
        leadStatus != null ? String(leadStatus) : null,
      );
    } catch (error) {
      console.warn('[DialerService] Failed to show overlay:', error);
      return false;
    }
  }

  async updateCallState(callState: string): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.updateCallState(callState);
    } catch (error) {
      console.warn('[DialerService] Failed to update call state:', error);
      return false;
    }
  }

  async hideOverlay(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.hideOverlay();
    } catch (error) {
      console.warn('[DialerService] Failed to hide overlay:', error);
      return false;
    }
  }

  async getLatestCallLog(
    phoneNumber?: string,
    callType?: string,
  ): Promise<CallLogEntry | null> {
    if (!DialerModule || Platform.OS !== 'android') {
      return null;
    }
    try {
      return await DialerModule.getLatestCallLog(
        phoneNumber || null,
        callType || null,
      );
    } catch (error) {
      console.warn('[DialerService] Failed to get latest call log:', error);
      return null;
    }
  }

  async getLatestCallNumber(): Promise<string> {
    if (!DialerModule || Platform.OS !== 'android') {
      return '';
    }
    try {
      return await DialerModule.getLatestCallNumber();
    } catch {
      return '';
    }
  }

  async syncAuthCredentials(
    token: string,
    apiUrl: string,
    userId?: string,
  ): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      if (userId) {
        return await DialerModule.syncAuthCredentialsWithUser(token, apiUrl, userId);
      }
      return await DialerModule.syncAuthCredentials(token, apiUrl);
    } catch (error) {
      console.warn('[DialerService] Failed to sync auth credentials:', error);
      return false;
    }
  }

  async clearAuthCredentials(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.clearAuthCredentials();
    } catch (error) {
      console.warn('[DialerService] Failed to clear auth credentials:', error);
      return false;
    }
  }

  async startOverlayService(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.startOverlayService();
    } catch (error) {
      console.warn('[DialerService] Failed to start overlay service:', error);
      return false;
    }
  }

  async stopOverlayService(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.stopOverlayService();
    } catch (error) {
      console.warn('[DialerService] Failed to stop overlay service:', error);
      return false;
    }
  }

  async isOverlayServiceRunning(): Promise<boolean> {
    if (!DialerModule || Platform.OS !== 'android') {
      return false;
    }
    try {
      return await DialerModule.isOverlayServiceRunning();
    } catch {
      return false;
    }
  }

  async getLastRegisteredLead(): Promise<{ leadId: string; phone: string } | null> {
    if (!DialerModule || Platform.OS !== 'android') {
      return null;
    }
    try {
      if (typeof DialerModule.getLastRegisteredLead === 'function') {
        return await DialerModule.getLastRegisteredLead();
      }
      return null;
    } catch (error) {
      console.warn('[DialerService] Failed to get last registered lead:', error);
      return null;
    }
  }

  async getPendingOverlayAction(): Promise<any> {
    if (!DialerModule || Platform.OS !== 'android') {
      return null;
    }
    try {
      return await DialerModule.getPendingOverlayAction();
    } catch {
      return null;
    }
  }

  subscribeOverlayNavigate(
    callback: (event: any) => void,
  ): () => void {
    if (!this.nativeEventEmitter) {
      return () => {};
    }

    const subscription = this.nativeEventEmitter.addListener(
      'overlay-navigate',
      (event: any) => {
        console.log('[OVERLAY NAVIGATE]', JSON.stringify(event));
        callback(event);
      },
    );

    return () => {
      subscription.remove();
    };
  }

  // ============================================================
  // LEGACY DIALER CALL EVENT
  // Kept temporarily so existing code does not break.
  // ============================================================

  subscribe(
    callback: CallStateCallback,
  ): () => void {
    if (!this.nativeEventEmitter) {
      return () => {};
    }

    const subscription =
      this.nativeEventEmitter.addListener(
        'dialer-call-state-changed',
        (
          event: CallInfo,
        ) => {
          callback(event);
        },
      );

    return () => {
      subscription.remove();
    };
  }

  subscribeLeadCreatedOnOverlay(
    callback: (event: { leadId: string; phone: string; name?: string }) => void,
  ): () => void {
    if (!this.nativeEventEmitter) {
      return () => {};
    }

    const subscription = this.nativeEventEmitter.addListener(
      'lead-created-on-overlay',
      (event: any) => {
        console.log('[LEAD CREATED ON OVERLAY]', JSON.stringify(event));
        callback(event);
      },
    );

    return () => {
      subscription.remove();
    };
  }
}

export const dialerService =
  new DialerService();