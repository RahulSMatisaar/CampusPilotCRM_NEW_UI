import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import { PERMISSIONS, RESULTS, requestMultiple, checkMultiple } from 'react-native-permissions';

import type { CallInfo } from '../types/calling.types';

const { DialerModule } = NativeModules;

type CallStateCallback = (call: CallInfo) => void;

function getStoragePermission() {
  // Android 13+ (API 33+) uses READ_MEDIA_AUDIO; older versions use READ_EXTERNAL_STORAGE
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    return PERMISSIONS.ANDROID.READ_MEDIA_AUDIO;
  }
  return PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE;
}

function getDialerPermissions() {
  return [
    PERMISSIONS.ANDROID.READ_PHONE_STATE,
    PERMISSIONS.ANDROID.READ_PHONE_NUMBERS,
    PERMISSIONS.ANDROID.CALL_PHONE,
    PERMISSIONS.ANDROID.ANSWER_PHONE_CALLS,
    PERMISSIONS.ANDROID.READ_CALL_LOG,
    getStoragePermission(),
  ];
}

class DialerService {
  private nativeEventEmitter = DialerModule
    ? new NativeEventEmitter(DialerModule)
    : null;

  async isDefaultDialer(): Promise<boolean> {
    if (!DialerModule) return false;
    try {
      return await DialerModule.isDefaultDialer();
    } catch {
      return false;
    }
  }

  async requestDefaultDialerRole(): Promise<boolean> {
    if (!DialerModule) return false;
    return DialerModule.requestDefaultDialerRole();
  }

  async requestCallPermissions(): Promise<Record<string, boolean>> {
    const permissions = getDialerPermissions();
    const results = await requestMultiple(permissions);

    const grants: Record<string, boolean> = {};
    (Object.keys(results) as Array<keyof typeof results>).forEach((key) => {
      grants[key as string] = results[key] === RESULTS.GRANTED;
    });

    return grants;
  }

  async getCallPermissionStatus(): Promise<Record<string, boolean>> {
    const permissions = getDialerPermissions();
    const results = await checkMultiple(permissions);

    const grants: Record<string, boolean> = {};
    (Object.keys(results) as Array<keyof typeof results>).forEach((key) => {
      grants[key as string] = results[key] === RESULTS.GRANTED;
    });

    return grants;
  }

  async getDefaultDialerPackage(): Promise<string | null> {
    if (!DialerModule) return null;
    try {
      return await DialerModule.getDefaultDialerPackage();
    } catch {
      return null;
    }
  }

  async getDefaultDialerName(): Promise<string> {
    if (!DialerModule) return 'none';
    try {
      return await DialerModule.getDefaultDialerName();
    } catch {
      return 'none';
    }
  }

  async hasNonGoogleDialer(): Promise<boolean> {
    if (!DialerModule) return false;
    try {
      return await DialerModule.hasNonGoogleDialer();
    } catch {
      return false;
    }
  }

  async canRequestDefaultDialerRole(): Promise<boolean> {
    if (!DialerModule) return false;
    try {
      return await DialerModule.canRequestDefaultDialerRole();
    } catch {
      return false;
    }
  }

  subscribe(callback: CallStateCallback): () => void {
    if (!this.nativeEventEmitter) {
      return () => {};
    }

    const subscription = this.nativeEventEmitter.addListener(
      'dialer-call-state-changed',
      (event: CallInfo) => {
        callback(event);
      },
    );

    return () => {
      subscription.remove();
    };
  }
}

export const dialerService = new DialerService();