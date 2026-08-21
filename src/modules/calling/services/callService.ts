import * as SecureStore from 'expo-secure-store';
import { NativeModules } from 'react-native';
import { store } from '../../../store';
import {
  callStarted,
  callUpdated,
  callEnded,
  setRegistrationStatus,
} from '../../../store/slices/callSlice';
import { sipClient } from './sipClient';
import type {
  SipCredentials,
  SipRegistrationStatus,
} from '../types/calling.types';

const SIP_KEY = 'campuspilot_sip_credentials';
const { DialerModule } = NativeModules;

interface IncomingCallPayload {
  from?: string;
  displayName?: string;
  [key: string]: unknown;
}

class CallService {
  private initialized = false;

  async initialize() {
    if (this.initialized) return;
    const credentials = await this.getCredentials();
    if (credentials) await sipClient.connect(credentials);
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
    if (!value) return null;
    return JSON.parse(value);
  }

  private registerEvents() {
    sipClient.on('registrationStatus', (status) => {
      store.dispatch(setRegistrationStatus(status as SipRegistrationStatus));
    });
    sipClient.on('incomingCall', (payload) => {
      const typedPayload = payload as IncomingCallPayload;
      store.dispatch(callStarted({
        call: {
          phone: typedPayload?.from ?? '',
          callerName: typedPayload?.displayName,
          callType: 'incoming',
          callStatus: 'ringing',
          provider: 'asterisk',
        },
        lead: null,
      }));
    });
    sipClient.on('callEstablished', () => {
      store.dispatch(callUpdated({ callStatus: 'ongoing' }));
    });
    sipClient.on('callEnded', () => {
      store.dispatch(callEnded());
    });
  }

  // ==================== DIALER METHODS ====================

  async getDefaultDialerPackage(): Promise<string | null> {
    try {
      if (!DialerModule) return null;
      return await DialerModule.getDefaultDialerPackage();
    } catch { return null; }
  }

  async getDefaultDialerName(): Promise<string | null> {
    try {
      if (!DialerModule) return null;
      return await DialerModule.getDefaultDialerName();
    } catch { return null; }
  }

  async hasNonGoogleDialer(): Promise<boolean> {
    try {
      if (!DialerModule) return false;
      return await DialerModule.hasNonGoogleDialer();
    } catch { return false; }
  }

  async requestDefaultDialerRole(): Promise<boolean> {
    try {
      if (!DialerModule) return false;
      return await DialerModule.requestDefaultDialerRole();
    } catch { return false; }
  }

  async requestCallPermissions(): Promise<boolean> {
    try {
      if (!DialerModule) return false;
      return await DialerModule.requestCallPermissions();
    } catch { return false; }
  }

  async canRequestDefaultDialerRole(): Promise<boolean> {
    try {
      if (!DialerModule) return false;
      return await DialerModule.canRequestDefaultDialerRole();
    } catch { return false; }
  }

  async refreshDialerApps(): Promise<boolean> {
    try {
      if (!DialerModule) return false;
      return await DialerModule.refreshDialerApps();
    } catch { return false; }
  }
}

export const callService = new CallService();