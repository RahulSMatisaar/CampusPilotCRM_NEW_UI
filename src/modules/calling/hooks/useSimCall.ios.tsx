import { useCallback } from 'react';
import {
  iosDialerService,
  type CallableLead,
} from '../services/iosDialerService.ios';

export type { CallableLead };

const SimPickerModalComponent = () => null;

/**
 * iOS implementation of `useSimCall` matching Android's `{ startCallWithSimCheck, SimPickerModalComponent }`
 * contract while delegating directly to `iosDialerService` (`tel:` click-to-call).
 */
export function useSimCall() {
  const startCallWithSimCheck = useCallback(async (lead: CallableLead) => {
    if (!lead) {
      return;
    }

    await iosDialerService.startLeadCall(lead, 'lead_action');
  }, []);

  return {
    startCallWithSimCheck,
    SimPickerModalComponent,
  };
}
