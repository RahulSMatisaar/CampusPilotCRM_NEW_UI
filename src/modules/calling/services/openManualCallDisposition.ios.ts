import { iosCallSession } from './iosCallSession.ios';

export interface ManualDispositionLead {
  id: string | number;
  studentName?: string | null;
  studentMobile?: string | null;
}

/**
 * Triggers the iOS manual call disposition modal for the given lead.
 */
export function openManualCallDisposition(
  lead: ManualDispositionLead | null | undefined,
): boolean {
  return iosCallSession.openManualDisposition(lead);
}
