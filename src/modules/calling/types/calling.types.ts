export interface CallLead {
  id?: string;
  phone: string;
  name: string;
  email: string;
  course?: string;
  program?: string;
  status?: string;
  source?: string;
  exists: boolean;
}

export interface CallInfo {
  phone: string;
  callerName?: string;
  callType: 'incoming' | 'outgoing';
  callStatus:
    | 'connecting'
    | 'ringing'
    | 'ongoing'
    | 'held'
    | 'ended'
    | 'missed'
    | 'failed';
  startTime?: string;
  endTime?: string;
  duration?: number;
  provider?: 'device' | 'native-dialer';
  leadId?: string;
  failureReason?: string;
}

export type { CallSyncStatus, CallSyncRecord } from './callSync.types';