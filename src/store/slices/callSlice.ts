import {
  createSlice,
  PayloadAction,
} from '@reduxjs/toolkit';

import type {
  CallInfo,
  CallLead,
  SipRegistrationStatus,
} from '../../modules/calling/types/calling.types';

interface CallState {
  registrationStatus: SipRegistrationStatus;

  isOverlayVisible: boolean;

  call: CallInfo | null;

  lead: CallLead | null;
}

const initialState: CallState = {
  registrationStatus: 'unregistered',

  isOverlayVisible: false,

  call: null,

  lead: null,
};

const callSlice = createSlice({
  name: 'call',

  initialState,

  reducers: {
    setRegistrationStatus: (
      state,
      action: PayloadAction<SipRegistrationStatus>,
    ) => {
      state.registrationStatus =
        action.payload;
    },

    callStarted: (
      state,
      action: PayloadAction<{
        call: CallInfo;
        lead: CallLead | null;
      }>,
    ) => {
      state.call = action.payload.call;

      state.lead = action.payload.lead;

      state.isOverlayVisible = true;
    },

    callUpdated: (
      state,
      action: PayloadAction<Partial<CallInfo>>,
    ) => {
      if (!state.call) {
        return;
      }

      state.call = {
        ...state.call,
        ...action.payload,
      };
    },

    leadUpdated: (
      state,
      action: PayloadAction<CallLead>,
    ) => {
      state.lead = action.payload;
    },

    callEnded: (
      state,
      action: PayloadAction<
        Partial<CallInfo> | undefined
      >,
    ) => {
      if (state.call) {
        state.call = {
          ...state.call,
          callStatus: 'ended',
          ...(action.payload ?? {}),
        };
      }
    },

    overlayClosed: state => {
      state.isOverlayVisible = false;

      state.call = null;

      state.lead = null;
    },
  },
});

export const {
  setRegistrationStatus,
  callStarted,
  callUpdated,
  leadUpdated,
  callEnded,
  overlayClosed,
} = callSlice.actions;

export default callSlice.reducer;