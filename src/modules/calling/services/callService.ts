import * as SecureStore from 'expo-secure-store';
import { NativeModules, Platform } from 'react-native';
import { store } from '../../../store';
import {
  callStarted,
  callUpdated,
  callEnded,
  overlayClosed,
  setRegistrationStatus,
} from '../../../store/slices/callSlice';
import { sipClient } from './sipClient';
import type {
  CallLead,
  SipCredentials,
  SipRegistrationStatus,
} from '../types/calling.types';

const SIP_KEY = 'campuspilot_sip_credentials';
const { DialerModule } = NativeModules;

// Type for incoming call payload
interface IncomingCallPayload {
  from?: string;
  displayName?: string;
  [key: string]: unknown;
}

class CallService {
  private initialized = false;

  async initialize() {
    if (this.initialized) {
      return;
    }

    const credentials = await this.getCredentials();

    if (credentials) {
      await sipClient.connect(credentials);
    }

    this.registerEvents();
    this.initialized = true;
  }

  async storeCredentials(credentials: SipCredentials) {
    await SecureStore.setItemAsync(SIP_KEY, JSON.stringify(credentials));
  }

  async clearCredentials() {
    await SecureStore.deleteItemAsync(SIP_KEY);
    await sipClient.disconnect();
  }

  private async getCredentials(): Promise<SipCredentials | null> {
    const value = await SecureStore.getItemAsync(SIP_KEY);
    if (!value) {
      return null;
    }
    return JSON.parse(value);
  }

  private registerEvents() {
    sipClient.on(
      'registrationStatus',
      (status) => {
        store.dispatch(setRegistrationStatus(status as SipRegistrationStatus));
      }
    );

    sipClient.on(
      'incomingCall',
      (payload) => {
        const typedPayload = payload as IncomingCallPayload;
        store.dispatch(
          callStarted({
            call: {
              phone: typedPayload?.from ?? '',
              callerName: typedPayload?.displayName,
              callType: 'incoming',
              callStatus: 'ringing',
              provider: 'asterisk',
            },
            lead: null,
          })
        );
      }
    );

    sipClient.on('callEstablished', () => {
      store.dispatch(
        callUpdated({
          callStatus: 'ongoing',
        })
      );
    });

    sipClient.on('callEnded', () => {
      store.dispatch(callEnded());
    });
  }

  // ==================== DIALER METHODS ====================

  async isDefaultDialer(): Promise<boolean> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return false;
      }
      return await DialerModule.isDefaultDialer();
    } catch (error) {
      console.error('isDefaultDialer error:', error);
      return false;
    }
  }

  async hasDialerApp(): Promise<boolean> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return false;
      }
      return await DialerModule.hasDialerApp();
    } catch (error) {
      console.error('hasDialerApp error:', error);
      return false;
    }
  }

  async getDefaultDialerPackage(): Promise<string | null> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return null;
      }
      return await DialerModule.getDefaultDialerPackage();
    } catch (error) {
      console.error('getDefaultDialerPackage error:', error);
      return null;
    }
  }

  async getDefaultDialerName(): Promise<string | null> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return null;
      }
      const name = await DialerModule.getDefaultDialerName();
      return name;
    } catch (error) {
      console.log('getDefaultDialerName: Could not get dialer name, using fallback');
      return null;
    }
  }

  async canRequestDefaultDialerRole(): Promise<boolean> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return false;
      }
      return await DialerModule.canRequestDefaultDialerRole();
    } catch (error) {
      console.error('canRequestDefaultDialerRole error:', error);
      return false;
    }
  }

  async requestDefaultDialerRole(): Promise<boolean> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return false;
      }
      return await DialerModule.requestDefaultDialerRole();
    } catch (error) {
      console.error('requestDefaultDialerRole error:', error);
      return false;
    }
  }

  async requestCallPermissions(): Promise<boolean> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return false;
      }
      return await DialerModule.requestCallPermissions();
    } catch (error) {
      console.error('requestCallPermissions error:', error);
      return false;
    }
  }

  async getInstalledDialerApps(): Promise<any[]> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return [];
      }
      return await DialerModule.getInstalledDialerApps();
    } catch (error) {
      console.error('getInstalledDialerApps error:', error);
      return [];
    }
  }

  // ✅ NEW: Force refresh dialer apps
  async refreshDialerApps(): Promise<boolean> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return false;
      }
      return await DialerModule.refreshDialerApps();
    } catch (error) {
      console.error('refreshDialerApps error:', error);
      return false;
    }
  }

  async isPackageDefaultDialer(packageName: string): Promise<boolean> {
    try {
      if (!DialerModule) {
        console.warn('DialerModule not available');
        return false;
      }
      return await DialerModule.isPackageDefaultDialer(packageName);
    } catch (error) {
      console.error('isPackageDefaultDialer error:', error);
      return false;
    }
  }
}

export const callService = new CallService();