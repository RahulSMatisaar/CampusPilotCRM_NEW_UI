import { NativeEventEmitter, NativeModules } from 'react-native';
import { PERMISSIONS, RESULTS, requestMultiple } from 'react-native-permissions';

import type { CallInfo } from '../types/calling.types';

const { DialerModule } = NativeModules;

type CallStateCallback = (call: CallInfo) => void;

const DIALER_PERMISSIONS = [
  PERMISSIONS.ANDROID.READ_PHONE_STATE,
  PERMISSIONS.ANDROID.READ_PHONE_NUMBERS,
  PERMISSIONS.ANDROID.CALL_PHONE,
  PERMISSIONS.ANDROID.ANSWER_PHONE_CALLS,
  PERMISSIONS.ANDROID.READ_CALL_LOG,
  PERMISSIONS.ANDROID.READ_MEDIA_AUDIO,
];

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
    const results = await requestMultiple(DIALER_PERMISSIONS);

    const grants: Record<string, boolean> = {};
    (Object.keys(results) as Array<keyof typeof results>).forEach((key) => {
      grants[key as string] = results[key] === RESULTS.GRANTED;
    });

    return grants;
  }

  async getCallPermissionStatus(): Promise<Record<string, boolean>> {
    // Re-checks current status without prompting, using the same list
    const { checkMultiple } = await import('react-native-permissions');
    const results = await checkMultiple(DIALER_PERMISSIONS);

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