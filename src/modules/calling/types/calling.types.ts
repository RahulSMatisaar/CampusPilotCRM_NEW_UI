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

  provider?: 'asterisk' | 'device' | 'native-dialer';

  sipCallId?: string;

  isMuted?: boolean;

  isOnHold?: boolean;

  isSpeakerOn?: boolean;

  leadId?: string;

  failureReason?: string;
}

export interface SipCredentials {
  sipUsername: string;

  sipPassword: string;

  sipDomain: string;

  wsUri: string;

  displayName?: string;
}

export type SipRegistrationStatus =
  | 'unregistered'
  | 'registering'
  | 'registered'
  | 'registration_failed';

export interface CallActionDefinition {
  key: string;

  label: string;

  icon: string;

  isToggle?: boolean;
}

export interface CallOverlayProps {
  visible: boolean;

  call: CallInfo;

  lead: CallLead;

  onClose: () => void;

  onQuickSave: (
    lead: CallLead,
  ) => void;

  onCompleteDetails: (
    lead: CallLead,
  ) => void;
}

export interface QuickLeadFormProps {
  lead: CallLead;

  onChange: (
    lead: CallLead,
  ) => void;
}